import { NextResponse } from "next/server";
import {
  getParticipants,
  getQuestions,
  getResponses,
  upsertResponse,
} from "@/lib/sheets";
import { SubmitResponseSchema } from "@/lib/types";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const unauthorized = requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const [questions, participants, responses] = await Promise.all([
      getQuestions(),
      getParticipants(),
      getResponses(),
    ]);
    return NextResponse.json({ questions, participants, responses });
  } catch (err) {
    console.error("/api/responses GET error", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "unknown" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = SubmitResponseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "invalid payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const { name, answers } = parsed.data;

    const participants = await getParticipants();
    if (!participants.some((p) => p.name === name)) {
      return NextResponse.json(
        { error: "명단에 등록되지 않은 이름입니다." },
        { status: 403 },
      );
    }

    const questions = await getQuestions();
    const missing: string[] = [];
    for (const q of questions) {
      if (q.required && !(answers[q.id] && answers[q.id].trim().length > 0)) {
        missing.push(q.label);
      }
    }
    if (missing.length > 0) {
      return NextResponse.json(
        { error: `필수 항목 누락: ${missing.join(", ")}` },
        { status: 400 },
      );
    }

    await upsertResponse(name, answers);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("/api/responses POST error", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "unknown" },
      { status: 500 },
    );
  }
}
