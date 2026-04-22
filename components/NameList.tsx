"use client";

import { cn } from "@/lib/utils";
import type { Participant } from "@/lib/types";
import { Check } from "lucide-react";

type Props = {
  participants: Participant[];
  selected: string | null;
  respondedNames: Set<string>;
  onSelect: (name: string) => void;
};

export function NameList({
  participants,
  selected,
  respondedNames,
  onSelect,
}: Props) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b p-4">
        <h2 className="text-sm font-semibold">명단</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {respondedNames.size} / {participants.length} 응답 완료
        </p>
      </div>
      <ul className="flex-1 overflow-y-auto p-2">
        {participants.length === 0 && (
          <li className="p-3 text-sm text-muted-foreground">
            아직 등록된 명단이 없습니다.
          </li>
        )}
        {participants.map((p) => {
          const active = selected === p.name;
          const responded = respondedNames.has(p.name);
          return (
            <li key={p.name}>
              <button
                type="button"
                onClick={() => onSelect(p.name)}
                className={cn(
                  "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-accent",
                )}
              >
                <span>{p.name}</span>
                {responded && (
                  <Check
                    className={cn(
                      "h-4 w-4",
                      active ? "text-primary-foreground" : "text-primary",
                    )}
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
