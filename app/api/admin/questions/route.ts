import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { setQuestions } from "@/lib/sheets";
import { QuestionSchema } from "@/lib/types";

export const dynamic = "force-dynamic";

const BodySchema = z.object({
  questions: z.array(QuestionSchema),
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
    const ids = parsed.data.questions.map((q) => q.id);
    if (new Set(ids).size !== ids.length) {
      return NextResponse.json(
        { error: "질문 id가 중복됩니다." },
        { status: 400 },
      );
    }
    await setQuestions(parsed.data.questions);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("/api/admin/questions POST error", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "unknown" },
      { status: 500 },
    );
  }
}
