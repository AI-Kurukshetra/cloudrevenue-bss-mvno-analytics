-- Phase 3-5: catalog, subscriptions, usage pipeline (for Supabase Cloud SQL Editor)

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  code text not null,
  name text not null,
  service_type text not null check (service_type in ('voice', 'sms', 'data', 'bundle', 'addon')),
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, code)
);

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  product_id uuid not null references public.products(id) on delete restrict,
  code text not null,
  name text not null,
  billing_type text not null check (billing_type in ('prepaid', 'postpaid')),
  recurring_fee numeric(18,6) not null default 0,
  currency char(3) not null default 'USD',
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, code)
);

create table if not exists public.sim_inventory (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  iccid text not null,
  imsi text,
  msisdn text,
  status text not null default 'available' check (status in ('available', 'assigned', 'blocked', 'retired')),
  assigned_subscription_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, iccid),
  unique (tenant_id, msisdn)
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  customer_id uuid not null references public.customers(id) on delete restrict,
  account_id uuid not null references public.accounts(id) on delete restrict,
  plan_id uuid not null references public.plans(id) on delete restrict,
  sim_id uuid references public.sim_inventory(id) on delete set null,
  msisdn text not null,
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended', 'terminated')),
  activated_at timestamptz,
  terminated_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, msisdn)
);

alter table public.sim_inventory
  drop constraint if exists sim_inventory_assigned_subscription_id_fkey;
alter table public.sim_inventory
  add constraint sim_inventory_assigned_subscription_id_fkey
  foreign key (assigned_subscription_id)
  references public.subscriptions(id) on delete set null;

create table if not exists public.cdrs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  source text not null,
  source_record_id text not null,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  msisdn text not null,
  service_type text not null check (service_type in ('voice', 'sms', 'data')),
  event_time timestamptz not null,
  duration_seconds integer,
  usage_units numeric(18,6),
  destination text,
  network_code text,
  ingest_status text not null default 'normalized' check (ingest_status in ('received', 'normalized', 'rated', 'billed', 'failed')),
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (tenant_id, source, source_record_id)
);

create table if not exists public.usage_records (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  cdr_id uuid not null references public.cdrs(id) on delete cascade,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  account_id uuid references public.accounts(id) on delete set null,
  service_type text not null check (service_type in ('voice', 'sms', 'data')),
  quantity numeric(18,6) not null default 0,
  unit_type text not null check (unit_type in ('seconds', 'messages', 'mb')),
  rated_status text not null default 'pending' check (rated_status in ('pending', 'rated', 'billed')),
  billable_amount numeric(18,6) not null default 0,
  currency char(3) not null default 'USD',
  processed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (cdr_id)
);

create index if not exists idx_products_tenant on public.products(tenant_id);
create index if not exists idx_plans_tenant on public.plans(tenant_id);
create index if not exists idx_sim_inventory_tenant on public.sim_inventory(tenant_id, status);
create index if not exists idx_subscriptions_tenant on public.subscriptions(tenant_id, status);
create index if not exists idx_subscriptions_account on public.subscriptions(account_id);
create index if not exists idx_cdrs_tenant_event_time on public.cdrs(tenant_id, event_time);
create index if not exists idx_usage_records_tenant_processed on public.usage_records(tenant_id, processed_at);

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists trg_plans_updated_at on public.plans;
create trigger trg_plans_updated_at before update on public.plans
for each row execute function public.set_updated_at();

drop trigger if exists trg_sim_inventory_updated_at on public.sim_inventory;
create trigger trg_sim_inventory_updated_at before update on public.sim_inventory
for each row execute function public.set_updated_at();

drop trigger if exists trg_subscriptions_updated_at on public.subscriptions;
create trigger trg_subscriptions_updated_at before update on public.subscriptions
for each row execute function public.set_updated_at();

alter table public.products enable row level security;
alter table public.plans enable row level security;
alter table public.sim_inventory enable row level security;
alter table public.subscriptions enable row level security;
alter table public.cdrs enable row level security;
alter table public.usage_records enable row level security;

drop policy if exists products_select_tenant on public.products;
create policy products_select_tenant on public.products
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists products_insert_tenant on public.products;
create policy products_insert_tenant on public.products
for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists products_update_tenant on public.products;
create policy products_update_tenant on public.products
for update to authenticated using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));
drop policy if exists products_delete_tenant on public.products;
create policy products_delete_tenant on public.products
for delete to authenticated using (public.is_tenant_member(tenant_id));

drop policy if exists plans_select_tenant on public.plans;
create policy plans_select_tenant on public.plans
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists plans_insert_tenant on public.plans;
create policy plans_insert_tenant on public.plans
for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists plans_update_tenant on public.plans;
create policy plans_update_tenant on public.plans
for update to authenticated using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));
drop policy if exists plans_delete_tenant on public.plans;
create policy plans_delete_tenant on public.plans
for delete to authenticated using (public.is_tenant_member(tenant_id));

drop policy if exists sim_inventory_select_tenant on public.sim_inventory;
create policy sim_inventory_select_tenant on public.sim_inventory
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists sim_inventory_insert_tenant on public.sim_inventory;
create policy sim_inventory_insert_tenant on public.sim_inventory
for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists sim_inventory_update_tenant on public.sim_inventory;
create policy sim_inventory_update_tenant on public.sim_inventory
for update to authenticated using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));
drop policy if exists sim_inventory_delete_tenant on public.sim_inventory;
create policy sim_inventory_delete_tenant on public.sim_inventory
for delete to authenticated using (public.is_tenant_member(tenant_id));

drop policy if exists subscriptions_select_tenant on public.subscriptions;
create policy subscriptions_select_tenant on public.subscriptions
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists subscriptions_insert_tenant on public.subscriptions;
create policy subscriptions_insert_tenant on public.subscriptions
for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists subscriptions_update_tenant on public.subscriptions;
create policy subscriptions_update_tenant on public.subscriptions
for update to authenticated using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));
drop policy if exists subscriptions_delete_tenant on public.subscriptions;
create policy subscriptions_delete_tenant on public.subscriptions
for delete to authenticated using (public.is_tenant_member(tenant_id));

drop policy if exists cdrs_select_tenant on public.cdrs;
create policy cdrs_select_tenant on public.cdrs
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists cdrs_insert_tenant on public.cdrs;
create policy cdrs_insert_tenant on public.cdrs
for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists cdrs_update_tenant on public.cdrs;
create policy cdrs_update_tenant on public.cdrs
for update to authenticated using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));
drop policy if exists cdrs_delete_tenant on public.cdrs;
create policy cdrs_delete_tenant on public.cdrs
for delete to authenticated using (public.is_tenant_member(tenant_id));

drop policy if exists usage_records_select_tenant on public.usage_records;
create policy usage_records_select_tenant on public.usage_records
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists usage_records_insert_tenant on public.usage_records;
create policy usage_records_insert_tenant on public.usage_records
for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists usage_records_update_tenant on public.usage_records;
create policy usage_records_update_tenant on public.usage_records
for update to authenticated using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));
drop policy if exists usage_records_delete_tenant on public.usage_records;
create policy usage_records_delete_tenant on public.usage_records
for delete to authenticated using (public.is_tenant_member(tenant_id));
