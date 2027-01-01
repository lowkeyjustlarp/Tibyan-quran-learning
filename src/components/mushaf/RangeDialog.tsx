"use client";
import { useState } from "react";
import { PassagePicker, type Range } from "@/components/quran/PassagePicker";
import { Button, Dialog, Segmented } from "@/components/ui";
import { globalAyah } from "@/lib/quran/mushaf";
import type { AudioRange } from "@/lib/quran/useAyahAudio";
import { useMessages } from "@/lib/useMessages";
import { toolMsgs } from "@/messages/tools";

/** Choose ayahs to hear again and again while memorising. */
export function RangeDialog({ start, onStart, onClose }: { start: { surah: number; ayah: number }; onStart: (r: AudioRange) => void; onClose: () => void }) {
  const t = useMessages(toolMsgs);
  const [value, setValue] = useState<Range>({ surah: start.surah, from: start.ayah, to: start.ayah });
  const [times, setTimes] = useState(5);
  return (
    <Dialog
      open
      onClose={onClose}
      title={t("range")}
      footer={<Button onClick={() => onStart({ from: globalAyah(value.surah, value.from) - 1, to: globalAyah(value.surah, value.to) - 1, times })}>{t("rangeStart")}</Button>}
    >
      <p className="mb-4 text-sm text-ink-soft">{t("rangeDesc")}</p>
      <PassagePicker value={value} onChange={setValue} idPrefix="range" />
      <div className="mt-4">
        <Segmented label={t("rangeTimes")} value={times} onChange={setTimes} options={[3, 5, 10, 20, 0].map((n) => ({ value: n, label: n ? `×${n}` : t("rangeEndless") }))} />
      </div>
    </Dialog>
  );
}
