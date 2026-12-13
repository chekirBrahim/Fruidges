-- Create new actor organizations with an administrator-selected country.
begin;

create or replace function public.fruidges_provision_membership_with_country(
  p_actor uuid,
  p_user uuid,
  p_role text,
  p_organization_name text,
  p_organization_id uuid,
  p_country_code text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare target uuid;
begin
  perform 1
    from public.fruidges_memberships
    where user_id=p_actor and role='admin' and status='active'
    for update;
  if not found then raise exception 'admin_required'; end if;

  if p_role is null or p_role not in ('supplier','importer','distributor','horeca','admin') then
    raise exception 'invalid_role';
  end if;
  if (nullif(trim(p_organization_name),'') is null) = (p_organization_id is null)
     or length(trim(coalesce(p_organization_name,''))) > 200 then
    raise exception 'invalid_organization';
  end if;

  if p_organization_id is null then
    if p_country_code is null or p_country_code !~ '^[A-Z]{2}$' then
      raise exception 'invalid_country';
    end if;
    insert into public.fruidges_organizations(name,country_code)
      values(trim(p_organization_name),p_country_code)
      returning id into target;
  else
    if p_country_code is not null then raise exception 'invalid_country'; end if;
    select id into target
      from public.fruidges_organizations
      where id=p_organization_id;
    if target is null then raise exception 'organization_not_found'; end if;
  end if;

  insert into public.fruidges_memberships(user_id,organization_id,role,status)
    values(p_user,target,p_role,'active');
  return target;
end
$$;

revoke all on function public.fruidges_provision_membership_with_country(uuid,uuid,text,text,uuid,text)
  from public, anon, authenticated;
grant execute on function public.fruidges_provision_membership_with_country(uuid,uuid,text,text,uuid,text)
  to service_role;

commit;
