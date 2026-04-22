import { NextResponse } from "next/server";
import {
  getFormTitle,
  getParticipants,
  getQuestions,
  getResponses,
} from "@/lib/sheets";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const name = url.searchParams.get("name");
    const [title, questions, participants] = await Promise.all([
      getFormTitle(),
      getQuestions(),
      getParticipants(),
    ]);

    let myAnswers: Record<string, string> = {};
    if (name) {
      const all = await getResponses();
      const mine = all.find((r) => r.name === name);
      if (mine) myAnswers = mine.answers;
    }

    return NextResponse.json({
      title,
      questions,
      participants,
      myAnswers,
    });
  } catch (err) {
    console.error("/api/form GET error", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "unknown" },
      { status: 500 },
    );
  }
}
