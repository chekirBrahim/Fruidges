-- Requires 13-market-roles-and-visibility.sql for product audience and channel checks.
-- Supplier order minimums are optional organization-level settings.
begin;

create table public.fruidges_supplier_order_minimums (
  organization_id uuid primary key
    references public.fruidges_organizations(id) on delete cascade,
  minimum_order_quantity_cartons integer
    check (minimum_order_quantity_cartons is null or minimum_order_quantity_cartons > 0),
  minimum_order_pallets integer
    check (minimum_order_pallets is null or minimum_order_pallets > 0)
);

alter table public.fruidges_supplier_order_minimums enable row level security;
revoke all on public.fruidges_supplier_order_minimums from public, anon, authenticated;
grant select, insert, update on public.fruidges_supplier_order_minimums to authenticated;

create policy supplier_order_minimums_read
  on public.fruidges_supplier_order_minimums
  for select to authenticated
  using (exists (
    select 1
    from public.fruidges_memberships m
    where m.user_id = (select auth.uid())
      and m.status = 'active'
      and (
        m.role = 'admin'
        or (m.role = 'supplier' and m.organization_id = fruidges_supplier_order_minimums.organization_id)
        or (
          m.role = 'importer'
          and exists (
            select 1
            from public.fruidges_products p
            where p.organization_id = fruidges_supplier_order_minimums.organization_id
              and p.status = 'published'
              and p.sales_channel = 'source'
              and m.role = any(p.audience_roles)
          )
        )
      )
  ));

create policy supplier_order_minimums_insert
  on public.fruidges_supplier_order_minimums
  for insert to authenticated
  with check (exists (
    select 1
    from public.fruidges_memberships m
    where m.user_id = (select auth.uid())
      and m.status = 'active'
      and (
        m.role = 'admin'
        or (m.role = 'supplier' and m.organization_id = fruidges_supplier_order_minimums.organization_id)
      )
  ));

create policy supplier_order_minimums_update
  on public.fruidges_supplier_order_minimums
  for update to authenticated
  using (exists (
    select 1
    from public.fruidges_memberships m
    where m.user_id = (select auth.uid())
      and m.status = 'active'
      and (
        m.role = 'admin'
        or (m.role = 'supplier' and m.organization_id = fruidges_supplier_order_minimums.organization_id)
      )
  ))
  with check (exists (
    select 1
    from public.fruidges_memberships m
    where m.user_id = (select auth.uid())
      and m.status = 'active'
      and (
        m.role = 'admin'
        or (m.role = 'supplier' and m.organization_id = fruidges_supplier_order_minimums.organization_id)
      )
  ));

commit;
