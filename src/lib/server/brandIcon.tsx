import { ImageResponse } from "next/og";

/** Renders the TIBYAN star mark as a square PNG (used for app and home-screen icons). */
export function brandIcon(size: number, maskable = false) {
  const pad = maskable ? size * 0.2 : size * 0.12;
  const s = size - pad * 2;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "radial-gradient(circle at 50% 40%, #143d2f, #050f0b 75%)", borderRadius: maskable ? 0 : size * 0.22 }}>
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none">
          <path d="M32 7l7.6 18.4L58 32l-18.4 7.6L32 57l-7.6-17.4L6 32l18.4-6.6z" stroke="#c9a961" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M14.3 14.3L32 21.6l17.7-7.3-7.3 17.7 7.3 17.7L32 42.4l-17.7 7.3 7.3-17.7z" stroke="#c9a961" strokeOpacity="0.55" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="32" cy="32" r="4.5" fill="#c9a961" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
