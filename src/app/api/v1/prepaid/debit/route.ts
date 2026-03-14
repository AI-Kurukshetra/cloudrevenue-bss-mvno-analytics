import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  account_id: z.string().uuid(),
  amount: z.number().positive(),
  description: z.string().max(200).optional(),
});

export async function POST(request: Request) {
  const { user, activeTenantId } = await getAuthContext();
  if (!user || !activeTenantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const supabase = await createSupabaseServerClient();
  const { data: wallet, error: walletError } = await supabase
    .from("wallet_accounts")
    .select("*")
    .eq("tenant_id", activeTenantId)
    .eq("account_id", parsed.data.account_id)
    .single();
  if (walletError || !wallet) return NextResponse.json({ error: "Wallet not found" }, { status: 404 });

  const newBalance = Number(wallet.balance) - Number(parsed.data.amount);
  if (newBalance < 0) return NextResponse.json({ error: "Insufficient prepaid balance" }, { status: 400 });

  const { data: updated, error: updateError } = await supabase
    .from("wallet_accounts")
    .update({ balance: Number(newBalance.toFixed(6)) })
    .eq("id", wallet.id)
    .eq("tenant_id", activeTenantId)
    .select("*")
    .single();
  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 400 });

  await supabase.from("wallet_transactions").insert({
    tenant_id: activeTenantId,
    wallet_id: wallet.id,
    account_id: parsed.data.account_id,
    type: "debit",
    amount: Number(parsed.data.amount) * -1,
    currency: wallet.currency,
    description: parsed.data.description ?? "Manual debit",
  });

  return NextResponse.json({ data: updated });
}
