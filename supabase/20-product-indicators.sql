-- Persist supplier product highlights with role- and ownership-checked updates.
begin;

alter table public.fruidges_products
  add column is_best_price boolean not null default false,
  add column is_new_item boolean not null default false,
  add column is_price_down boolean not null default false;

create or replace function public.fruidges_guard_product_indicators()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  can_manage boolean;
begin
  if new.is_best_price is distinct from old.is_best_price
    or new.is_new_item is distinct from old.is_new_item
    or new.is_price_down is distinct from old.is_price_down then
    select exists (
      select 1
      from public.fruidges_memberships m
      where m.user_id = auth.uid()
        and m.status = 'active'
        and (
          m.role = 'admin'
          or (m.role = 'supplier' and m.organization_id = old.organization_id)
        )
    ) into can_manage;

    if not can_manage then
      raise exception using
        errcode = '42501',
        message = 'product_indicator_forbidden';
    end if;
  end if;

  return new;
end
$$;

revoke all on function public.fruidges_guard_product_indicators()
  from public, anon, authenticated;

create trigger fruidges_product_indicators_guard
  before update of is_best_price, is_new_item, is_price_down
  on public.fruidges_products
  for each row
  execute function public.fruidges_guard_product_indicators();

commit;
