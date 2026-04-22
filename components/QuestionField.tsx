"use client";

import type { Question } from "@/lib/types";
import { MULTI_SEPARATOR } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  question: Question;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

export function QuestionField({ question, value, onChange, disabled }: Props) {
  if (question.type === "select") {
    return (
      <div className="flex flex-wrap gap-2">
        {question.options.map((opt) => {
          const active = value === opt;
          return (
            <button
              key={opt}
              type="button"
              disabled={disabled}
              onClick={() => onChange(active ? "" : opt)}
              className={cn(
                "rounded-full border px-4 py-2 text-sm transition",
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "bg-card hover:bg-accent",
                disabled && "cursor-not-allowed opacity-60",
              )}
            >
              {opt}
            </button>
          );
        })}
        {question.options.length === 0 && (
          <p className="text-sm text-muted-foreground">선택지가 없습니다.</p>
        )}
      </div>
    );
  }

  if (question.type === "multi") {
    const current = value
      ? value.split(MULTI_SEPARATOR).filter(Boolean)
      : [];
    const toggle = (opt: string) => {
      const next = current.includes(opt)
        ? current.filter((x) => x !== opt)
        : [...current, opt];
      onChange(next.join(MULTI_SEPARATOR));
    };
    return (
      <div className="flex flex-wrap gap-2">
        {question.options.map((opt) => {
          const active = current.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              disabled={disabled}
              onClick={() => toggle(opt)}
              className={cn(
                "rounded-full border px-4 py-2 text-sm transition",
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "bg-card hover:bg-accent",
                disabled && "cursor-not-allowed opacity-60",
              )}
            >
              {opt}
            </button>
          );
        })}
        {question.options.length === 0 && (
          <p className="text-sm text-muted-foreground">선택지가 없습니다.</p>
        )}
      </div>
    );
  }

  return (
    <input
      type="text"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm shadow-sm outline-none ring-ring transition focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60"
      placeholder="답변을 입력하세요"
    />
  );
}
