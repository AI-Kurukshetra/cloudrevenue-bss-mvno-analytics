-- Phase 6-10: rating, billing, invoices, payments, portal support
-- Run this in Supabase Cloud SQL Editor.

create table if not exists public.rate_cards (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  service_type text not null check (service_type in ('voice', 'sms', 'data')),
  unit_type text not null check (unit_type in ('seconds', 'messages', 'mb')),
  rate_per_unit numeric(18,6) not null,
  currency char(3) not null default 'USD',
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, service_type, unit_type)
);

create table if not exists public.billing_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  billing_period_start date not null,
  billing_period_end date not null,
  status text not null default 'running' check (status in ('running', 'completed', 'failed')),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  account_id uuid not null references public.accounts(id) on delete restrict,
  billing_run_id uuid references public.billing_runs(id) on delete set null,
  invoice_number text not null,
  period_start date not null,
  period_end date not null,
  subtotal numeric(18,6) not null default 0,
  tax_total numeric(18,6) not null default 0,
  total_due numeric(18,6) not null default 0,
  currency char(3) not null default 'USD',
  status text not null default 'issued' check (status in ('draft', 'issued', 'paid', 'partial', 'overdue', 'void')),
  due_date date not null,
  created_at timestamptz not null default now(),
  unique (tenant_id, invoice_number)
);

create table if not exists public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete restrict,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  line_type text not null check (line_type in ('usage', 'recurring', 'adjustment', 'tax')),
  description text not null,
  quantity numeric(18,6) not null default 0,
  unit_price numeric(18,6) not null default 0,
  amount numeric(18,6) not null default 0,
  currency char(3) not null default 'USD',
  usage_record_id uuid references public.usage_records(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  account_id uuid not null references public.accounts(id) on delete restrict,
  invoice_id uuid references public.invoices(id) on delete set null,
  amount numeric(18,6) not null,
  currency char(3) not null default 'USD',
  payment_method text not null default 'card',
  provider text not null default 'manual',
  provider_ref text,
  status text not null default 'pending' check (status in ('pending', 'success', 'failed')),
  paid_at timestamptz,
  retry_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  payment_id uuid not null references public.payments(id) on delete cascade,
  attempt_no integer not null,
  status text not null check (status in ('success', 'failed')),
  request_payload jsonb not null default '{}'::jsonb,
  response_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_rate_cards_tenant on public.rate_cards(tenant_id);
create index if not exists idx_billing_runs_tenant on public.billing_runs(tenant_id, started_at);
create index if not exists idx_invoices_tenant on public.invoices(tenant_id, account_id, status);
create index if not exists idx_invoice_lines_invoice on public.invoice_lines(invoice_id);
create index if not exists idx_payments_tenant on public.payments(tenant_id, account_id, status);
create index if not exists idx_usage_records_rated on public.usage_records(tenant_id, rated_status, processed_at);

drop trigger if exists trg_rate_cards_updated_at on public.rate_cards;
create trigger trg_rate_cards_updated_at before update on public.rate_cards
for each row execute function public.set_updated_at();

-- RLS
alter table public.rate_cards enable row level security;
alter table public.billing_runs enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_lines enable row level security;
alter table public.payments enable row level security;
alter table public.payment_transactions enable row level security;

drop policy if exists rate_cards_select_tenant on public.rate_cards;
create policy rate_cards_select_tenant on public.rate_cards
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists rate_cards_insert_tenant on public.rate_cards;
create policy rate_cards_insert_tenant on public.rate_cards
for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists rate_cards_update_tenant on public.rate_cards;
create policy rate_cards_update_tenant on public.rate_cards
for update to authenticated using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists billing_runs_select_tenant on public.billing_runs;
create policy billing_runs_select_tenant on public.billing_runs
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists billing_runs_insert_tenant on public.billing_runs;
create policy billing_runs_insert_tenant on public.billing_runs
for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists billing_runs_update_tenant on public.billing_runs;
create policy billing_runs_update_tenant on public.billing_runs
for update to authenticated using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists invoices_select_tenant on public.invoices;
create policy invoices_select_tenant on public.invoices
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists invoices_insert_tenant on public.invoices;
create policy invoices_insert_tenant on public.invoices
for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists invoices_update_tenant on public.invoices;
create policy invoices_update_tenant on public.invoices
for update to authenticated using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists invoice_lines_select_tenant on public.invoice_lines;
create policy invoice_lines_select_tenant on public.invoice_lines
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists invoice_lines_insert_tenant on public.invoice_lines;
create policy invoice_lines_insert_tenant on public.invoice_lines
for insert to authenticated with check (public.is_tenant_member(tenant_id));

drop policy if exists payments_select_tenant on public.payments;
create policy payments_select_tenant on public.payments
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists payments_insert_tenant on public.payments;
create policy payments_insert_tenant on public.payments
for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists payments_update_tenant on public.payments;
create policy payments_update_tenant on public.payments
for update to authenticated using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

drop policy if exists payment_tx_select_tenant on public.payment_transactions;
create policy payment_tx_select_tenant on public.payment_transactions
for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists payment_tx_insert_tenant on public.payment_transactions;
create policy payment_tx_insert_tenant on public.payment_transactions
for insert to authenticated with check (public.is_tenant_member(tenant_id));
