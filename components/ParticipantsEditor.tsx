"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Loader2, X } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  initial: string[];
  onSave: (names: string[]) => Promise<void>;
};

export function ParticipantsEditor({ open, onClose, initial, onSave }: Props) {
  const [text, setText] = useState(initial.join("\n"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setText(initial.join("\n"));
      setError(null);
    }
  }, [open, initial]);

  if (!open) return null;

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const names = text
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      if (new Set(names).size !== names.length) {
        setError("중복된 이름이 있습니다.");
        return;
      }
      await onSave(names);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "저장 실패");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border bg-card shadow-xl">
        <div className="flex items-center justify-between border-b p-4">
          <h3 className="text-base font-semibold">명단 편집</h3>
          <button
            onClick={onClose}
            className="rounded-md p-1 hover:bg-accent"
            aria-label="닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          <p className="text-xs text-muted-foreground">
            한 줄에 한 명씩 입력하세요.
          </p>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="h-64 w-full rounded-md border bg-background p-3 text-sm"
            placeholder={"홍길동\n이몽룡\n성춘향"}
          />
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
