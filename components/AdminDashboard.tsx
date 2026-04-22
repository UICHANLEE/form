"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { ResponseTable } from "./ResponseTable";
import { QuestionEditor } from "./QuestionEditor";
import { ParticipantsEditor } from "./ParticipantsEditor";
import type { Participant, Question, ResponseRow } from "@/lib/types";
import { MULTI_SEPARATOR } from "@/lib/types";
import { Download, ListChecks, RefreshCw, Users } from "lucide-react";

type AdminData = {
  questions: Question[];
  participants: Participant[];
  responses: ResponseRow[];
};

function buildFetcher(slug: string) {
  return async (url: string): Promise<AdminData> => {
    const res = await fetch(url, { headers: { "x-admin-slug": slug } });
    if (!res.ok) throw new Error("요청 실패");
    return res.json();
  };
}

function toCsv({ questions, participants, responses }: AdminData): string {
  const header = ["name", ...questions.map((q) => q.label), "updatedAt"];
  const byName = new Map(responses.map((r) => [r.name, r]));
  const rows = participants.map((p) => {
    const r = byName.get(p.name);
    const cells = [
      p.name,
      ...questions.map((q) => {
        const raw = r?.answers[q.id] ?? "";
        return q.type === "multi"
          ? raw.split(MULTI_SEPARATOR).filter(Boolean).join(", ")
          : raw;
      }),
      r?.updatedAt ?? "",
    ];
    return cells.map(escapeCsv).join(",");
  });
  return [header.map(escapeCsv).join(","), ...rows].join("\n");
}

function escapeCsv(v: string): string {
  if (v.includes(",") || v.includes('"') || v.includes("\n")) {
    return `"${v.replace(/"/g, '""')}"`;
  }
  return v;
}

export function AdminDashboard({ slug }: { slug: string }) {
  const fetcher = useMemo(() => buildFetcher(slug), [slug]);
  const { data, isLoading, mutate, isValidating } = useSWR<AdminData>(
    "/api/responses",
    fetcher,
    { refreshInterval: 10_000, revalidateOnFocus: true, dedupingInterval: 5_000 },
  );

  const [editQuestionsOpen, setEditQuestionsOpen] = useState(false);
  const [editParticipantsOpen, setEditParticipantsOpen] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const respondedCount = useMemo(() => {
    if (!data) return 0;
    const resp = new Set(
      data.responses
        .filter((r) => Object.keys(r.answers).length > 0)
        .map((r) => r.name),
    );
    return data.participants.filter((p) => resp.has(p.name)).length;
  }, [data]);

  const totalCount = data?.participants.length ?? 0;

  const handleSaveQuestions = async (questions: Question[]) => {
    const res = await fetch("/api/admin/questions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-slug": slug,
      },
      body: JSON.stringify({ questions }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error ?? "저장 실패");
    }
    setLastUpdated(new Date());
    await mutate();
  };

  const handleSaveParticipants = async (names: string[]) => {
    const res = await fetch("/api/admin/participants", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-slug": slug,
      },
      body: JSON.stringify({ names }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error ?? "저장 실패");
    }
    setLastUpdated(new Date());
    await mutate();
  };

  const handleCsv = () => {
    if (!data) return;
    const csv = toCsv(data);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `responses-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="mx-auto max-w-7xl space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 shadow-sm">
        <div>
          <h1 className="text-lg font-bold">관리자 대시보드</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {respondedCount} / {totalCount} 응답 완료
            {isValidating && " · 동기화 중..."}
            {!isValidating && (
              <> · 마지막 갱신 {lastUpdated.toLocaleTimeString()}</>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setEditParticipantsOpen(true)}
            className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent"
          >
            <Users className="h-4 w-4" /> 명단 편집
          </button>
          <button
            onClick={() => setEditQuestionsOpen(true)}
            className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent"
          >
            <ListChecks className="h-4 w-4" /> 질문 편집
          </button>
          <button
            onClick={() => {
              setLastUpdated(new Date());
              mutate();
            }}
            className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent"
          >
            <RefreshCw className="h-4 w-4" /> 새로고침
          </button>
          <button
            onClick={handleCsv}
            disabled={!data}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            <Download className="h-4 w-4" /> CSV
          </button>
        </div>
      </header>

      {isLoading && (
        <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground shadow-sm">
          불러오는 중...
        </div>
      )}

      {data && (
        <ResponseTable
          questions={data.questions}
          participants={data.participants}
          responses={data.responses}
        />
      )}

      <QuestionEditor
        open={editQuestionsOpen}
        onClose={() => setEditQuestionsOpen(false)}
        initial={data?.questions ?? []}
        onSave={handleSaveQuestions}
      />
      <ParticipantsEditor
        open={editParticipantsOpen}
        onClose={() => setEditParticipantsOpen(false)}
        initial={(data?.participants ?? []).map((p) => p.name)}
        onSave={handleSaveParticipants}
      />
    </main>
  );
}
