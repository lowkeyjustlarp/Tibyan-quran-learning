import { toWords } from "@/lib/quran/words";

/** Draws an ayah as a picture to share. The Arabic is drawn exactly as stored; it is never shortened. */

export const CARD_SHAPES = { post: [1080, 1350], square: [1080, 1080], story: [1080, 1920] } as const;
export type CardShape = keyof typeof CARD_SHAPES;

export const CARD_STYLES = {
  emerald: { from: "#1c5541", to: "#050f0b", ink: "#f8f1de", glow: "#c9a961" },
  midnight: { from: "#2a3a7a", to: "#070a1a", ink: "#f2efe4", glow: "#d2b26c" },
  dusk: { from: "#8a3d4d", to: "#1a0a12", ink: "#fdf0ea", glow: "#eab295" },
  parchment: { from: "#fdf8ea", to: "#ecdfbd", ink: "#1b1710", glow: "#9a7430" },
} as const;
export type CardStyle = keyof typeof CARD_STYLES;

export interface CardText {
  arabic: string;
  translation: string | null;
  /** Direction of the translation. */
  rtl: boolean;
  reference: string;
  source: string;
}
export interface CardFonts {
  quran: string;
  text: string;
  display: string;
}

/** Greedy line wrapping. Languages written without spaces break between characters. */
export function wrap(pieces: string[], width: (s: string) => number, max: number, glue = " "): string[] {
  const lines: string[] = [];
  let line = "";
  for (const p of pieces) {
    const next = line ? line + glue + p : p;
    if (line && width(next) > max) {
      lines.push(line);
      line = p;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

const NO_SPACES = /[\u3040-\u30FF\u3400-\u9FFF]/;

/** Draws the card. Returns false when the text cannot fit at a readable size. */
export function drawCard(canvas: HTMLCanvasElement, shape: CardShape, style: CardStyle, text: CardText, fonts: CardFonts): boolean {
  const [W, H] = CARD_SHAPES[shape];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  const c = CARD_STYLES[style];
  const cx = W / 2;

  const bg = ctx.createRadialGradient(cx, H * 0.3, 0, cx, H * 0.45, H * 0.75);
  bg.addColorStop(0, c.from);
  bg.addColorStop(1, c.to);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Large eight-pointed stars, faint behind the text.
  ctx.strokeStyle = c.glow;
  ctx.lineWidth = 2;
  for (const [r, alpha] of [[430, 0.16], [350, 0.11], [270, 0.08]] as const) {
    ctx.globalAlpha = alpha;
    for (const turn of [0, Math.PI / 4]) {
      ctx.save();
      ctx.translate(cx, H / 2);
      ctx.rotate(turn);
      ctx.strokeRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 0.75;
  ctx.strokeRect(40, 40, W - 80, H - 80);
  ctx.globalAlpha = 0.35;
  ctx.strokeRect(54, 54, W - 108, H - 108);
  ctx.globalAlpha = 1;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  const top = shape === "story" ? 230 : 110;
  const bottom = H - (shape === "story" ? 330 : 210);
  const room = bottom - top;
  const inner = W - 200;
  // Canvas shapes text word by word, which would tear a pause mark from the space that carries it and draw it in the
  // wrong place. A no-break space looks the same and keeps the two together.
  const words = toWords(text.arabic).map((w) => w.replaceAll(" ", "\u00a0"));
  const tr = text.translation;
  const spaced = !tr || !NO_SPACES.test(tr);
  const trPieces = tr ? (spaced ? tr.split(/\s+/) : [...tr]) : [];

  for (let size = 92; size >= 30; size -= 2) {
    const small = Math.max(23, Math.round(size * 0.46));
    ctx.direction = "rtl";
    ctx.font = `${size}px ${fonts.quran}`;
    const arabic = wrap(words, (s) => ctx.measureText(s).width, inner);
    ctx.font = `${small}px ${fonts.text}`;
    ctx.direction = text.rtl ? "rtl" : "ltr";
    const meaning = wrap(trPieces, (s) => ctx.measureText(s).width, inner, spaced ? " " : "");
    const arabicLine = size * 2.05;
    const smallLine = small * 1.55;
    const gap = meaning.length ? 50 : 0;
    const height = arabic.length * arabicLine + gap + meaning.length * smallLine;
    if (height > room) continue;

    let y = top + (room - height) / 2;
    ctx.fillStyle = c.ink;
    ctx.direction = "rtl";
    ctx.font = `${size}px ${fonts.quran}`;
    for (const l of arabic) {
      ctx.fillText(l, cx, y + arabicLine * 0.62);
      y += arabicLine;
    }
    y += gap;
    ctx.globalAlpha = 0.82;
    ctx.direction = text.rtl ? "rtl" : "ltr";
    ctx.font = `${small}px ${fonts.text}`;
    for (const l of meaning) {
      ctx.fillText(l, cx, y + smallLine * 0.7);
      y += smallLine;
    }
    ctx.globalAlpha = 1;
    ctx.direction = "ltr";

    ctx.fillStyle = c.glow;
    ctx.font = `600 32px ${fonts.text}`;
    ctx.fillText(text.reference, cx, bottom + 62);
    ctx.fillStyle = c.ink;
    ctx.globalAlpha = 0.55;
    ctx.font = `20px ${fonts.text}`;
    ctx.fillText(text.source, cx, bottom + 98, inner);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = c.glow;
    ctx.font = `26px ${fonts.display}`;
    ctx.fillText("T I B Y A N", cx, bottom + 140);
    ctx.globalAlpha = 1;
    return true;
  }
  return false;
}
