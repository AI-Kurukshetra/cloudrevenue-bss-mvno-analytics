import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/tenant";

export async function GET() {
  try {
    const ctx = await getAuthContext();

    if (!ctx.user) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        id: ctx.user.id,
        email: ctx.user.email,
      },
      activeTenantId: ctx.activeTenantId,
      memberships: ctx.memberships,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        error: "Failed to load auth context",
        detail: error?.message ?? null,
      },
      { status: 500 }
    );
  }
}