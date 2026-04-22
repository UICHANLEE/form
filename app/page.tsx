"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { NameList } from "@/components/NameList";
import { QuestionField } from "@/components/QuestionField";
import type { Answers, Participant, Question } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

type FormData = {
  title: string;
  questions: Question[];
  participants: Participant[];
  myAnswers: Answers;
};

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error("요청 실패");
  return res.json();
};

export default function Home() {
  const [selected, setSelected] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const url = selected
    ? `/api/form?name=${encodeURIComponent(selected)}`
    : "/api/form";
  const { data, isLoading, mutate } = useSWR<FormData>(url, fetcher, {
    refreshInterval: 30_000,
    dedupingInterval: 10_000,
    revalidateOnFocus: false,
  });

  useEffect(() => {
    if (data?.myAnswers && selected) {
      setAnswers(data.myAnswers);
    }
  }, [data?.myAnswers, selected]);

  useEffect(() => {
    if (selected) {
      try {
        localStorage.setItem("form:selectedName", selected);
      } catch {}
    }
  }, [selected]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("form:selectedName");
      if (saved) setSelected(saved);
    } catch {}
  }, []);

  const respondedNames = useMemo(() => {
    // 응답자 표시는 내 응답이 있으면 본인만 체크(참여자용에서는 서버가 전체를 주지 않음)
    const s = new Set<string>();
    if (selected && Object.keys(answers).length > 0) s.add(selected);
    return s;
  }, [selected, answers]);

  const handleSubmit = useCallback(async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/responses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: selected, answers }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error ?? "저장 실패");
      }
      setSavedAt(new Date());
      await mutate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "저장 실패");
    } finally {
      setSaving(false);
    }
  }, [answers, mutate, selected]);

  return (
    <main className="mx-auto flex h-screen max-w-6xl gap-4 p-4">
      <aside className="w-64 shrink-0 rounded-xl border bg-card shadow-sm">
        <NameList
          participants={data?.participants ?? []}
          selected={selected}
          respondedNames={respondedNames}
          onSelect={(name) => {
            setSelected(name);
            setAnswers({});
            setSavedAt(null);
            setError(null);
          }}
        />
      </aside>

      <section className="flex-1 overflow-y-auto rounded-xl border bg-card p-6 shadow-sm">
        <header className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight">
            {data?.title ?? "실시간 응답 폼"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            왼쪽 명단에서 본인 이름을 선택한 뒤 응답해 주세요.
          </p>
        </header>

        {isLoading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> 불러오는 중...
          </div>
        )}

        {!isLoading && !selected && (
          <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
            왼쪽에서 본인 이름을 선택하면 폼이 나타납니다.
          </div>
        )}

        {!isLoading && selected && (
          <div className="space-y-6">
            <div className="rounded-lg bg-muted px-4 py-3 text-sm">
              <span className="text-muted-foreground">응답자: </span>
              <span className="font-semibold">{selected}</span>
            </div>

            {(data?.questions ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">
                아직 등록된 질문이 없습니다. 관리자에게 문의해 주세요.
              </p>
            )}

            {(data?.questions ?? []).map((q) => (
              <div key={q.id} className="space-y-2">
                <label className="block text-sm font-medium">
                  {q.label}
                  {q.required && (
                    <span className="ml-1 text-red-500">*</span>
                  )}
                </label>
                <QuestionField
                  question={q}
                  value={answers[q.id] ?? ""}
                  onChange={(v) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: v }))
                  }
                  disabled={saving}
                />
              </div>
            ))}

            {(data?.questions ?? []).length > 0 && (
              <div className="flex items-center gap-3 pt-4">
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={saving}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground shadow-sm transition hover:opacity-90 disabled:opacity-60",
                  )}
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {savedAt ? "저장 갱신" : "응답 저장"}
                </button>
                {savedAt && (
                  <span className="text-xs text-muted-foreground">
                    저장됨 · {savedAt.toLocaleTimeString()}
                  </span>
                )}
                {error && (
                  <span className="text-xs text-red-500">{error}</span>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
