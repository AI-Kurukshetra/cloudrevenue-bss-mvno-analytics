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
  let { data: wallet } = await supabase
    .from("wallet_accounts")
    .select("*")
    .eq("tenant_id", activeTenantId)
    .eq("account_id", parsed.data.account_id)
    .maybeSingle();

  if (!wallet) {
    const { data: created, error: createError } = await supabase
      .from("wallet_accounts")
      .insert({
        tenant_id: activeTenantId,
        account_id: parsed.data.account_id,
        currency: "USD",
        balance: 0,
      })
      .select("*")
      .single();
    if (createError || !created) return NextResponse.json({ error: createError?.message || "Wallet create failed" }, { status: 400 });
    wallet = created;
  }

  const newBalance = Number(wallet.balance) + Number(parsed.data.amount);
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
    type: "topup",
    amount: parsed.data.amount,
    currency: wallet.currency,
    description: parsed.data.description ?? "Manual top-up",
  });

  return NextResponse.json({ data: updated });
}
