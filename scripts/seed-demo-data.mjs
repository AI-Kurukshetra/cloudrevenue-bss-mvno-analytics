import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function idSuffix() {
  return Math.floor(Math.random() * 9000 + 1000).toString();
}

async function run() {
  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .select("id, code")
    .eq("code", "DEMO")
    .single();

  if (tenantError || !tenant) {
    throw new Error(`Cannot find tenant DEMO: ${tenantError?.message ?? "not found"}`);
  }

  const customersToInsert = [
    {
      tenant_id: tenant.id,
      customer_number: `CUST-DEMO-${idSuffix()}`,
      customer_type: "individual",
      full_name: "Alice Johnson",
      email: "alice.johnson@example.com",
      phone: "+15551000001",
      status: "active",
    },
    {
      tenant_id: tenant.id,
      customer_number: `CUST-DEMO-${idSuffix()}`,
      customer_type: "business",
      business_name: "Acme Mobility Ltd",
      email: "billing@acmemobility.com",
      phone: "+15551000002",
      status: "active",
    },
  ];

  const { data: customers, error: customersError } = await supabase
    .from("customers")
    .insert(customersToInsert)
    .select("id, tenant_id, customer_number, customer_type, full_name, business_name");

  if (customersError || !customers?.length) {
    throw new Error(`Failed to insert customers: ${customersError?.message ?? "unknown error"}`);
  }

  const accountsToInsert = customers.map((c, idx) => ({
    tenant_id: c.tenant_id,
    customer_id: c.id,
    account_number: `ACC-DEMO-${idSuffix()}`,
    account_type: idx === 0 ? "prepaid" : "postpaid",
    status: "active",
    currency: "USD",
    current_balance: 0,
    credit_limit: idx === 0 ? 0 : 100,
  }));

  const { data: accounts, error: accountsError } = await supabase
    .from("accounts")
    .insert(accountsToInsert)
    .select("id, customer_id, account_number, account_type, currency, credit_limit");

  if (accountsError) {
    throw new Error(`Failed to insert accounts: ${accountsError.message}`);
  }

  console.log(JSON.stringify({ tenant, customers, accounts }, null, 2));
}

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
