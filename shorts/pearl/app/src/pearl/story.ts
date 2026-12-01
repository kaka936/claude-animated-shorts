// Timeline of "The Pearl and the Oil": shots timed to the user's ElevenLabs voice (voice.mp3, Gulf Arabic, 59.40 s),
// word onsets from Whisper large-v3 (../voice/words.json). Camera grammar from the bridge template (motion.md):
// smootherstep glides 18-40 f, hard cuts on big reframes, every hold creeps in, 7-frame flip kicks on impacts.
import type { LightName } from "./lights";

export const FPS = 30;
export const TOTAL = 1782; // 59.40 s x 30
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ---------------- places ----------------
export const LAND = 0.45; // Kuwait shore / desert ground height
export const DECK = 1.7; // pearling dhow main deck
export const POOP = DECK + 1.1; // raised stern deck (nokhada)
export const SEA_Z = -260; // the pearling dhow, anchored over the oyster bank, bow toward +x
export const BED = -12.2; // sea floor under it
export const JP: V3 = [1600, 0, 0]; // Mikimoto's bay (Ago Bay stand-in)
export const RAFT_Y = 0.35;
export const DUNES: V3 = [0, LAND, 600];
export const BG: V3 = [300, LAND, 900]; // Burgan No. 1
export const add = (a: V3, x: number, y: number, z: number): V3 => [a[0] + x, a[1] + y, a[2] + z];

/** the diver's height under water (feet on the stone): down on the rope 244 -> 340, on the bed, up from 368 */
export const diverY = (f: number) => (f < 362 ? lerp(-1.2, BED + 0.55, smooth((f - 250) / 96)) : lerp(BED + 0.55, -2.2, smooth((f - 368) / 46)));
export const DIVER_UW: V3 = [2, 0, SEA_Z - 3.4];
/** the boom that carries the pearls away (shot 5c): sails away from the lens toward -z */
export const sailZ = (f: number) => -320 - 0.16 * (f - 602);
export const SAIL_X = 60;

// ---------------- shots ----------------
export type ShotDef = { id: number; a: number; b: number; light: LightName };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 98, light: "day" },
  { id: 2, a: 98, b: 244, light: "day" },
  { id: 3, a: 244, b: 403, light: "under" },
  { id: 4, a: 403, b: 482, light: "day" },
  { id: 5, a: 482, b: 694, light: "day" },
  { id: 6, a: 694, b: 854, light: "day" },
  { id: 7, a: 854, b: 1066, light: "day" },
  { id: 8, a: 1066, b: 1192, light: "day" },
  { id: 9, a: 1192, b: 1350, light: "golden" },
  { id: 10, a: 1350, b: 1525, light: "golden" },
  { id: 11, a: 1525, b: 1673, light: "day" },
  { id: 12, a: 1673, b: TOTAL, light: "golden" },
];
/** crossfades (frames) at place/time changes; a white 4-frame flash after the hook */
export const XFADE: Record<number, number> = { 6: 8, 8: 8, 9: 8, 11: 8, 12: 8 };
export const FLASH_AT = 98;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mixC = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mixC(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
/** push-in factor since f0 (~rate per frame), raised to `punch` for the first n frames with 8 f soft edges */
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
const rolled = (s: (f: number) => Shot, roll: number) => (f: number): Shot => ({ ...s(f), roll });
const bez = (a: V3, c: V3, b: V3, s: number): V3 => { const r = 1 - s; return [0, 1, 2].map((i) => r * r * a[i] + 2 * s * r * c[i] + s * s * b[i]) as V3; };

// positions of the cast (shared with cast.ts)
export const AT = {
  hookDiver: [-0.6, DECK, SEA_Z - 1.0] as V3,
  deckDiver: [1.0, DECK, SEA_Z - 0.9] as V3,
  nokhada: [-7.4, POOP, SEA_Z - 0.2] as V3,
  tawashBoat: [3.4, DECK, SEA_Z - 0.6] as V3,
  mikimoto: add(JP, 0, RAFT_Y, -20),
  tawashShore: [-8, LAND, 12] as V3,
  sitDiver: [-2.0, LAND, 2.6] as V3,
  sitNokhada: [-1.05, LAND, 2.75] as V3,
  watchDiver: add(BG, -6.1, 0, -23.9),
  watchNokhada: add(BG, -5.2, 0, -23.5),
};
const eyeOf = (p: V3, h = 1.7): V3 => [p[0], p[1] + h, p[2]];

// shot 1: hook, the diver holds up the pearl; closer on "الكنز الحقيقي"
const S1a = (f: number) => dolly([1.0, DECK + 1.75, SEA_Z + 4.4], eyeOf(AT.hookDiver, 1.6), pushK(f, 0, 0.003, 0.006, 30), { fov: 40, roll: -0.03 });
const S1b = (f: number) => dolly([0.5, DECK + 2.0, SEA_Z + 1.8], [-0.3, DECK + 1.95, SEA_Z - 1.0], pushK(f, 52, 0.003), { fov: 36, roll: 0.035 });
// shot 2: aerial of the old seafront, then down to the water on "تحت البحر"
const S2a = (f: number) => zoom([62, 30, -78], [0, 4, 28], 44, pushK(f, 92, 0.002));
const S2b = (f: number) => zoom([28, 15, -42], [-2, 4, 22], 42, pushK(f, 132, 0.002, 0.005, 30));
const S2c = (f: number) => dolly([8, 4.5, -16], [0, -3, -48], pushK(f, 205, 0.003), { fov: 44 });
// shot 3: under the dhow
const dY = (f: number) => diverY(f);
const S3a = (f: number) => ({ pos: [8.5, -5.5, SEA_Z + 6] as V3, look: [DIVER_UW[0], dY(f) + 1.2, DIVER_UW[2]] as V3, fov: 50 * pushK(f, 244, 0.0015) });
const S3b = (f: number) => dolly([3.9, dY(f) + 0.75, SEA_Z + 0.2], [DIVER_UW[0], dY(f) + 0.2, DIVER_UW[2]], pushK(f, 295, 0.003), { fov: 40, roll: 0.04 });
const S3c = (f: number) => dolly([2.9, dY(f) + 2.0, SEA_Z - 0.4], [DIVER_UW[0], dY(f) + 1.72, DIVER_UW[2]], pushK(f, 313, 0.0025, 0.006, 30), { fov: 36 });
const S3d = (f: number) => ({ pos: [9, BED + 3.2, SEA_Z + 5.5] as V3, look: [DIVER_UW[0], dY(f) + 1.4, DIVER_UW[2]] as V3, fov: 48, roll: -0.03 });
// shot 4: deck, opening the shell
const S4a = (f: number) => dolly([2.9, DECK + 1.45, SEA_Z + 2.6], [1.0, DECK + 0.8, AT.deckDiver[2]], pushK(f, 403, 0.0025, 0.006, 30), { fov: 38 });
const S4b = (f: number) => dolly([1.9, DECK + 1.25, SEA_Z + 1.3], [1.0, DECK + 1.02, AT.deckDiver[2]], pushK(f, 454, 0.003), { fov: 34, roll: 0.04 });
// shot 5: months at sea (wide), nokhada, tawash, the boom sails away
const S5a = (f: number) => zoom([26, 6.5, SEA_Z + 26], [-1, 2.4, SEA_Z], 40, pushK(f, 482, 0.002));
const S5b = (f: number) => dolly([-5.6, POOP + 1.95, SEA_Z + 3.3], eyeOf(AT.nokhada, 1.62), pushK(f, 524, 0.003), { fov: 36, roll: -0.035 });
const S5c = (f: number) => dolly([5.1, DECK + 1.7, SEA_Z + 2.9], eyeOf(AT.tawashBoat, 1.5), pushK(f, 563, 0.003), { fov: 36, roll: 0.03 });
const S5d = (f: number) => ({ pos: [SAIL_X + 9, 4.2 + 0.01 * (f - 602), -297 - 0.04 * (f - 602)] as V3, look: [SAIL_X, 5, sailZ(f) - 2] as V3, fov: 40 * pushK(f, 602, 0.0012) });
// shot 6: Japan
const S6a = (f: number) => zoom(add(JP, 22, 10, -66), add(JP, 0, 3, 2), 44, pushK(f, 688, 0.002));
const S6b = (f: number) => dolly(add(JP, 1.6, 2.15, -25.2), eyeOf(AT.mikimoto, 1.65), pushK(f, 741, 0.002, 0.007, 34), { fov: 38 });
// shot 7: seeding, rafts, thousands of pearls
const S7a = (f: number) => dolly(add(JP, 0.9, 1.8, -22.5), add(JP, 0.1, RAFT_Y + 1.25, -20), pushK(f, 854, 0.0025), { fov: 32, roll: 0.03 });
const S7b = (f: number) => zoom(add(JP, -24, 7, -62), add(JP, 0, 0.6, -26), 44, pushK(f, 947, 0.0025, 0.006, 32));
const S7c = (f: number): Shot => { const s = glide((f - 1007) / 59); return { pos: bez(add(JP, -24, 7, -62), add(JP, -30, 20, -70), add(JP, -40, 34, -90), s), look: add(JP, 0, 2 + 14 * s, -26), fov: 44 }; };
// shot 8: the tawash on the shore, the crash
const S8a = (f: number) => dolly([-6.4, LAND + 1.45, 8.3], eyeOf(AT.tawashShore, 1.0), pushK(f, 1066, 0.0025), { fov: 38 });
const S8b = (f: number) => dolly([-6.9, LAND + 1.4, 8.9], eyeOf(AT.tawashShore, 1.1), pushK(f, 1152, 0.003, 0.006, 30), { fov: 34, roll: -0.04 });
// shot 9: the laid-up fleet on the sif at sunset, then the two of them on the sand
const S9a = (f: number) => zoom([12, 3.8, -24], [-4, 2.2, 8], 42, pushK(f, 1186, 0.002));
const S9b = (f: number) => dolly([-1.5, LAND + 1.4, 10.2], [-1.55, LAND + 0.95, 2.6], pushK(f, 1257, 0.0025), { fov: 38 });
const S9c = (f: number) => dolly([-1.4, LAND + 1.2, 7.6], [-1.55, LAND + 0.95, 2.6], pushK(f, 1321, 0.003), { fov: 34, roll: 0.04 });
// shot 10: the empty sea, then the dunes, down into the sand
const S10a = (f: number) => dolly([-1.55, LAND + 3.0, 11.2], [-1.55, 0.8, -40], pushK(f, 1350, 0.0018), { fov: 44 });
const S10b = (f: number) => zoom(add(DUNES, 16, 13, -40), add(DUNES, 0, 1.0, 14), 44, pushK(f, 1419, 0.002));
const S10c = (f: number) => dolly(add(DUNES, 1.2, 2.2, 8), add(DUNES, 0, 0, 15), pushK(f, 1468, 0.003, 0.008, 40), { fov: 40 });
// shot 11: Burgan
const S11a = (f: number) => zoom(add(BG, 24, 6, -40), add(BG, 0, 11, 0), 44, pushK(f, 1525, 0.002, 0.005, 30));
const S11b = (f: number) => dolly(add(BG, 0.8, 2.5, -11.8), add(BG, 0, 2.7, -4.4), pushK(f, 1621, 0.003), { fov: 42, roll: -0.035 });
const S11c = (f: number) => dolly(add(BG, 7, 1.2, -17), add(BG, 0, 15, 0), pushK(f, 1641, 0.002, 0.006, 25), { fov: 52, roll: 0.05 });
// shot 12: the two of them watching, crane out
const S12a = (f: number) => dolly(add(BG, -7.1, 1.6, -29.3), add(BG, -5.6, 2.6, -23.6), pushK(f, 1667, 0.0025), { fov: 46 });
const S12b = (f: number): Shot => {
  const a = S12a(1712), s = glide((f - 1712) / 70);
  return { pos: bez(a.pos, add(BG, -20, 12, -55), add(BG, -42, 30, -95), s), look: [0, 1, 2].map((i) => a.look[i] + (add(BG, 0, 12, 0)[i] - a.look[i]) * s) as V3, fov: 40 + 6 * s, roll: 0 };
};

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 52, dur: 28, s: S1b }], // centred on 66 ("الكنز")
  2: [{ f: 92, s: S2a }, { f: 132, dur: 24, s: S2b }, { f: 205, dur: 34, s: S2c }], // "الكويت" 144, "تحت البحر" 220
  3: [
    { f: 244, s: S3a },
    { f: 295, cut: true, s: S3b }, // "وحجر"
    { f: 313, cut: true, s: S3c }, // "يكتم نفسه"
    { f: 368, cut: true, s: S3d }, // "ويطلع بمحار"
  ],
  4: [{ f: 403, s: S4a }, { f: 454, cut: true, s: S4b }],
  5: [
    { f: 482, s: S5a },
    { f: 524, cut: true, s: S5b }, // "والنوخذة"
    { f: 563, cut: true, s: S5c }, // "والطواش"
    { f: 602, cut: true, s: S5d }, // "ولؤلؤ الخليج"
  ],
  6: [{ f: 688, s: S6a }, { f: 741, cut: true, s: S6b }, { f: 806, dur: 22, s: rolled(S6b, 0.045) }],
  7: [{ f: 854, s: S7a }, { f: 947, cut: true, s: S7b }, { f: 1007, cut: true, s: S7c }],
  8: [{ f: 1060, s: S8a }, { f: 1152, cut: true, s: S8b }],
  9: [{ f: 1186, s: S9a }, { f: 1257, cut: true, s: S9b }, { f: 1321, cut: true, s: S9c }],
  10: [{ f: 1350, s: S10a }, { f: 1419, cut: true, s: S10b }, { f: 1468, cut: true, s: S10c }],
  11: [{ f: 1519, s: S11a }, { f: 1621, cut: true, s: S11b }, { f: 1641, cut: true, s: S11c }],
  12: [{ f: 1667, s: S12a }, { f: 1712, cut: true, s: S12b }],
};

// impact kicks (s): the crash, prices falling, the gusher
const KICKS: [number, number][] = [[36.68, 1.2], [38.4, 0.9], [54.76, 1.4], [55.26, 1.0]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(T(f));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 14 }, // hook MS: diver sharp, sea soft
  { f: 98, cInf: 0 }, // aerial
  { f: 244, cInf: 6 }, // under water (fog does most of it)
  { f: 295, cInf: 12 }, // stone / face inserts
  { f: 368, cInf: 5 },
  { f: 403, cInf: 13 }, // deck, the shell
  { f: 482, cInf: 0 }, // wide dhow
  { f: 524, cInf: 12 }, // nokhada
  { f: 563, cInf: 12 }, // tawash
  { f: 602, cInf: 0 }, // boom sailing away
  { f: 694, cInf: 0 }, // bay wide
  { f: 741, cInf: 11 }, // Mikimoto
  { f: 854, cInf: 15 }, // seeding CU
  { f: 947, cInf: 0 }, // rafts
  { f: 1066, cInf: 12 }, // tawash on the shore
  { f: 1192, cInf: 0 }, // laid-up fleet
  { f: 1257, cInf: 10 }, // the two on the sand
  { f: 1350, cInf: 0 }, // empty sea, dunes
  { f: 1468, cInf: 10 }, // into the sand
  { f: 1525, cInf: 0 }, // Burgan
  { f: 1621, cInf: 9 }, // crew at the base
  { f: 1641, cInf: 0 }, // gusher
  { f: 1673, cInf: 10 }, // watchers
  { f: 1712, dur: 30, cInf: 0 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
