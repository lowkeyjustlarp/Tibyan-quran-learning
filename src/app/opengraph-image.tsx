import { ImageResponse } from "next/og";

export const alt = "TIBYAN — Understand the Quran. Remember it for life.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Preview card shown when a TIBYAN link is shared in chats and social apps. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "radial-gradient(circle at 50% 35%, #143d2f, #050f0b 75%)", color: "#f3ead6" }}>
        <svg width={200} height={200} viewBox="0 0 64 64" fill="none">
          <path d="M32 7l7.6 18.4L58 32l-18.4 7.6L32 57l-7.6-17.4L6 32l18.4-6.6z" stroke="#c9a961" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M14.3 14.3L32 21.6l17.7-7.3-7.3 17.7 7.3 17.7L32 42.4l-17.7 7.3 7.3-17.7z" stroke="#c9a961" strokeOpacity="0.55" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="32" cy="32" r="4.5" fill="#c9a961" />
        </svg>
        <div style={{ marginTop: 36, fontSize: 92, letterSpacing: 24, paddingLeft: 24 }}>TIBYAN</div>
        <div style={{ marginTop: 16, fontSize: 36, color: "#c9a961" }}>Understand the Quran. Remember it for life.</div>
      </div>
    ),
    size,
  );
}
