-- Phase 11-16: tax, fraud, assurance, settlements, audit, partners
-- Run this in Supabase Cloud SQL Editor.

create table if not exists public.tax_rules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  service_type text not null check (service_type in ('voice', 'sms', 'data')),
  country_code text not null default 'US',
  tax_name text not null,
  tax_rate_percent numeric(10,4) not null default 0,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, service_type, country_code, tax_name)
);

create table if not exists public.fraud_alerts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  account_id uuid references public.accounts(id) on delete set null,
  severity text not null check (severity in ('low', 'medium', 'high', 'critical')),
  alert_type text not null,
  alert_message text not null,
  status text not null default 'open' check (status in ('open', 'investigating', 'closed')),
  detected_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.revenue_assurance_checks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  check_name text not null,
  period_start date not null,
  period_end date not null,
  expected_amount numeric(18,6) not null default 0,
  actual_amount numeric(18,6) not null default 0,
  variance_amount numeric(18,6) not null default 0,
  status text not null default 'ok' check (status in ('ok', 'warning', 'critical')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.settlements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  period_start date not null,
  period_end date not null,
  carrier_name text not null,
  currency char(3) not null default 'USD',
  total_amount numeric(18,6) not null default 0,
  status text not null default 'calculated' check (status in ('calculated', 'approved', 'disputed', 'paid')),
  created_at timestamptz not null default now()
);

create table if not exists public.settlement_lines (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  settlement_id uuid not null references public.settlements(id) on delete cascade,
  service_type text not null check (service_type in ('voice', 'sms', 'data')),
  network_code text,
  usage_count numeric(18,6) not null default 0,
  rate_per_unit numeric(18,6) not null default 0,
  amount numeric(18,6) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  actor_user_id uuid references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  name text not null,
  partner_type text not null check (partner_type in ('carrier', 'payment_provider', 'reseller', 'integrator')),
  status text not null default 'active' check (status in ('active', 'inactive')),
  contact_email text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.partner_api_keys (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  partner_id uuid not null references public.partners(id) on delete cascade,
  key_name text not null,
  api_key_hash text not null,
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now()
);

create index if not exists idx_tax_rules_tenant on public.tax_rules(tenant_id);
create index if not exists idx_fraud_alerts_tenant on public.fraud_alerts(tenant_id, status, severity);
create index if not exists idx_assurance_tenant on public.revenue_assurance_checks(tenant_id, created_at);
create index if not exists idx_settlements_tenant on public.settlements(tenant_id, period_start, period_end);
create index if not exists idx_settlement_lines_settlement on public.settlement_lines(settlement_id);
create index if not exists idx_audit_logs_tenant on public.audit_logs(tenant_id, created_at);
create index if not exists idx_partners_tenant on public.partners(tenant_id, status);

drop trigger if exists trg_tax_rules_updated_at on public.tax_rules;
create trigger trg_tax_rules_updated_at before update on public.tax_rules
for each row execute function public.set_updated_at();

drop trigger if exists trg_partners_updated_at on public.partners;
create trigger trg_partners_updated_at before update on public.partners
for each row execute function public.set_updated_at();

alter table public.tax_rules enable row level security;
alter table public.fraud_alerts enable row level security;
alter table public.revenue_assurance_checks enable row level security;
alter table public.settlements enable row level security;
alter table public.settlement_lines enable row level security;
alter table public.audit_logs enable row level security;
alter table public.partners enable row level security;
alter table public.partner_api_keys enable row level security;

drop policy if exists tax_rules_select_tenant on public.tax_rules;
create policy tax_rules_select_tenant on public.tax_rules
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tax_rules_insert_tenant on public.tax_rules;
create policy tax_rules_insert_tenant on public.tax_rules
for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists tax_rules_update_tenant on public.tax_rules;
create policy tax_rules_update_tenant on public.tax_rules
for update to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

drop policy if exists fraud_alerts_select_tenant on public.fraud_alerts;
create policy fraud_alerts_select_tenant on public.fraud_alerts
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists fraud_alerts_insert_tenant on public.fraud_alerts;
create policy fraud_alerts_insert_tenant on public.fraud_alerts
for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists fraud_alerts_update_tenant on public.fraud_alerts;
create policy fraud_alerts_update_tenant on public.fraud_alerts
for update to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

drop policy if exists assurance_select_tenant on public.revenue_assurance_checks;
create policy assurance_select_tenant on public.revenue_assurance_checks
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists assurance_insert_tenant on public.revenue_assurance_checks;
create policy assurance_insert_tenant on public.revenue_assurance_checks
for insert to authenticated with check (public.is_tenant_member(tenant_id));

drop policy if exists settlements_select_tenant on public.settlements;
create policy settlements_select_tenant on public.settlements
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists settlements_insert_tenant on public.settlements;
create policy settlements_insert_tenant on public.settlements
for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists settlements_update_tenant on public.settlements;
create policy settlements_update_tenant on public.settlements
for update to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

drop policy if exists settlement_lines_select_tenant on public.settlement_lines;
create policy settlement_lines_select_tenant on public.settlement_lines
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists settlement_lines_insert_tenant on public.settlement_lines;
create policy settlement_lines_insert_tenant on public.settlement_lines
for insert to authenticated with check (public.is_tenant_member(tenant_id));

drop policy if exists audit_logs_select_tenant on public.audit_logs;
create policy audit_logs_select_tenant on public.audit_logs
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists audit_logs_insert_tenant on public.audit_logs;
create policy audit_logs_insert_tenant on public.audit_logs
for insert to authenticated with check (public.is_tenant_member(tenant_id));

drop policy if exists partners_select_tenant on public.partners;
create policy partners_select_tenant on public.partners
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists partners_insert_tenant on public.partners;
create policy partners_insert_tenant on public.partners
for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists partners_update_tenant on public.partners;
create policy partners_update_tenant on public.partners
for update to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

drop policy if exists partner_keys_select_tenant on public.partner_api_keys;
create policy partner_keys_select_tenant on public.partner_api_keys
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists partner_keys_insert_tenant on public.partner_api_keys;
create policy partner_keys_insert_tenant on public.partner_api_keys
for insert to authenticated with check (public.is_tenant_member(tenant_id));
