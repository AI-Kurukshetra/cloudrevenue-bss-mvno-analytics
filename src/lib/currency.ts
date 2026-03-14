import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function convertCurrency(params: {
  tenantId: string;
  amount: number;
  fromCurrency: string;
  toCurrency: string;
}) {
  const { tenantId, amount, fromCurrency, toCurrency } = params;
  if (fromCurrency.toUpperCase() === toCurrency.toUpperCase()) {
    return amount;
  }

  const supabase = await createSupabaseServerClient();
  const today = new Date().toISOString().slice(0, 10);
  const { data } = await supabase
    .from("exchange_rates")
    .select("rate")
    .eq("tenant_id", tenantId)
    .eq("base_currency", fromCurrency.toUpperCase())
    .eq("quote_currency", toCurrency.toUpperCase())
    .lte("effective_date", today)
    .order("effective_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data?.rate) {
    return amount;
  }

  return Number((amount * Number(data.rate)).toFixed(6));
}
