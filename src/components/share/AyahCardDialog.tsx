"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Switch } from "@/components/controls";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button, Dialog, Notice, Segmented, cx } from "@/components/ui";
import { CARD_SHAPES, CARD_STYLES, drawCard, type CardShape, type CardStyle } from "@/lib/ayahCard";
import { translationInfo } from "@/lib/quran/sources";
import type { Ayah, SurahMeta, TranslationId } from "@/lib/quran/types";
import { useMessages } from "@/lib/useMessages";
import { toolMsgs } from "@/messages/tools";

const STYLES = Object.keys(CARD_STYLES) as CardStyle[];
const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("image"))), "image/png"));

/** Turns an ayah into a picture to save or share. Everything is drawn on this device. */
export function AyahCardDialog({ surah, ayah, translation, onClose }: { surah: SurahMeta; ayah: Ayah; translation: TranslationId; onClose: () => void }) {
  const m = useMessages(toolMsgs);
  const toast = useToast();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [shape, setShape] = useState<CardShape>("post");
  const [style, setStyle] = useState<CardStyle>("emerald");
  const meaning = ayah.tr[translation] ?? "";
  const [withMeaning, setWithMeaning] = useState(Boolean(meaning));
  const [state, setState] = useState<"drawing" | "ready" | "long">("drawing");
  const info = translationInfo(translation);
  const [canShare] = useState(() => {
    try {
      return Boolean(navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] }));
    } catch {
      return false;
    }
  });

  useEffect(() => {
    let alive = true;
    (async () => {
      const css = getComputedStyle(document.documentElement);
      const font = (name: string) => css.getPropertyValue(name).trim() || "serif";
      const rtl = info.language === "ur" || info.language === "fa";
      const fonts = { quran: font("--font-amiri-quran"), text: `${rtl ? `${font("--font-naskh")}, ` : ""}${font("--font-ui")}, ${font("--font-bengali")}, system-ui, sans-serif`, display: font("--font-serif") };
      // Letters and spaces sit in different font files; both are needed before measuring.
      await Promise.all([
        document.fonts.load(`40px ${fonts.quran}`, "بسم ١"),
        document.fonts.load(`40px ${fonts.text}`, `${meaning.slice(0, 200)} Aa`),
        document.fonts.load(`600 40px ${fonts.text}`, "Quran 1"),
        document.fonts.load(`40px ${fonts.display}`, "TIBYAN"),
      ]).catch(() => {});
      if (!alive || !canvas.current) return;
      const fits = drawCard(
        canvas.current,
        shape,
        style,
        { arabic: ayah.ar, translation: withMeaning ? meaning : null, rtl, reference: `${surah.transliteration} · ${surah.number}:${ayah.n}`, source: withMeaning ? `Tanzil · ${info.translator}` : "Tanzil" },
        fonts,
      );
      setState(fits ? "ready" : "long");
    })();
    return () => {
      alive = false;
    };
  }, [shape, style, withMeaning, meaning, ayah, surah, info]);

  const file = async () => new File([await toBlob(canvas.current!)], `tibyan-${surah.number}-${ayah.n}.png`, { type: "image/png" });
  const download = async () => {
    try {
      const f = await file();
      const url = URL.createObjectURL(f);
      const a = document.createElement("a");
      a.href = url;
      a.download = f.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      toast(m("cardFailed"), "error");
    }
  };
  const share = async () => {
    try {
      await navigator.share({ files: [await file()] });
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast(m("cardFailed"), "error");
    }
  };
  const [w, h] = CARD_SHAPES[shape];

  return createPortal(
    <Dialog
      open
      onClose={onClose}
      title={m("card")}
      footer={
        <>
          {canShare && (
            <Button variant="secondary" onClick={share} disabled={state !== "ready"}>
              <Icon.Share className="h-4 w-4" /> {m("cardShare")}
            </Button>
          )}
          <Button onClick={download} disabled={state !== "ready"}>
            <Icon.Download className="h-4 w-4" /> {m("cardSave")}
          </Button>
        </>
      }
    >
      <div className="flex h-[38vh] items-center justify-center">
        {state === "long" && <Notice tone="warn">{withMeaning ? m("cardLong") : m("cardTooLong")}</Notice>}
        <canvas ref={canvas} role="img" aria-label={`${surah.transliteration} ${surah.number}:${ayah.n}`} className={cx("max-h-full max-w-full rounded-lg shadow-2xl", state === "long" && "hidden")} style={{ aspectRatio: `${w} / ${h}` }} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented<CardShape> size="sm" label={m("cardShape")} value={shape} onChange={setShape} options={[{ value: "post", label: m("cardPost") }, { value: "square", label: m("cardSquare") }, { value: "story", label: m("cardStory") }]} />
        <div role="radiogroup" aria-label={m("cardColour")} className="flex gap-2">
          {STYLES.map((s, i) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={style === s}
              aria-label={`${m("cardColour")} ${i + 1}`}
              onClick={() => setStyle(s)}
              className={cx("h-8 w-8 rounded-full border transition", style === s ? "border-accent ring-2 ring-accent/50" : "border-line-strong")}
              style={{ background: `radial-gradient(circle at 50% 30%, ${CARD_STYLES[s].from}, ${CARD_STYLES[s].to})` }}
            />
          ))}
        </div>
      </div>
      {meaning && <Switch className="mt-4" checked={withMeaning} onChange={setWithMeaning} label={<span className="text-sm">{m("cardMeaning")}</span>} />}
    </Dialog>,
    document.body,
  );
}
