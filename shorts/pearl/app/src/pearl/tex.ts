// Painted textures for the Gulf / Japan / desert sets (same recipe as paint.ts: flat base, soft blotches, ink-tinted
// seams painted in, no photo detail).
import { ctex, U, wrap2, blotch, jit } from "./paint";

/** sun-baked mud plaster (Kuwaiti coral-stone + mud houses), ~2 m per tile */
export const mudHD = (key = "mud", base = "#dcc193") => ctex("mudHD" + key, 1024, 1024, (g, r) => {
  const S = 1024;
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 28; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 60, 220), light = r() > 0.45;
    wrap2(S, S, x, y, rad * 1.5, (xx, yy) => blotch(g, xx, yy, rad, 1.5, light ? "255,244,220" : "150,110,70", light ? 0.16 : 0.12));
  }
  for (let i = 0; i < 260; i++) { // pits and straw flecks
    const x = U(r, 0, S), y = U(r, 0, S);
    g.fillStyle = r() < 0.5 ? "rgba(120,90,55,0.25)" : "rgba(255,240,210,0.3)";
    g.fillRect(x, y, U(r, 2, 6), U(r, 1, 3));
  }
  // faint coursing of the coral stone under the plaster
  g.strokeStyle = "rgba(130,100,65,0.16)"; g.lineWidth = 3;
  for (let y = 70; y < S; y += 128) { g.beginPath(); g.moveTo(0, y + U(r, -6, 6)); g.bezierCurveTo(S * 0.3, y + U(r, -10, 10), S * 0.7, y + U(r, -10, 10), S, y); g.stroke(); }
});

/** dhow hull: horizontal teak strakes with dark seams, a pale anti-fouling band is added in geometry */
export const hullHD = (key = "hull", base = "#b0743e") => ctex("hullHD" + key, 1024, 1024, (g, r) => {
  const S = 1024, n = 8, h = S / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = jit(r, base, 0.08, 4, 0.1); g.fillRect(0, i * h, S, h);
    for (let k = 0; k < 6; k++) { g.strokeStyle = "rgba(90,50,20,0.18)"; g.lineWidth = 2; const y = i * h + U(r, 8, h - 8); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(S / 3, y + U(r, -5, 5), (2 * S) / 3, y + U(r, -5, 5), S, y); g.stroke(); }
    g.fillStyle = "rgba(40,22,12,0.75)"; g.fillRect(0, i * h, S, 4);
    g.fillStyle = "rgba(255,230,190,0.18)"; g.fillRect(0, i * h + 4, S, 3);
  }
  for (let i = 0; i < 30; i++) { const x = U(r, 0, S), y = U(r, 0, S); g.fillStyle = "rgba(40,22,12,0.55)"; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } // nail heads
});

/** wet + dry beach / desert sand with ripples */
export const sandHD = (key = "sand", base = "#e6cc96", ripple = true) => ctex("sandHD" + key, 1024, 1024, (g, r) => {
  const S = 1024;
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 22; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 100, 300), light = r() > 0.5;
    wrap2(S, S, x, y, rad * 1.6, (xx, yy) => blotch(g, xx, yy, rad, 1.6, light ? "255,240,205" : "175,135,85", 0.16));
  }
  if (ripple) {
    g.lineWidth = 3;
    for (let y = 0; y < S; y += 26) {
      g.strokeStyle = "rgba(160,120,70,0.22)";
      g.beginPath(); for (let x = 0; x <= S; x += 16) g.lineTo(x, y + 6 * Math.sin((x / S) * Math.PI * 6 + y * 0.05)); g.stroke();
      g.strokeStyle = "rgba(255,246,220,0.25)";
      g.beginPath(); for (let x = 0; x <= S; x += 16) g.lineTo(x, y + 4 + 6 * Math.sin((x / S) * Math.PI * 6 + y * 0.05)); g.stroke();
    }
  }
  for (let i = 0; i < 500; i++) { g.fillStyle = r() < 0.5 ? "rgba(140,105,60,0.35)" : "rgba(255,250,235,0.45)"; g.fillRect(U(r, 0, S), U(r, 0, S), 2, 2); }
});

/** cotton sail cloth: off-white panels with seams */
export const sailHD = () => ctex("sailHD", 512, 512, (g, r) => {
  g.fillStyle = "#f2e8d2"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 10; i++) blotch(g, U(r, 0, 512), U(r, 0, 512), U(r, 60, 160), 1.3, "190,160,110", 0.12);
  g.strokeStyle = "rgba(150,120,80,0.45)"; g.lineWidth = 3;
  for (let x = 0; x < 512; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
});

/** dark grey Japanese tile roof (kawara) */
export const kawaraHD = () => ctex("kawaraHD", 512, 512, (g, r) => {
  g.fillStyle = "#59606b"; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 32) {
    g.fillStyle = jit(r, "#6a717c", 0.08); g.fillRect(x + 2, 0, 18, 512);
    g.fillStyle = "rgba(20,22,30,0.6)"; g.fillRect(x + 26, 0, 4, 512);
  }
  for (let y = 0; y < 512; y += 48) { g.fillStyle = "rgba(20,22,30,0.4)"; g.fillRect(0, y, 512, 3); }
});

/** bamboo poles (rafts) */
export const bambooHD = () => ctex("bambooHD", 256, 512, (g, r) => {
  g.fillStyle = "#c7b06a"; g.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 96) { g.fillStyle = "rgba(90,70,30,0.6)"; g.fillRect(0, y + U(r, 0, 10), 256, 6); g.fillStyle = "rgba(255,245,200,0.35)"; g.fillRect(0, y + 8, 256, 4); }
  for (let i = 0; i < 20; i++) { g.strokeStyle = "rgba(120,95,40,0.25)"; g.lineWidth = 2; const x = U(r, 0, 256); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
});

/** reed / palm-frond matting (barasti roofs, mats) */
export const reedHD = (key = "reed", base = "#c9a86a") => ctex("reedHD" + key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 8) { g.strokeStyle = r() < 0.5 ? "rgba(110,80,40,0.35)" : "rgba(255,240,200,0.3)"; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + U(r, -4, 4), 512); g.stroke(); }
  for (let y = 0; y < 512; y += 64) { g.fillStyle = "rgba(90,60,30,0.5)"; g.fillRect(0, y, 512, 4); }
});

/** woven tribal rug for the tawash's mat */
export const rugHD = () => ctex("rugHD", 512, 512, (g) => {
  g.fillStyle = "#a8322e"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#1f2a52"; g.fillRect(24, 24, 464, 464);
  g.fillStyle = "#a8322e"; g.fillRect(48, 48, 416, 416);
  g.fillStyle = "#e9c46a";
  for (let i = 0; i < 6; i++) { g.save(); g.translate(256, 256); g.rotate(Math.PI / 4); g.fillRect(-120 + i * 40, -14, 24, 28); g.restore(); }
  g.strokeStyle = "#f2e8d2"; g.lineWidth = 6; g.strokeRect(70, 70, 372, 372);
});
