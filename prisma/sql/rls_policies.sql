-- Row-Level Security for multi-tenant family access.
--
-- Prisma does not manage RLS, so this file is applied as a follow-up raw-SQL
-- migration after `prisma migrate dev` (e.g. via a `prisma/migrations/<ts>_rls/migration.sql`
-- or a plain `psql -f` step in CI/CD). The app connects using a low-privilege
-- Postgres role (e.g. `app_user`) that is NEVER the table owner, so RLS is
-- actually enforced (table owners bypass RLS by default).
--
-- Session wiring: on each request, the API layer runs
--   SET LOCAL app.current_user_id = '<uid>';
-- inside the same transaction as the query, after authenticating the caller.
-- Policies below resolve the caller's family memberships from that GUC.

-- 1. Helper: family_group_ids the current session's user belongs to.
create or replace function app_current_family_group_ids()
returns setof text
language sql
stable
as $$
  select family_group_id
  from family_memberships
  where user_id = current_setting('app.current_user_id', true)
$$;

-- 2. Enable RLS + a single "member of family" policy per tenant-scoped table.
alter table family_groups        enable row level security;
alter table assets                enable row level security;
alter table liabilities           enable row level security;
alter table beneficiaries         enable row level security;
alter table asset_nominee_allocations enable row level security;

create policy family_groups_isolation on family_groups
  using (id in (select app_current_family_group_ids()));

create policy assets_isolation on assets
  using (family_group_id in (select app_current_family_group_ids()));

create policy liabilities_isolation on liabilities
  using (family_group_id in (select app_current_family_group_ids()));

create policy beneficiaries_isolation on beneficiaries
  using (family_group_id in (select app_current_family_group_ids()));

-- asset_nominee_allocations has no family_group_id column directly; join through assets.
create policy asset_nominee_allocations_isolation on asset_nominee_allocations
  using (
    asset_id in (
      select id from assets
      where family_group_id in (select app_current_family_group_ids())
    )
  );

-- 3. Defense-in-depth: DB-level trigger enforcing 100% allocation split.
-- Mirrors the application-layer Zod validation in
-- src/lib/beneficiary-allocation.ts. Runs on insert/update/delete of a row
-- and re-checks the full (asset_id, allocation_role[, priority_order]) group.
-- BENEFICIARY / LEGAL_HEIR must total exactly 100%; CONTINGENT_BENEFICIARY is
-- checked per priority_order tier; NOMINEE is informational (custodianship,
-- not beneficial ownership) and is intentionally NOT required to sum to 100.
create or replace function enforce_allocation_split()
returns trigger
language plpgsql
as $$
declare
  target_asset_id text;
  target_role text;
  target_priority int;
  total numeric(6,2);
begin
  target_asset_id := coalesce(new.asset_id, old.asset_id);
  target_role := coalesce(new.allocation_role, old.allocation_role);
  target_priority := coalesce(new.priority_order, old.priority_order);

  if target_role not in ('BENEFICIARY', 'LEGAL_HEIR', 'CONTINGENT_BENEFICIARY') then
    return coalesce(new, old);
  end if;

  select coalesce(sum(allocation_percent), 0) into total
  from asset_nominee_allocations
  where asset_id = target_asset_id
    and allocation_role = target_role
    and (target_role <> 'CONTINGENT_BENEFICIARY' or priority_order = target_priority);

  if total <> 0 and total <> 100 then
    raise exception
      'Allocation split for asset % / role % (tier %) must total 100%%, got %%',
      target_asset_id, target_role, target_priority, total;
  end if;

  return coalesce(new, old);
end;
$$;

create constraint trigger asset_nominee_allocations_split_check
  after insert or update or delete on asset_nominee_allocations
  deferrable initially deferred
  for each row
  execute function enforce_allocation_split();
