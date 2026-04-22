"use client";

import type { Participant, Question, ResponseRow } from "@/lib/types";
import { MULTI_SEPARATOR } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  questions: Question[];
  participants: Participant[];
  responses: ResponseRow[];
};

function displayValue(q: Question, raw: string | undefined): string {
  if (!raw) return "";
  if (q.type === "multi") {
    return raw.split(MULTI_SEPARATOR).filter(Boolean).join(", ");
  }
  return raw;
}

export function ResponseTable({ questions, participants, responses }: Props) {
  const byName = new Map(responses.map((r) => [r.name, r]));

  return (
    <div className="overflow-auto rounded-xl border bg-card shadow-sm">
      <table className="min-w-full border-collapse text-sm">
        <thead className="bg-muted">
          <tr>
            <th className="sticky left-0 z-10 border-b border-r bg-muted px-3 py-2 text-left font-semibold">
              이름
            </th>
            {questions.map((q) => (
              <th
                key={q.id}
                className="min-w-[140px] border-b px-3 py-2 text-left font-semibold"
              >
                {q.label}
              </th>
            ))}
            <th className="min-w-[160px] border-b px-3 py-2 text-left font-semibold">
              최종 저장
            </th>
          </tr>
        </thead>
        <tbody>
          {participants.length === 0 && (
            <tr>
              <td
                colSpan={questions.length + 2}
                className="px-3 py-10 text-center text-muted-foreground"
              >
                명단이 비어 있습니다. 상단에서 명단을 추가하세요.
              </td>
            </tr>
          )}
          {participants.map((p) => {
            const row = byName.get(p.name);
            const responded = !!row && Object.keys(row.answers).length > 0;
            return (
              <tr
                key={p.name}
                className={cn("border-b last:border-b-0", !responded && "bg-background")}
              >
                <td className="sticky left-0 z-10 border-r bg-card px-3 py-2 font-medium">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "inline-block h-2 w-2 rounded-full",
                        responded ? "bg-emerald-500" : "bg-muted-foreground/30",
                      )}
                    />
                    {p.name}
                  </div>
                </td>
                {questions.map((q) => (
                  <td key={q.id} className="border-l px-3 py-2 align-top">
                    {displayValue(q, row?.answers[q.id])}
                  </td>
                ))}
                <td className="border-l px-3 py-2 text-xs text-muted-foreground">
                  {row?.updatedAt
                    ? new Date(row.updatedAt).toLocaleString()
                    : "-"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
