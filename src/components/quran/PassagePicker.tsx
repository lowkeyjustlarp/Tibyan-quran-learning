"use client";
import { useSurahList } from "@/lib/quran/hooks";
import { Field, Input, Select } from "@/components/ui";
import { useMessages } from "@/lib/useMessages";
import { quranMsgs } from "@/messages/quran";

export interface Range {
  surah: number;
  from: number;
  to: number;
}

/** Choose a surah and an ayah range. Ranges are clamped to the real ayah count. */
export function PassagePicker({ value, onChange, maxSpan = 40, idPrefix = "pp" }: { value: Range; onChange: (r: Range) => void; maxSpan?: number; idPrefix?: string }) {
  const { data: surahs } = useSurahList();
  const m = useMessages(quranMsgs);
  const count = surahs?.find((s) => s.number === value.surah)?.ayahCount ?? 286;
  const set = (patch: Partial<Range>) => {
    const next = { ...value, ...patch };
    const c = surahs?.find((s) => s.number === next.surah)?.ayahCount ?? count;
    if (patch.surah !== undefined && patch.surah !== value.surah) {
      next.from = 1;
      next.to = Math.min(c, 5);
    }
    next.from = Math.min(Math.max(1, next.from || 1), c);
    next.to = Math.min(Math.max(next.from, next.to || next.from), c, next.from + maxSpan - 1);
    onChange(next);
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_108px_108px] gap-3">
      <Field label={m("surah")} htmlFor={`${idPrefix}-surah`}>
        <Select id={`${idPrefix}-surah`} value={value.surah} onChange={(e) => set({ surah: Number(e.target.value) })} disabled={!surahs}>
          {(surahs ?? [{ number: value.surah, transliteration: m("loading"), nameArabic: "" }]).map((s) => (
            <option key={s.number} value={s.number}>
              {s.number}. {s.transliteration}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={m("from")} htmlFor={`${idPrefix}-from`}>
        <Input id={`${idPrefix}-from`} type="number" inputMode="numeric" min={1} max={count} value={value.from} onChange={(e) => set({ from: Number(e.target.value) })} />
      </Field>
      <Field label={m("to")} htmlFor={`${idPrefix}-to`}>
        <Input id={`${idPrefix}-to`} type="number" inputMode="numeric" min={value.from} max={count} value={value.to} onChange={(e) => set({ to: Number(e.target.value) })} />
      </Field>
    </div>
  );
}
