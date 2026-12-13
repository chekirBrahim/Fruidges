-- Add supplier-wide cut-off, Kuwait arrival ETA, and cold-chain reference.
begin;

alter table public.fruidges_supplier_order_minimums
  add column pre_order_cutoff_at timestamptz,
  add column kuwait_arrival_eta timestamptz,
  add column cold_chain_flight_uld_reference text
    check (
      cold_chain_flight_uld_reference is null
      or length(btrim(cold_chain_flight_uld_reference)) between 1 and 160
    );

commit;
