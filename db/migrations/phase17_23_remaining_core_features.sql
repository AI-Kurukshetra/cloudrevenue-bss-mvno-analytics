-- Phase 17-23 remaining core features
-- Run this in Supabase Cloud SQL Editor.

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  account_id uuid references public.accounts(id) on delete set null,
  customer_id uuid references public.customers(id) on delete set null,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  subject text not null,
  description text,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  assigned_to uuid references auth.users(id),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
); 

create table if not exists public.notification_rules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  name text not null,
  rule_type text not null check (rule_type in ('usage_threshold', 'low_balance', 'payment_failed', 'invoice_due')),
  service_type text check (service_type in ('voice', 'sms', 'data')),
  threshold_value numeric(18,6),
  channel text not null default 'email' check (channel in ('email', 'sms', 'push', 'webhook')),
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  customer_id uuid references public.customers(id) on delete set null,
  account_id uuid references public.accounts(id) on delete set null,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  rule_id uuid references public.notification_rules(id) on delete set null,
  channel text not null,
  template_code text,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed')),
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.wallet_accounts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  account_id uuid not null references public.accounts(id) on delete cascade,
  currency char(3) not null default 'USD',
  balance numeric(18,6) not null default 0,
  status text not null default 'active' check (status in ('active', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, account_id)
);

create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  wallet_id uuid not null references public.wallet_accounts(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  usage_record_id uuid references public.usage_records(id) on delete set null,
  type text not null check (type in ('topup', 'debit', 'credit', 'adjustment')),
  amount numeric(18,6) not null,
  currency char(3) not null default 'USD',
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  code text not null,
  name text not null,
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  discount_value numeric(18,6) not null,
  service_type text check (service_type in ('voice', 'sms', 'data')),
  status text not null default 'active' check (status in ('active', 'inactive')),
  start_date date,
  end_date date,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (tenant_id, code)
);

create table if not exists public.promotion_subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  promotion_id uuid not null references public.promotions(id) on delete cascade,
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  unique (promotion_id, subscription_id)
);

create table if not exists public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  base_currency char(3) not null,
  quote_currency char(3) not null,
  rate numeric(18,8) not null,
  effective_date date not null default current_date,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (tenant_id, base_currency, quote_currency, effective_date)
);

create table if not exists public.credit_profiles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  account_id uuid not null references public.accounts(id) on delete cascade,
  credit_score integer check (credit_score between 300 and 900),
  credit_limit numeric(18,6) not null default 0,
  deposit_amount numeric(18,6) not null default 0,
  risk_level text not null default 'medium' check (risk_level in ('low', 'medium', 'high')),
  status text not null default 'active' check (status in ('active', 'review', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, account_id)
);

create table if not exists public.dunning_cases (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  account_id uuid not null references public.accounts(id) on delete cascade,
  invoice_id uuid references public.invoices(id) on delete set null,
  stage integer not null default 1 check (stage between 1 and 5),
  amount_due numeric(18,6) not null default 0,
  next_action_at timestamptz,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'writeoff')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.revenue_recognition_entries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  invoice_id uuid references public.invoices(id) on delete set null,
  account_id uuid references public.accounts(id) on delete set null,
  recognition_date date not null default current_date,
  recognized_amount numeric(18,6) not null default 0,
  currency char(3) not null default 'USD',
  status text not null default 'recognized' check (status in ('recognized', 'deferred', 'reversed')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.api_request_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  partner_id uuid references public.partners(id) on delete set null,
  endpoint text not null,
  request_ip text,
  status_code integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_support_tickets_tenant on public.support_tickets(tenant_id, status, priority);
create index if not exists idx_notifications_tenant on public.notifications(tenant_id, status, created_at);
create index if not exists idx_wallet_accounts_tenant on public.wallet_accounts(tenant_id, account_id);
create index if not exists idx_wallet_tx_tenant on public.wallet_transactions(tenant_id, created_at);
create index if not exists idx_promotions_tenant on public.promotions(tenant_id, status);
create index if not exists idx_exchange_rates_tenant on public.exchange_rates(tenant_id, effective_date);
create index if not exists idx_credit_profiles_tenant on public.credit_profiles(tenant_id, account_id);
create index if not exists idx_dunning_tenant on public.dunning_cases(tenant_id, status, stage);
create index if not exists idx_rev_rec_tenant on public.revenue_recognition_entries(tenant_id, recognition_date);
create index if not exists idx_api_logs_tenant on public.api_request_logs(tenant_id, created_at);

drop trigger if exists trg_support_tickets_updated_at on public.support_tickets;
create trigger trg_support_tickets_updated_at before update on public.support_tickets
for each row execute function public.set_updated_at();
drop trigger if exists trg_wallet_accounts_updated_at on public.wallet_accounts;
create trigger trg_wallet_accounts_updated_at before update on public.wallet_accounts
for each row execute function public.set_updated_at();
drop trigger if exists trg_credit_profiles_updated_at on public.credit_profiles;
create trigger trg_credit_profiles_updated_at before update on public.credit_profiles
for each row execute function public.set_updated_at();
drop trigger if exists trg_dunning_cases_updated_at on public.dunning_cases;
create trigger trg_dunning_cases_updated_at before update on public.dunning_cases
for each row execute function public.set_updated_at();

alter table public.support_tickets enable row level security;
alter table public.notification_rules enable row level security;
alter table public.notifications enable row level security;
alter table public.wallet_accounts enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.promotions enable row level security;
alter table public.promotion_subscriptions enable row level security;
alter table public.exchange_rates enable row level security;
alter table public.credit_profiles enable row level security;
alter table public.dunning_cases enable row level security;
alter table public.revenue_recognition_entries enable row level security;
alter table public.api_request_logs enable row level security;

drop policy if exists support_tickets_select_tenant on public.support_tickets;
create policy support_tickets_select_tenant on public.support_tickets for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists support_tickets_insert_tenant on public.support_tickets;
create policy support_tickets_insert_tenant on public.support_tickets for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists support_tickets_update_tenant on public.support_tickets;
create policy support_tickets_update_tenant on public.support_tickets for update to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

drop policy if exists notification_rules_select_tenant on public.notification_rules;
create policy notification_rules_select_tenant on public.notification_rules for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists notification_rules_insert_tenant on public.notification_rules;
create policy notification_rules_insert_tenant on public.notification_rules for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists notifications_select_tenant on public.notifications;
create policy notifications_select_tenant on public.notifications for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists notifications_insert_tenant on public.notifications;
create policy notifications_insert_tenant on public.notifications for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists notifications_update_tenant on public.notifications;
create policy notifications_update_tenant on public.notifications for update to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

drop policy if exists wallet_accounts_select_tenant on public.wallet_accounts;
create policy wallet_accounts_select_tenant on public.wallet_accounts for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists wallet_accounts_insert_tenant on public.wallet_accounts;
create policy wallet_accounts_insert_tenant on public.wallet_accounts for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists wallet_accounts_update_tenant on public.wallet_accounts;
create policy wallet_accounts_update_tenant on public.wallet_accounts for update to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

drop policy if exists wallet_tx_select_tenant on public.wallet_transactions;
create policy wallet_tx_select_tenant on public.wallet_transactions for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists wallet_tx_insert_tenant on public.wallet_transactions;
create policy wallet_tx_insert_tenant on public.wallet_transactions for insert to authenticated with check (public.is_tenant_member(tenant_id));

drop policy if exists promotions_select_tenant on public.promotions;
create policy promotions_select_tenant on public.promotions for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists promotions_insert_tenant on public.promotions;
create policy promotions_insert_tenant on public.promotions for insert to authenticated with check (public.is_tenant_member(tenant_id));

drop policy if exists promotion_subs_select_tenant on public.promotion_subscriptions;
create policy promotion_subs_select_tenant on public.promotion_subscriptions for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists promotion_subs_insert_tenant on public.promotion_subscriptions;
create policy promotion_subs_insert_tenant on public.promotion_subscriptions for insert to authenticated with check (public.is_tenant_member(tenant_id));

drop policy if exists exchange_rates_select_tenant on public.exchange_rates;
create policy exchange_rates_select_tenant on public.exchange_rates for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists exchange_rates_insert_tenant on public.exchange_rates;
create policy exchange_rates_insert_tenant on public.exchange_rates for insert to authenticated with check (public.is_tenant_member(tenant_id));

drop policy if exists credit_profiles_select_tenant on public.credit_profiles;
create policy credit_profiles_select_tenant on public.credit_profiles for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists credit_profiles_insert_tenant on public.credit_profiles;
create policy credit_profiles_insert_tenant on public.credit_profiles for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists credit_profiles_update_tenant on public.credit_profiles;
create policy credit_profiles_update_tenant on public.credit_profiles for update to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

drop policy if exists dunning_select_tenant on public.dunning_cases;
create policy dunning_select_tenant on public.dunning_cases for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists dunning_insert_tenant on public.dunning_cases;
create policy dunning_insert_tenant on public.dunning_cases for insert to authenticated with check (public.is_tenant_member(tenant_id));
drop policy if exists dunning_update_tenant on public.dunning_cases;
create policy dunning_update_tenant on public.dunning_cases for update to authenticated using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

drop policy if exists rev_rec_select_tenant on public.revenue_recognition_entries;
create policy rev_rec_select_tenant on public.revenue_recognition_entries for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists rev_rec_insert_tenant on public.revenue_recognition_entries;
create policy rev_rec_insert_tenant on public.revenue_recognition_entries for insert to authenticated with check (public.is_tenant_member(tenant_id));

drop policy if exists api_logs_select_tenant on public.api_request_logs;
create policy api_logs_select_tenant on public.api_request_logs for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists api_logs_insert_tenant on public.api_request_logs;
create policy api_logs_insert_tenant on public.api_request_logs for insert to authenticated with check (public.is_tenant_member(tenant_id));
