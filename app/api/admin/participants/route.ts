import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { setParticipants } from "@/lib/sheets";

export const dynamic = "force-dynamic";

const BodySchema = z.object({
  names: z.array(z.string()),
});

export async function POST(request: Request) {
  const unauthorized = requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const body = await request.json();
    const parsed = BodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "invalid payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const clean = parsed.data.names
      .map((n) => n.trim())
      .filter((n) => n.length > 0);
    if (new Set(clean).size !== clean.length) {
      return NextResponse.json(
        { error: "중복된 이름이 있습니다." },
        { status: 400 },
      );
    }
    await setParticipants(clean);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("/api/admin/participants POST error", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "unknown" },
      { status: 500 },
    );
  }
}
