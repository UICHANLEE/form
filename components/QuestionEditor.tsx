"use client";

import { useEffect, useState } from "react";
import type { Question, QuestionType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Loader2, Plus, Trash2, X } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  initial: Question[];
  onSave: (questions: Question[]) => Promise<void>;
};

function newQuestion(): Question {
  return {
    id: `q_${Math.random().toString(36).slice(2, 8)}`,
    label: "",
    type: "select",
    options: [],
    required: false,
  };
}

export function QuestionEditor({ open, onClose, initial, onSave }: Props) {
  const [items, setItems] = useState<Question[]>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setItems(initial);
      setError(null);
    }
  }, [open, initial]);

  if (!open) return null;

  const update = (idx: number, patch: Partial<Question>) => {
    setItems((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)),
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const clean = items
        .map((q) => ({
          ...q,
          id: q.id.trim(),
          label: q.label.trim(),
          options: q.options
            .map((o) => o.trim())
            .filter((o) => o.length > 0),
        }))
        .filter((q) => q.id && q.label);
      const ids = clean.map((q) => q.id);
      if (new Set(ids).size !== ids.length) {
        setError("질문 id가 중복되었습니다.");
        return;
      }
      await onSave(clean);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "저장 실패");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border bg-card shadow-xl">
        <div className="flex items-center justify-between border-b p-4">
          <h3 className="text-base font-semibold">질문 편집</h3>
          <button
            onClick={onClose}
            className="rounded-md p-1 hover:bg-accent"
            aria-label="닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {items.map((q, idx) => (
            <div key={idx} className="rounded-lg border p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="grid flex-1 grid-cols-2 gap-3">
                  <label className="text-xs">
                    <span className="mb-1 block text-muted-foreground">
                      질문 ID (셀 컬럼 헤더로 사용)
                    </span>
                    <input
                      value={q.id}
                      onChange={(e) => update(idx, { id: e.target.value })}
                      className="w-full rounded-md border bg-background px-2 py-1.5 text-sm"
                    />
                  </label>
                  <label className="text-xs">
                    <span className="mb-1 block text-muted-foreground">
                      질문 유형
                    </span>
                    <select
                      value={q.type}
                      onChange={(e) =>
                        update(idx, {
                          type: e.target.value as QuestionType,
                        })
                      }
                      className="w-full rounded-md border bg-background px-2 py-1.5 text-sm"
                    >
                      <option value="select">단일 선택</option>
                      <option value="multi">다중 선택</option>
                      <option value="text">짧은 텍스트</option>
                    </select>
                  </label>
                  <label className="col-span-2 text-xs">
                    <span className="mb-1 block text-muted-foreground">
                      질문 라벨
                    </span>
                    <input
                      value={q.label}
                      onChange={(e) => update(idx, { label: e.target.value })}
                      className="w-full rounded-md border bg-background px-2 py-1.5 text-sm"
                      placeholder="예: 옷 사이즈"
                    />
                  </label>
                  {q.type !== "text" && (
                    <label className="col-span-2 text-xs">
                      <span className="mb-1 block text-muted-foreground">
                        선택지 (줄바꿈으로 구분)
                      </span>
                      <textarea
                        value={q.options.join("\n")}
                        onChange={(e) =>
                          update(idx, {
                            options: e.target.value.split(/\r?\n/),
                          })
                        }
                        className="h-24 w-full rounded-md border bg-background px-2 py-1.5 text-sm"
                        placeholder={"S\nM\nL\nXL"}
                      />
                    </label>
                  )}
                  <label className="col-span-2 flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={q.required}
                      onChange={(e) =>
                        update(idx, { required: e.target.checked })
                      }
                    />
                    필수 입력
                  </label>
                </div>
                <button
                  onClick={() =>
                    setItems((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="shrink-0 rounded-md p-2 text-red-500 hover:bg-red-500/10"
                  aria-label="삭제"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}

          <button
            onClick={() => setItems((prev) => [...prev, newQuestion()])}
            className="inline-flex items-center gap-2 rounded-md border border-dashed px-4 py-2 text-sm hover:bg-accent"
          >
            <Plus className="h-4 w-4" /> 질문 추가
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 border-t p-4">
          <span className="text-xs text-red-500">{error}</span>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="rounded-md border px-4 py-2 text-sm hover:bg-accent"
            >
              취소
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className={cn(
                "inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60",
              )}
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              저장
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
