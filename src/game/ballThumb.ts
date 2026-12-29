/* Thumbnail bola asli (canvas → dataURL) untuk rak bola masuk di HUD */
import { BALL_COLORS } from "./renderer25d.js";

const cache = new Map<number, string>();
const shade = (hex: string, f: number): string => {
  const m = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 + f))));
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgb(${m(r)},${m(g)},${m(b)})`;
};

export function ballThumb(id: number): string {
  const hit = cache.get(id);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 36;
  const s = cv.getContext("2d")!;
  const cx = 18, cy = 18, r = 15.5;
  const isStripe = id >= 9 && id <= 15;
  const col = BALL_COLORS[id] ?? "#888888";
  const bg = s.createRadialGradient(cx - 5, cy - 6, 2, cx, cy, r + 2);
  if (id === 0) {
    bg.addColorStop(0, "#ffffff");
    bg.addColorStop(0.68, "#e8e4d4");
    bg.addColorStop(1, "#6f6b60");
  } else if (id === 8) {
    bg.addColorStop(0, "#5b616e");
    bg.addColorStop(0.55, "#22252b");
    bg.addColorStop(1, "#03050a");
  } else if (isStripe) {
    bg.addColorStop(0, "#ffffff");
    bg.addColorStop(0.65, "#e8e4d4");
    bg.addColorStop(1, "#5f5c53");
  } else {
    bg.addColorStop(0, shade(col, 0.55));
    bg.addColorStop(0.35, col);
    bg.addColorStop(1, shade(col, -0.5));
  }
  s.fillStyle = bg;
  s.beginPath();
  s.arc(cx, cy, r, 0, Math.PI * 2);
  s.fill();
  if (isStripe) {
    s.save();
    s.beginPath();
    s.arc(cx, cy, r, 0, Math.PI * 2);
    s.clip();
    s.fillStyle = col;
    s.fillRect(0, cy - 7, 36, 14);
    s.restore();
    const bgr = s.createRadialGradient(cx - 5, cy - 6, 2, cx, cy, r + 2);
    bgr.addColorStop(0, "rgba(255,255,255,.5)");
    bgr.addColorStop(0.5, "rgba(255,255,255,0)");
    bgr.addColorStop(1, "rgba(0,0,0,.35)");
    s.fillStyle = bgr;
    s.beginPath();
    s.arc(cx, cy, r, 0, Math.PI * 2);
    s.fill();
  }
  s.strokeStyle = "rgba(0,0,0,.35)";
  s.lineWidth = 1.2;
  s.beginPath();
  s.arc(cx, cy, r, 0, Math.PI * 2);
  s.stroke();
  if (id !== 0) {
    s.fillStyle = "#f5f2e8";
    s.beginPath();
    s.arc(cx, cy, 6.6, 0, Math.PI * 2);
    s.fill();
    s.strokeStyle = "rgba(0,0,0,.3)";
    s.lineWidth = 0.8;
    s.stroke();
    s.fillStyle = "#111";
    s.font = "800 8.5px system-ui";
    s.textAlign = "center";
    s.textBaseline = "middle";
    s.fillText(String(id), cx, cy + 0.5);
  }
  s.fillStyle = "rgba(255,255,255,.55)";
  s.beginPath();
  s.ellipse(cx - 5, cy - 6.5, 5.5, 3.1, -0.5, 0, Math.PI * 2);
  s.fill();
  const url = cv.toDataURL();
  cache.set(id, url);
  return url;
}
