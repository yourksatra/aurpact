import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    app: "Aurpact — Pacta by Auren",
    phase: 0,
    timestamp: new Date().toISOString(),
  });
}
