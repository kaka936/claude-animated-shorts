// Our Gulf cast as lit flat cards in the 3D world (pool / actor / contact-blob machinery from the bridge template
// cast.ts): the diver, the nokhada, the tawash, Mikimoto, townsfolk and the Burgan crew, plus 2D effect cards
// (pearl glints, bubbles, the price arrow, pearls by the thousand, the oil gusher).
import * as THREE from "three";
import { Pen, bodyFront, INK, fxBurst, fxShadow, fxContact, mix, Outfit, Expr, FrontOpts, SideOpts, bodySide } from "./toon";
import { FPS, SHOTS, V3, smooth, clamp01, AT, DECK, SEA_Z, LAND, JP, RAFT_Y, BG, DUNES, DIVER_UW, diverY, add, BED } from "./story";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";
import type { LightName } from "./lights";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

export const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: LightName = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<LightName, [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33], under: [0.3, 0.4, 0.45] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- the cast ----------------
const SK = { diver: "#b97d55", gulf: "#d6a273", fair: "#e9be95", jp: "#f1cfa8" };
export const DIVER: Outfit = { jacket: "#ece6d6", pants: "#3e5f8f", boots: "#8d5c3d", skin: SK.diver, hat: "hair", hair: "#1d1820", moustache: "#1d1820" };
export const NOKHADA: Outfit = { jacket: "#6b4a2e", dress: "#f4f1e8", pants: "#f4f1e8", boots: "#5a3b2a", skin: SK.gulf, hat: "ghutra", cloth: "#f7f5ef", moustache: "#1d1820", beard: "#2a2228", build: "stout" };
export const TAWASH: Outfit = { jacket: "#2f4a6a", dress: "#efe9dc", pants: "#efe9dc", boots: "#4a3426", skin: SK.fair, hat: "ghutra", cloth: "#f7f3f0", check: "#c8363a", moustache: "#5e5a5a", beard: "#8a8686" };
export const MIKIMOTO: Outfit = { jacket: "#2b2f3a", pants: "#2b2f3a", boots: "#16141a", skin: SK.jp, hat: "tophat", moustache: "#5a5656", buttons: "#d9dde0" };
const AMA: Outfit = { jacket: "#f3f1ea", pants: "#f3f1ea", boots: "#d9b48a", skin: SK.jp, hat: "hair", hair: "#22202a", dress: "#f3f1ea" };
const CREW = [0, 1, 2, 3].map((v): Outfit => ({ jacket: ["#c9a86a", "#9fb0c0", "#c9a86a", "#b8b2a2"][v], pants: ["#5a5040", "#3d4a5c", "#4a4a40", "#5a5040"][v], boots: "#3a2a1a",
  skin: [SK.gulf, SK.fair, SK.diver, SK.gulf][v], hat: v % 2 ? "cap" : "ghutra", cap: "#e8e0cc", cloth: "#f2efe6", moustache: v === 1 ? undefined : "#2a2228" }));
const FOLK = [0, 1, 2, 3, 4, 5].map((v): Outfit => ({ jacket: ["#f2efe6", "#e9e2d2", "#5a4030", "#f2efe6", "#e4dccb", "#3f3a4a"][v], dress: ["#f4f1e8", "#efe9dc", "#f4f1e8", "#ebe5d6", "#f4f1e8", "#1f1d26"][v],
  pants: "#f4f1e8", boots: "#4a3426", skin: [SK.gulf, SK.diver, SK.fair, SK.gulf, SK.diver, SK.gulf][v], hat: v === 5 ? "hair" : "ghutra", hair: "#1d1820",
  cloth: v === 2 ? "#f7f3f0" : "#f7f5ef", check: v === 2 ? "#c8363a" : undefined, moustache: v % 2 ? "#1d1820" : undefined }));
const DIVERS = [0, 1, 2, 3].map((v): Outfit => ({ ...DIVER, jacket: ["#ece6d6", "#d9d4c4", "#e6dcc8", "#f1ece0"][v], pants: ["#3e5f8f", "#7a4a3a", "#4a6a4a", "#5a4a6a"][v],
  skin: [SK.diver, "#a86d48", SK.gulf, "#c48a5e"][v], moustache: v === 2 ? undefined : "#1d1820" }));

// ---------------- effect drawings ----------------
/** four-point glint on a 256 x 256 canvas, k = 0..1 size */
const fxSpark = (p: Pen, k: number) => {
  const g = p.g, c = 128, r = 120 * k, w = 16 * k;
  g.fillStyle = "#fffbe8"; g.strokeStyle = INK; g.lineWidth = 7;
  g.beginPath(); g.moveTo(c, c - r); g.quadraticCurveTo(c + w, c - w, c + r, c); g.quadraticCurveTo(c + w, c + w, c, c + r); g.quadraticCurveTo(c - w, c + w, c - r, c); g.quadraticCurveTo(c - w, c - w, c, c - r); g.closePath();
  g.stroke(); g.fill();
};
const fxBubble = (p: Pen) => { p.ell(64, 64, 52, 52, "rgba(225,250,255,0.55)", 7); p.ell(46, 44, 13, 10, "#ffffff", 0); };
const fxPearl = (p: Pen) => { p.ell(64, 64, 50, 50, "#f8f4ec", 8); p.ell(48, 46, 16, 13, "#ffffff", 0); p.arc(64, 64, 38, 38, 20, 110, 6, "#d9d0c4"); };
/** the price arrow: thick red zig-zag falling to a point (no text) on a 400 x 600 canvas */
const fxArrow = (p: Pen) => {
  p.line([[70, 40], [150, 220], [230, 170], [310, 430]], "#d8383a", 46);
  p.poly([[250, 420], [360, 380], [330, 540]], "#d8383a", 12);
};
/** a gob of crude oil: lumpy black blob with a blue-violet gloss, on a 300 x 300 canvas */
const fxOil = (p: Pen, seed: number) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, r = 110 * (1 + 0.18 * Math.sin(3 * a + seed) + 0.1 * Math.sin(5 * a + 2 * seed)); pts.push([150 + r * Math.cos(a), 150 + r * Math.sin(a)]); }
  p.poly(pts, "#1a1720", 12);
  p.ell(118, 112, 34, 20, "#5a5878", 0, 0, 360, -30);
  p.ell(108, 104, 12, 8, "#c9c6e0", 0, 0, 360, -30);
};
const fxOilPool = (p: Pen) => {
  const g = p.g; g.fillStyle = "#ffffff"; g.fillRect(0, 0, 256, 256);
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, "#151218"); gr.addColorStop(0.75, "#1d1a22"); gr.addColorStop(0.92, "#8a8090"); gr.addColorStop(1, "#ffffff");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
};
/** soft light shaft for under water (additive look via a soft card) on a 128 x 512 canvas */
const fxShaft = (p: Pen) => {
  const g = p.g, gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "rgba(230,255,250,0.55)"); gr.addColorStop(1, "rgba(230,255,250,0)");
  g.fillStyle = gr; g.beginPath(); g.moveTo(34, 0); g.lineTo(94, 0); g.lineTo(128, 512); g.lineTo(0, 512); g.closePath(); g.fill();
};
const fxWeed = (p: Pen, seed: number) => {
  for (let k = 0; k < 4; k++) {
    const pts: [number, number][] = [];
    for (let j = 0; j <= 10; j++) pts.push([60 + k * 40 + 18 * Math.sin(j * 0.8 + seed + k), 500 - j * (36 + 6 * k)]);
    p.line(pts, k % 2 ? "#5d9a5e" : "#3f7d55", 16);
  }
};

// ---------------- staging ----------------
export type Stage = { places: Place[]; fx: FxPlace[] };
type Put = { i: number; o: Outfit; okey: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; swaps?: number[] };
const put = (out: Stage, cam: CamInfo, t: number, w: Put) => {
  const fo = { ...w.fo, blink: lidAt(t, w.i, w.swaps) };
  out.places.push(person(cam, { i: w.i, o: w.o, okey: w.okey }, w.at[0], w.at[1], w.at[2], { side: false, mirror: false }, fo, {}, w.scale ?? 1));
  if (w.blob !== false) blob(out, w.at[0], w.at[1], w.at[2], w.scale ?? 1);
};
/** expression by time: [[t0, expr], ...] (changes land LEAD before the word) */
const ex = (t: number, list: [number, Expr][]): Expr => { let e = list[0][1]; for (const [t0, x] of list) if (t >= t0 - LEAD) e = x; return e; };
const fxAt = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, h = w, o: Partial<FxPlace> = {}) =>
  out.fx.push({ key, cw, ch, draw, x: at[0], y: at[1], z: at[2], w, h, ...o });
/** a point in front of a card: dx along the camera's right, up in metres */
const onCard = (cam: CamInfo, at: V3, dx: number, up: number, fwd = 0.05): V3 => {
  const tx = cam.pos.x - at[0], tz = cam.pos.z - at[2], l = Math.hypot(tx, tz) || 1;
  return [at[0] + cam.right.x * dx + (tx / l) * fwd, at[1] + up, at[2] + cam.right.z * dx + (tz / l) * fwd];
};
const spark = (out: Stage, at: V3, f: number, f0: number, size = 0.35, dur = 18) => {
  const u = (f - f0) / dur;
  if (u < 0 || u >= 1) return;
  const k = q(Math.sin(Math.PI * u), 12);
  if (k > 0) fxAt(out, `spark${k}`, 256, 256, (p) => fxSpark(p, k), at, size, size, { rot: u * 0.6 });
};

const deckCrew = (out: Stage, cam: CamInfo, t: number, f: number, skip = -1) => {
  const spots: V3[] = [[-2.6, DECK, SEA_Z + 1.1], [-3.8, DECK, SEA_Z - 1.3], [5.6, DECK, SEA_Z - 0.8], [-4.9, DECK, SEA_Z + 0.2]];
  spots.forEach((at, k) => { if (k !== skip) put(out, cam, t, { i: 20 + k, o: DIVERS[k], okey: `dv${k}`, at, fo: { mode: "sit", prop: k % 2 ? "oyster" : "basket", expr: k % 2 ? "focus" : "smile", facing: 0 } }); });
};

/** everything with a face (and the 2D effects) in shot `id` at frame f */
export const stage = (id: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] }, t = f / FPS;
  LNAME = SHOTS[id - 1].light;
  findSun(cam, SUN);
  switch (id) {
    case 1: {
      put(out, cam, t, { i: 1, o: DIVER, okey: "diver", at: AT.hookDiver, fo: { mode: "stand", prop: "pearl", expr: ex(t, [[0, "smile"], [1.16, "grin"], [2.2, "relief_open"]]) }, swaps: [1.16, 2.2] });
      deckCrew(out, cam, t, f);
      put(out, cam, t, { i: 2, o: NOKHADA, okey: "nok", at: AT.nokhada, fo: { mode: "stand", prop: "ledger", expr: "smile" } });
      const pearl = onCard(cam, AT.hookDiver, 0.37, 1.56, 0.08);
      spark(out, pearl, f, 30, 0.3); spark(out, pearl, f, 62, 0.4, 22);
      break;
    }
    case 2: {
      const spots: V3[] = [[-6, LAND, 9], [4, LAND, 7.5], [9, LAND, 13], [-14, LAND, 14], [16, LAND, 6], [-2, LAND, 16], [22, LAND, 11], [-20, LAND, 8]];
      spots.forEach((at, k) => put(out, cam, t, { i: 40 + k, o: FOLK[k % 6], okey: `folk${k % 6}`, at, fo: { mode: "stand", expr: "neutral" } }));
      break;
    }
    case 3: {
      const y = diverY(f), at: V3 = [DIVER_UW[0], y, DIVER_UW[2]];
      put(out, cam, t, { i: 1, o: DIVER, okey: "diver", at, fo: { mode: "stand", prop: f < 362 ? "rope" : "basket", expr: ex(t, [[0, "neutral"], [10.0, "hold"]]) }, blob: false, swaps: [10.44] });
      // breath bubbles from the mouth, rising and wobbling
      for (let k = 0; k < 7; k++) {
        const u = ((t * 0.55 + k / 7) % 1), s = 0.05 + 0.07 * hh(k, 3);
        fxAt(out, "bubble", 128, 128, fxBubble, [at[0] + 0.12 * Math.sin(t * 3 + k) + 0.05, y + 1.75 + u * 3.2, at[2] + 0.3], s * (0.6 + u), s * (0.6 + u), { soft: true });
      }
      // light shafts and swaying weed
      for (let k = 0; k < 6; k++) fxAt(out, "shaft", 128, 512, fxShaft, [-6 + k * 3.4, -5, SEA_Z - 8 - (k % 3) * 3], 2.2, 13, { soft: true, rot: 0.12 });
      for (let k = 0; k < 9; k++) fxAt(out, `weed${k % 3}`, 300, 520, (p) => fxWeed(p, k % 3), [-3 + k * 1.3 + hh(k, 5), BED + 0.55, SEA_Z - 5.5 + hh(k, 6) * 6], 0.9, 1.5);
      break;
    }
    case 4: {
      put(out, cam, t, { i: 1, o: DIVER, okey: "diver", at: AT.deckDiver, fo: { mode: "sit", prop: "oyster", expr: ex(t, [[0, "focus"], [14.2, "shock"], [15.14, "grin"]]) }, swaps: [14.2, 15.14] });
      deckCrew(out, cam, t, f);
      spark(out, onCard(cam, AT.deckDiver, 0.02, 0.4, 0.12), f, 424, 0.42, 24);
      spark(out, onCard(cam, AT.deckDiver, 0.02, 0.4, 0.12), f, 452, 0.3, 16);
      break;
    }
    case 5: {
      if (f < 602) {
        deckCrew(out, cam, t, f);
        put(out, cam, t, { i: 2, o: NOKHADA, okey: "nok", at: AT.nokhada, fo: { mode: "stand", prop: "ledger", expr: ex(t, [[0, "stern"], [18.16, "focus"]]) }, swaps: [18.16] });
        put(out, cam, t, { i: 3, o: TAWASH, okey: "taw", at: AT.tawashBoat, fo: { mode: "stand", prop: "scale", expr: ex(t, [[0, "smile"], [19.42, "smile_closed"]]) }, swaps: [19.42] });
        if (f >= 563) spark(out, onCard(cam, AT.tawashBoat, 0.06, 1.45, 0.1), f, 580, 0.25, 16);
      }
      break;
    }
    case 6: case 7: {
      put(out, cam, t, { i: 5, o: MIKIMOTO, okey: "miki", at: AT.mikimoto, fo: { mode: "stand", prop: id === 7 && f < 947 ? "seed" : "oyster", expr: id === 6 ? ex(t, [[0, "neutral"], [25.82, "smile"], [27.38, "smile_closed"]]) : ex(t, [[0, "focus"], [31.58, "smile"]]) }, swaps: [25.82, 27.38] });
      for (let k = 0; k < 3; k++) put(out, cam, t, { i: 60 + k, o: AMA, okey: "ama", at: add(JP, -9 + k * 9, RAFT_Y + 0.12, -31 - (k % 2) * 7), fo: { mode: "stand", prop: "basket", expr: "smile" } });
      if (id === 7 && f >= 980) {
        // cultured pearls by the thousand: fountains off every raft, then the stream flies off to the world
        for (let k = 0; k < 70; k++) {
          const r0 = (k * 7) % 12, rx = -9 + (r0 % 4) * 6, rz = -14 - Math.floor(r0 / 4) * 8, u = (((f - 980) / 40 + hh(k, 1)) % 1.6) / 1.6;
          const ph = Math.floor(((f - 980) / 40 + hh(k, 1)) / 1.6);
          if ((f - 980) / 40 + hh(k, 1) < 0.2) continue;
          const sx = (hh(k, 2 + ph) - 0.5) * 6, sz = (hh(k, 3 + ph) - 0.5) * 4, h = 4 + 6 * hh(k, 4), away = f >= 1007 ? (f - 1007) * 0.25 * hh(k, 5) : 0;
          fxAt(out, "pearl", 128, 128, fxPearl, add(JP, rx + sx * u + away * 0.6, RAFT_Y + 0.4 + h * 4 * u * (1 - u) + away * 0.7, rz + sz * u + away), 0.75, 0.75);
        }
      }
      break;
    }
    case 8: {
      put(out, cam, t, { i: 3, o: TAWASH, okey: "taw", at: AT.tawashShore, fo: { mode: "sit", prop: "scale", expr: ex(t, [[0, "smile"], [36.68, "shock"], [38.4, "sad"]]) }, swaps: [36.68, 38.4] });
      if (f >= 1150) {
        const u = clamp01((f - 1150) / 16);
        fxAt(out, "arrow", 400, 600, fxArrow, onCard(cam, AT.tawashShore, 0.36, 1.55 - 0.45 * smooth(u), 0.3), 0.45, 0.68);
      }
      break;
    }
    case 9: case 10: {
      if (f >= 1192) {
        const sad = ex(t, [[0, "sad"], [44.04, "nervous"]]);
        put(out, cam, t, { i: 1, o: DIVER, okey: "diver", at: AT.sitDiver, fo: { mode: "sit", expr: id === 9 && f < 1257 ? "neutral" : "sad" } });
        put(out, cam, t, { i: 2, o: NOKHADA, okey: "nok", at: AT.sitNokhada, fo: { mode: "sit", expr: sad, headTilt: f >= 1321 ? -6 : 0 }, swaps: [44.04] });
      }
      if (id === 10 && f >= 1480) {
        const u = smooth((f - 1480) / 40), at = add(DUNES, 0, 0.03, 15);
        fxAt(out, "blob|oil", 256, 256, fxOilPool, at, 0.2 + 1.6 * u, 0.2 + 1.2 * u, { flat: true });
        spark(out, add(DUNES, -0.3, 0.25, 14.8), f, 1505, 0.3, 18);
      }
      break;
    }
    case 11: case 12: {
      const gush = f >= 1641;
      const crew: V3[] = [add(BG, 1.1, 1.2, -4.3), add(BG, -1.2, 1.2, -4.6), add(BG, 6.8, 0, -8.5), add(BG, -8.5, 0, -6)];
      crew.forEach((at, k) => put(out, cam, t, { i: 80 + k, o: CREW[k], okey: `crew${k}`, at, fo: { mode: "stand", expr: !gush ? (k % 2 ? "focus" : "neutral") : t < 55.3 ? "shock" : k % 2 ? "laugh" : "relief_open", wave: gush && t > 55.3 && k % 2 === 0 ? Math.sin(t * 9 + k) : undefined }, swaps: [54.76, 55.3] }));
      if (id === 12) {
        put(out, cam, t, { i: 1, o: { ...DIVER, jacket: "#f2efe6", dress: "#f4f1e8", pants: "#f4f1e8", hat: "ghutra", cloth: "#f7f5ef" }, okey: "diver2", at: AT.watchDiver, fo: { mode: "stand", expr: ex(t, [[0, "shock"], [56.5, "grin"]]) }, swaps: [56.5] });
        put(out, cam, t, { i: 2, o: NOKHADA, okey: "nok", at: AT.watchNokhada, fo: { mode: "stand", expr: ex(t, [[0, "relief_open"], [57.06, "relief"]]), wave: Math.sin(t * 6) }, swaps: [57.06] });
      }
      if (gush) gusher(out, f);
      break;
    }
  }
  return out;
};

/** the gusher: a black column shooting up through the derrick and out of the crown block, then spray and falling drops */
const gusher = (out: Stage, f: number) => {
  const top = BG[1] + 1.2 + 24, u = clamp01((f - 1641) / 10), h = top + 12;
  const N = 34;
  for (let k = 0; k < N; k++) {
    const s = k / (N - 1), y = BG[1] + 2 + (h - BG[1] - 2) * s;
    if (y > BG[1] + 2 + (h - BG[1] - 2) * u) continue;
    const w = 1.5 + 0.7 * s + (s > 0.8 ? 18 * (s - 0.8) : 0) + 0.35 * Math.sin(f * 0.7 + k);
    fxAt(out, `oil${k % 5}`, 300, 300, (p) => fxOil(p, k % 5), [BG[0] + 0.25 * Math.sin(f * 0.4 + k * 1.3), y, BG[2] + 0.25 * Math.cos(f * 0.5 + k)], w, w * 1.1, { rot: (f * 0.05 + k) % 6.28 });
  }
  if (u < 1) return;
  for (let k = 0; k < 70; k++) {
    const life = 46, a = ((f - 1651 + hh(k, 7) * life) % life) / life, ang = hh(k, 8) * Math.PI * 2, sp = 3 + 6 * hh(k, 9);
    const x = BG[0] + Math.cos(ang) * sp * a * 2.2, z = BG[2] + Math.sin(ang) * sp * a * 2.2, y = h + 9 * a - 26 * a * a;
    if (y < BG[1] + 0.3) continue;
    const w = 0.6 + 0.9 * hh(k, 10);
    fxAt(out, `oil${k % 5}`, 300, 300, (p) => fxOil(p, k % 5), [x, y, z], w, w, { rot: a * 4 + k });
  }
};
