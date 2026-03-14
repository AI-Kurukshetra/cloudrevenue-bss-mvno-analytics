import { NextResponse } from "next/server";

  export async function GET() {
    return NextResponse.json({
      service: "cloudrevenue-bss",
      status: "ok",
      timestamp: new Date().toISOString(),
    });
  }
  