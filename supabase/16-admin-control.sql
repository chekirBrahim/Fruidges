-- PREPARED, NOT APPLIED. Apply only after migrations 13, 14 and 15 are verified.
-- Adds audited, server-validated admin operations on behalf of active business roles.
-- Replaces legacy broad admin Storage policies with represented-role checks.
begin;

alter table public.fruidges_orders
  add column admin_control_actor uuid references auth.users(id);

create table public.fruidges_admin_control_audit (
  id bigint generated always as identity primary key,
  admin_user_id uuid not null references auth.users(id),
  represented_organization_id uuid not null references public.fruidges_organizations(id),
  represented_role text not null check (represented_role in ('supplier','importer','distributor','horeca')),
  action text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index fruidges_admin_control_audit_org_created_idx
  on public.fruidges_admin_control_audit (represented_organization_id,created_at desc);

alter table public.fruidges_admin_control_audit enable row level security;
revoke all on public.fruidges_admin_control_audit from public,anon,authenticated;
grant select on public.fruidges_admin_control_audit to authenticated;

create policy fruidges_admin_control_audit_admin_read
  on public.fruidges_admin_control_audit for select to authenticated
  using (exists (
    select 1 from public.fruidges_memberships m
    where m.user_id=auth.uid() and m.role='admin' and m.status='active'
  ));

create or replace function public.fruidges_admin_control_authorize(p_role text,p_organization uuid)
returns void
language plpgsql
security definer
set search_path=''
as $$
begin
  if auth.uid() is null or p_role is null or p_role not in ('supplier','importer','distributor','horeca')
    or p_organization is null then
    raise exception 'admin_control_invalid_actor';
  end if;
  perform 1 from public.fruidges_memberships
    where user_id=auth.uid() and role='admin' and status='active'
    for share;
  if not found then raise exception 'admin_required'; end if;
  perform 1 from public.fruidges_memberships
    where organization_id=p_organization and role=p_role and status='active'
    for share;
  if not found then raise exception 'admin_control_actor_unavailable'; end if;
end
$$;
revoke all on function public.fruidges_admin_control_authorize(text,uuid) from public,anon,authenticated;

create or replace function public.fruidges_admin_control_image_target(p_name text)
returns boolean
language sql
stable
security definer
set search_path=''
as $$
  select auth.uid() is not null
    and split_part(p_name,'/',2)='admin-control'
    and split_part(p_name,'/',3) in ('supplier','importer','distributor')
    and exists (
      select 1 from public.fruidges_memberships admin
      where admin.user_id=auth.uid() and admin.role='admin' and admin.status='active'
    )
    and exists (
      select 1 from public.fruidges_memberships actor
      where actor.organization_id::text=split_part(p_name,'/',1)
        and actor.role=split_part(p_name,'/',3) and actor.status='active'
    )
$$;
revoke all on function public.fruidges_admin_control_image_target(text) from public,anon;
grant execute on function public.fruidges_admin_control_image_target(text) to authenticated;

drop policy if exists fruidges_admin_business_image_insert on storage.objects;
drop policy if exists fruidges_admin_business_image_read on storage.objects;
drop policy if exists fruidges_image_upload on storage.objects;
create policy fruidges_image_upload on storage.objects for insert to authenticated
  with check (
    bucket_id='fruidges-product-images'
    and (
      (
        split_part(name,'/',2)<>'admin-control'
        and exists (
          select 1 from public.fruidges_memberships m
          where m.user_id=auth.uid() and m.status='active'
            and m.role in ('admin','supplier','importer','distributor')
            and m.organization_id::text=split_part(name,'/',1)
        )
      )
      or public.fruidges_admin_control_image_target(name)
    )
  );
create policy fruidges_admin_control_image_read on storage.objects for select to authenticated
  using (bucket_id='fruidges-product-images' and public.fruidges_admin_control_image_target(name));

create or replace function public.fruidges_admin_control_product_action(
  p_action text,
  p_role text,
  p_organization uuid,
  p_product uuid,
  p_values jsonb
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_channel text;
  v_product public.fruidges_products%rowtype;
  v_photo text;
begin
  perform public.fruidges_admin_control_authorize(p_role,p_organization);
  v_channel:=case p_role when 'supplier' then 'source'
    when 'importer' then 'resale' when 'distributor' then 'distribution' else null end;

  if p_action is null or p_action not in ('create','update','publish') or p_values is null
    or jsonb_typeof(p_values)<>'object' then
    raise exception 'admin_control_invalid_product_action';
  end if;
  if p_action in ('create','update') and v_channel is null then
    raise exception 'admin_control_seller_required';
  end if;

  if p_action='create' then
    if p_product is not null then raise exception 'admin_control_invalid_product'; end if;
    v_photo:=nullif(p_values->>'photo_path','');
    if v_photo is not null and (
      split_part(v_photo,'/',1)<>p_organization::text
      or split_part(v_photo,'/',2)<>'admin-control'
      or split_part(v_photo,'/',3)<>p_role
      or not exists (
        select 1 from storage.objects
        where bucket_id='fruidges-product-images' and name=v_photo
      )
    ) then raise exception 'admin_control_invalid_image'; end if;

    insert into public.fruidges_products(
      organization_id,sales_channel,sku,name_en,name_ar,category_en,category_ar,
      origin_country,packaging,net_weight_kg,stock_cartons,price_per_carton,currency,
      price_term,price_destination,fx_usd,fx_kwd,fx_date,fx_source,
      photo_path,photo_status,status
    ) values (
      p_organization,v_channel,
      p_values->>'sku',p_values->>'name_en',p_values->>'name_ar',
      nullif(p_values->>'category_en',''),nullif(p_values->>'category_ar',''),
      upper(p_values->>'origin_country'),p_values->>'packaging',
      (p_values->>'net_weight_kg')::numeric,(p_values->>'stock_cartons')::integer,
      (p_values->>'price_per_carton')::numeric,p_values->>'currency',
      p_values->>'price_term',nullif(p_values->>'price_destination',''),
      nullif(p_values->>'fx_usd','')::numeric,nullif(p_values->>'fx_kwd','')::numeric,
      nullif(p_values->>'fx_date','')::date,nullif(p_values->>'fx_source',''),
      v_photo,case when v_photo is null then 'missing' else 'available' end,'draft'
    ) returning * into v_product;
  else
    if p_product is null then raise exception 'admin_control_invalid_product'; end if;
    select * into v_product from public.fruidges_products
      where id=p_product and organization_id=p_organization and sales_channel=v_channel
      for update;
    if not found then raise exception 'admin_control_product_unavailable'; end if;

    if p_action='publish' then
      if v_product.status<>'draft' then raise exception 'admin_control_product_not_draft'; end if;
      update public.fruidges_products set status='published'
        where id=p_product returning * into v_product;
    else
      if p_values ? 'photo_path' then
        v_photo:=nullif(p_values->>'photo_path','');
        if v_photo is not null and (
          split_part(v_photo,'/',1)<>p_organization::text
          or split_part(v_photo,'/',2)<>'admin-control'
          or split_part(v_photo,'/',3)<>p_role
          or not exists (
            select 1 from storage.objects
            where bucket_id='fruidges-product-images' and name=v_photo
          )
        ) then raise exception 'admin_control_invalid_image'; end if;
      end if;
      update public.fruidges_products set
        price_per_carton=case when p_values ? 'price_per_carton'
          then (p_values->>'price_per_carton')::numeric else price_per_carton end,
        currency=case when p_values ? 'currency' then p_values->>'currency' else currency end,
        stock_cartons=case when p_values ? 'stock_cartons'
          then (p_values->>'stock_cartons')::integer else stock_cartons end,
        price_term=case when p_values ? 'price_term' then p_values->>'price_term' else price_term end,
        price_destination=case when p_values ? 'price_destination'
          then nullif(p_values->>'price_destination','') else price_destination end,
        photo_path=case when p_values ? 'photo_path' then v_photo else photo_path end,
        photo_status=case when p_values ? 'photo_path'
          then case when v_photo is null then 'missing' else 'available' end else photo_status end
        where id=p_product returning * into v_product;
    end if;
  end if;

  insert into public.fruidges_admin_control_audit(
    admin_user_id,represented_organization_id,represented_role,action,entity_id,details
  ) values (
    auth.uid(),p_organization,p_role,'product.'||p_action,v_product.id,
    jsonb_build_object('sales_channel',v_channel)
  );
  return to_jsonb(v_product);
end
$$;
revoke all on function public.fruidges_admin_control_product_action(text,text,uuid,uuid,jsonb) from public,anon;
grant execute on function public.fruidges_admin_control_product_action(text,text,uuid,uuid,jsonb) to authenticated;

create or replace function public.fruidges_admin_control_import_products(
  p_role text,p_organization uuid,p_products jsonb
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_product jsonb;
  v_result jsonb;
  v_inserted integer:=0;
  v_skipped integer:=0;
begin
  if p_products is null or jsonb_typeof(p_products)<>'array'
    or jsonb_array_length(p_products)<1 or jsonb_array_length(p_products)>500 then
    raise exception 'admin_control_invalid_import';
  end if;
  perform public.fruidges_admin_control_authorize(p_role,p_organization);
  if p_role not in ('supplier','importer','distributor') then
    raise exception 'admin_control_seller_required';
  end if;
  for v_product in select value from jsonb_array_elements(p_products)
  loop
    begin
      v_result:=public.fruidges_admin_control_product_action(
        'create',p_role,p_organization,null,v_product
      );
      v_inserted:=v_inserted+1;
    exception when unique_violation then
      v_skipped:=v_skipped+1;
    end;
  end loop;
  return jsonb_build_object('inserted',v_inserted,'skipped',v_skipped);
end
$$;
revoke all on function public.fruidges_admin_control_import_products(text,uuid,jsonb) from public,anon;
grant execute on function public.fruidges_admin_control_import_products(text,uuid,jsonb) to authenticated;

create or replace function public.fruidges_admin_control_create_orders(
  p_buyer_organization uuid,p_buyer_role text,p_items jsonb,p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_buyer_name text;
  v_seller_name text;
  v_product public.fruidges_products%rowtype;
  v_item record;
  v_order_id uuid;
  v_order_count integer;
  v_same_fingerprint boolean;
  v_fingerprint text;
  v_result jsonb;
begin
  perform public.fruidges_admin_control_authorize(p_buyer_role,p_buyer_organization);
  if p_buyer_role not in ('importer','distributor','horeca') then
    raise exception 'admin_control_buyer_required';
  end if;
  if p_idempotency_key is null or p_items is null or jsonb_typeof(p_items)<>'array'
    or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>100 then
    raise exception 'invalid_cart';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) as item
    where jsonb_typeof(item)<>'object'
      or jsonb_typeof(item->'product_id')<>'string'
      or coalesce(item->>'product_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or jsonb_typeof(item->'cartons')<>'number'
      or coalesce(item->>'cartons','') !~ '^[1-9][0-9]*$'
      or length(coalesce(item->>'cartons',''))>10
      or (length(coalesce(item->>'cartons',''))=10 and item->>'cartons'>'2147483647')
  ) then raise exception 'invalid_cart'; end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) as item(product_id uuid,cartons integer)
    group by product_id having count(*)>1
  ) then raise exception 'duplicate_cart_item'; end if;

  select md5(string_agg(product_id::text||':'||cartons::text,',' order by product_id))
    into v_fingerprint
    from jsonb_to_recordset(p_items) as item(product_id uuid,cartons integer);
  perform pg_advisory_xact_lock(hashtext(p_buyer_organization::text),hashtext(p_idempotency_key::text));
  select count(*),bool_and(request_fingerprint=v_fingerprint and admin_control_actor=auth.uid())
    into v_order_count,v_same_fingerprint
    from public.fruidges_orders
    where buyer_organization_id=p_buyer_organization and idempotency_key=p_idempotency_key;
  if v_order_count>0 then
    if not coalesce(v_same_fingerprint,false) then raise exception 'idempotency_conflict'; end if;
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',id,'reference',reference,'seller_organization_id',seller_organization_id,'status',status
    ) order by reference),'[]'::jsonb) into v_result
      from public.fruidges_orders
      where buyer_organization_id=p_buyer_organization and idempotency_key=p_idempotency_key;
    return v_result;
  end if;

  if (
    select count(*) from public.fruidges_products p
    join jsonb_to_recordset(p_items) as item(product_id uuid,cartons integer)
      on item.product_id=p.id
  ) <> jsonb_array_length(p_items) then raise exception 'offer_unavailable'; end if;

  perform p.id
    from public.fruidges_products p
    join jsonb_to_recordset(p_items) as item(product_id uuid,cartons integer)
      on item.product_id=p.id
    order by p.id
    for update of p;

  select name into v_buyer_name from public.fruidges_organizations where id=p_buyer_organization;
  if v_buyer_name is null then raise exception 'buyer_required'; end if;
  for v_item in
    select * from jsonb_to_recordset(p_items) as item(product_id uuid,cartons integer)
    order by product_id
  loop
    select * into v_product from public.fruidges_products where id=v_item.product_id;
    if v_product.status<>'published'
      or not (p_buyer_role=any(v_product.audience_roles))
      or v_product.organization_id=p_buyer_organization then
      raise exception 'offer_unavailable';
    end if;
    perform 1 from public.fruidges_memberships m
      where m.organization_id=v_product.organization_id and m.status='active'
        and m.role=case v_product.sales_channel
          when 'source' then 'supplier' when 'resale' then 'importer' when 'distribution' then 'distributor' end
      for share;
    if not found then raise exception 'seller_unavailable'; end if;
    if v_item.cartons<1 or v_product.stock_cartons<v_item.cartons then
      raise exception 'stock_changed';
    end if;
    update public.fruidges_products set stock_cartons=stock_cartons-v_item.cartons
      where id=v_product.id;

    select id into v_order_id from public.fruidges_orders
      where buyer_organization_id=p_buyer_organization
        and idempotency_key=p_idempotency_key
        and seller_organization_id=v_product.organization_id;
    if v_order_id is null then
      select name into v_seller_name from public.fruidges_organizations
        where id=v_product.organization_id;
      if v_seller_name is null then raise exception 'seller_unavailable'; end if;
      insert into public.fruidges_orders(
        reference,buyer_organization_id,buyer_role,seller_organization_id,seller_channel,
        buyer_company_name,seller_company_name,status,idempotency_key,request_fingerprint,
        admin_control_actor
      ) values (
        'ORD-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),
        p_buyer_organization,p_buyer_role,v_product.organization_id,v_product.sales_channel,
        v_buyer_name,v_seller_name,'in_progress',p_idempotency_key,v_fingerprint,auth.uid()
      ) returning id into v_order_id;
    end if;
    insert into public.fruidges_order_items(
      order_id,product_id,sku,name_en,name_ar,origin_country,packaging,net_weight_kg,
      cartons,unit_price,currency,price_term,price_destination,line_total
    ) values (
      v_order_id,v_product.id,v_product.sku,v_product.name_en,v_product.name_ar,
      v_product.origin_country,v_product.packaging,v_product.net_weight_kg,
      v_item.cartons,v_product.price_per_carton,v_product.currency,v_product.price_term,
      v_product.price_destination,v_product.price_per_carton*v_item.cartons
    );
    v_order_id:=null;
  end loop;

  insert into public.fruidges_admin_control_audit(
    admin_user_id,represented_organization_id,represented_role,action,entity_id,details
  )
  select auth.uid(),p_buyer_organization,p_buyer_role,'order.create',id,
    jsonb_build_object('item_count',(
      select count(*) from public.fruidges_order_items i where i.order_id=o.id
    ))
  from public.fruidges_orders o
  where o.buyer_organization_id=p_buyer_organization
    and o.idempotency_key=p_idempotency_key and o.admin_control_actor=auth.uid();

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',id,'reference',reference,'seller_organization_id',seller_organization_id,'status',status
  ) order by reference),'[]'::jsonb) into v_result
    from public.fruidges_orders
    where buyer_organization_id=p_buyer_organization and idempotency_key=p_idempotency_key;
  return v_result;
end
$$;
revoke all on function public.fruidges_admin_control_create_orders(uuid,text,jsonb,uuid) from public,anon;
grant execute on function public.fruidges_admin_control_create_orders(uuid,text,jsonb,uuid) to authenticated;

create or replace function public.fruidges_admin_control_respond_to_order(
  p_role text,p_organization uuid,p_order uuid,p_action text
)
returns void
language plpgsql
security definer
set search_path=''
as $$
declare
  v_order public.fruidges_orders%rowtype;
  v_status text;
  v_item record;
begin
  perform public.fruidges_admin_control_authorize(p_role,p_organization);
  if p_order is null or p_action is null or p_action not in ('accept','reject','cancel') then
    raise exception 'invalid_order_action';
  end if;
  select * into v_order from public.fruidges_orders where id=p_order for update;
  if not found then raise exception 'order_not_found'; end if;

  if p_action in ('accept','reject') then
    if v_order.seller_organization_id<>p_organization
      or p_role<>(case v_order.seller_channel
        when 'source' then 'supplier' when 'resale' then 'importer' when 'distribution' then 'distributor' end) then
      raise exception 'seller_required';
    end if;
    v_status:=case p_action when 'accept' then 'confirmed' else 'rejected' end;
  else
    if v_order.buyer_organization_id<>p_organization or v_order.buyer_role<>p_role then
      raise exception 'buyer_required';
    end if;
    v_status:='cancelled';
  end if;
  if v_order.status<>'in_progress' then raise exception 'order_not_pending'; end if;

  if v_status in ('rejected','cancelled') then
    perform p.id from public.fruidges_products p
      join public.fruidges_order_items i on i.product_id=p.id
      where i.order_id=v_order.id order by p.id for update of p;
    if exists (
      select 1 from public.fruidges_products p
      join public.fruidges_order_items i on i.product_id=p.id
      where i.order_id=v_order.id and p.stock_cartons>2147483647-i.cartons
    ) then raise exception 'stock_restore_overflow'; end if;
    update public.fruidges_orders set status=v_status,updated_at=now() where id=v_order.id;
    perform set_config('fruidges.order_stock_release','on',true);
    for v_item in select product_id,cartons from public.fruidges_order_items
      where order_id=v_order.id and product_id is not null order by product_id
    loop
      update public.fruidges_products set stock_cartons=stock_cartons+v_item.cartons
        where id=v_item.product_id;
    end loop;
    perform set_config('fruidges.order_stock_release','off',true);
  else
    update public.fruidges_orders set status=v_status,updated_at=now() where id=v_order.id;
  end if;

  insert into public.fruidges_admin_control_audit(
    admin_user_id,represented_organization_id,represented_role,action,entity_id,details
  ) values (
    auth.uid(),p_organization,p_role,'order.'||p_action,v_order.id,
    jsonb_build_object('previous_status',v_order.status,'status',v_status)
  );
end
$$;
revoke all on function public.fruidges_admin_control_respond_to_order(text,uuid,uuid,text) from public,anon;
grant execute on function public.fruidges_admin_control_respond_to_order(text,uuid,uuid,text) to authenticated;

commit;
