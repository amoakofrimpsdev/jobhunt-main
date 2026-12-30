import { ImageResponse } from "next/og";

export const alt = "Jobhunt. A million open jobs. Ten worth your time.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const COLORS = ["#ff4d8b", "#1a3a3a", "#b8a4ed", "#ffb084", "#e8b94a", "#a4d4c5"];

export default function Image() {
  const dots = Array.from({ length: 900 }, (_, i) => {
    const x = (i * 0.7548776662) % 1, y = (i * 0.5698402910) % 1;
    const c = Math.floor((Math.sin(x * 7) + Math.sin(y * 4 + x * 3) + 2) * 1.49);
    return { left: x * 1200, top: 400 + 245 * y ** 0.6 - 26 * Math.sin(x * 7), background: COLORS[c % 6] };
  });
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#fffaf0", position: "relative", color: "#0a0a0a" }}>
      {dots.map((d, i) => <div key={i} style={{ position: "absolute", width: 15, height: 15, borderRadius: 15, ...d }} />)}
      <div style={{ display: "flex", flexDirection: "column", padding: "64px 72px", fontSize: 104, letterSpacing: -5, lineHeight: 1 }}><div style={{ fontSize: 38, letterSpacing: -1, marginBottom: 30 }}>jobhunt</div><div>A million open jobs.</div><div>Ten worth your time.</div></div>
    </div>,
    size,
  );
}
