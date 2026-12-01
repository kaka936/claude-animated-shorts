// Set pieces for the pearl short, built from primitives into static batches (one mesh per material):
// pearling dhow (boom / jalibut style, double-ended, raised stern deck, shipped oars, furled lateen yard),
// Kuwaiti mud-and-coral houses with parapets and wooden drain spouts, a minaret, date palms, Japanese bay pieces
// (bamboo rafts, pines, torii, a tiled house), desert dunes and the Burgan No. 1 lattice derrick.
import * as THREE from "three";
import { Batch, V, boxGeo, lam, beamBetween, poleBetween, T4 } from "./geo";
import { mudHD, hullHD, sandHD, sailHD, kawaraHD, bambooHD, reedHD, rugHD } from "./tex";
import { grassHD, beamHD, planksHD, rep } from "./paint";
import { DECK, POOP } from "./story";

export type Mats = ReturnType<typeof mats>;
export const mats = () => ({
  hull: lam("hull", () => ({ map: hullHD() })),
  hullDark: lam("hullDark", () => ({ map: hullHD("dark", "#8a5a30") })),
  antifoul: lam("antifoul", () => ({ color: "#efe8d8" })),
  deck: lam("deck", () => ({ map: planksHD() })),
  wood: lam("wood", () => ({ map: beamHD() })),
  darkWood: lam("darkWood", () => ({ color: "#5e3d24" })),
  door: lam("door", () => ({ color: "#6e4428" })),
  shutter: lam("shutter", () => ({ color: "#2f6f6a" })),
  mud: lam("mud", () => ({ map: mudHD() })),
  mud2: lam("mud2", () => ({ map: mudHD("b", "#d2b483") })),
  mud3: lam("mud3", () => ({ map: mudHD("c", "#e4cfa6") })),
  sand: lam("sand", () => ({ map: rep(sandHD(), 1, 1) })),
  wetSand: lam("wetSand", () => ({ map: sandHD("wet", "#c9ab78", false) })),
  dune: lam("dune", () => ({ map: sandHD("dune", "#e9bf84") })),
  sail: lam("sail", () => ({ map: sailHD(), side: THREE.DoubleSide })),
  rope: lam("rope", () => ({ color: "#b89a6a" })),
  palmTrunk: lam("palmTrunk", () => ({ color: "#8a6a48" })),
  frond: lam("frond", () => ({ color: "#5f9a3e", side: THREE.DoubleSide })),
  frondDark: lam("frondDark", () => ({ color: "#487d33", side: THREE.DoubleSide })),
  grass: lam("grassHD", () => ({ map: grassHD() })),
  hill: lam("hill", () => ({ color: "#5c9a4a" })),
  hillFar: lam("hillFar", () => ({ color: "#6f9f78" })),
  pine: lam("pine", () => ({ color: "#2f6b45" })),
  bark: lam("bark", () => ({ color: "#6b4a34" })),
  torii: lam("torii", () => ({ color: "#d8432f" })),
  black: lam("black", () => ({ color: "#2a2628" })),
  kawara: lam("kawara", () => ({ map: kawaraHD() })),
  plaster: lam("plaster", () => ({ color: "#f1ebdc" })),
  bamboo: lam("bamboo", () => ({ map: bambooHD() })),
  float: lam("float", () => ({ color: "#3b4a5c" })),
  basket: lam("basketM", () => ({ map: reedHD("basket", "#b89255") })),
  reed: lam("reed", () => ({ map: reedHD() })),
  rug: lam("rug", () => ({ map: rugHD() })),
  steel: lam("steel", () => ({ color: "#5d544c" })),
  tent: lam("tent", () => ({ color: "#efe6d0", side: THREE.DoubleSide })),
  drumRed: lam("drumRed", () => ({ color: "#b84a3a" })),
  drumBlue: lam("drumBlue", () => ({ color: "#3f6fa8" })),
  rock: lam("rock", () => ({ color: "#8f8a7c" })),
  seabed: lam("seabed", () => ({ map: sandHD("bed", "#d8c69a") })),
  oyster: lam("oyster", () => ({ color: "#8b8676" })),
  weed: lam("weed", () => ({ color: "#4f8a5a", side: THREE.DoubleSide })),
  dome: lam("dome", () => ({ color: "#efe6d2" })),
});

const rnd = (i: number, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------------- the dhow ----------------
/** hull of a ~20 m double-ended boom in local space: x along the keel (bow +x), waterline y = 0, deck at DECK */
const L = 20, HB = 2.8;
const halfW = (u: number) => HB * (u >= 0 ? 1 - u ** 1.7 : 1 - (-u) ** 2.6);
const sheer = (u: number) => DECK + 0.55 + 1.3 * Math.max(0, u) ** 2.4 + 1.5 * Math.max(0, -u - 0.45) ** 1.6;
const keel = (u: number) => -1.35 * (1 - u * u) ** 0.6 + (u > 0.85 ? (u - 0.85) * 6 : 0);
const hullGeo = () => {
  const NX = 48, NV = 10, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const side of [-1, 1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= NX; i++) {
      const u = -1 + (2 * i) / NX, x = (u * L) / 2, w = Math.max(0.02, halfW(u)), y0 = keel(u), y1 = sheer(u);
      for (let j = 0; j <= NV; j++) {
        const v = j / NV, y = y0 + (y1 - y0) * v, hw = w * Math.min(1, (v * 1.6) ** 0.45);
        pos.push(x, y, side * hw); uv.push(x / 3.2, y / 3.2);
      }
    }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NV; j++) {
      const a = base + i * (NV + 1) + j, b = a + NV + 1;
      if (side > 0) idx.push(a, b, b + 1, a, b + 1, a + 1); else idx.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
};
/** inner bulwark face + deck plate */
const deckGeo = (y: number, u0: number, u1: number, k = 0.97) => {
  const N = 30, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = u0 + ((u1 - u0) * i) / N, x = (u * L) / 2, w = halfW(u) * k;
    pos.push(x, y, -w, x, y, w); uv.push(x / 2.5, 0, x / 2.5, (2 * w) / 2.5);
  }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { g.setIndex(idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]])); g.computeVertexNormals(); }
  return g;
};
let HULL: THREE.BufferGeometry | null = null;

/** a dhow into batch b; m = placement matrix. sail: lateen sail set (else the yard lies furled) */
export const dhow = (b: Batch, M: Mats, m: THREE.Matrix4, o: { sail?: boolean; oars?: boolean; dark?: boolean } = {}) => {
  HULL ??= hullGeo();
  const add = (g: THREE.BufferGeometry, mat: THREE.Material, l?: THREE.Matrix4) => b.add(g, mat, l ? m.clone().multiply(l) : m);
  add(HULL, o.dark ? M.hullDark : M.hull);
  // pale lime anti-fouling band under the waterline + a dark wale strip along the sheer
  add(deckGeo(DECK, -0.97, 0.95), M.deck);
  // raised stern deck (poop) in slices that follow the hull
  for (let x = -9.4; x < -5.6; x += 0.4) {
    const u = (x + 0.2) / (L / 2), w = halfW(u) * 0.96;
    add(boxGeo(V(x, DECK, -w), V(x + 0.42, POOP, w)), M.deck);
  }
  add(boxGeo(V(-5.65, DECK, -halfW(-0.56) * 0.96), V(-5.5, POOP, halfW(-0.56) * 0.96)), M.wood);
  // stem post and stern post
  add(beamBetween(V(L / 2 - 0.6, 0.2, 0), V(L / 2 + 1.6, sheer(1) + 1.1, 0), 0.28), M.darkWood);
  add(beamBetween(V(-L / 2 + 0.3, -0.6, 0), V(-L / 2 - 0.2, sheer(-1) + 0.4, 0), 0.3), M.darkWood);
  add(boxGeo(V(-L / 2 - 0.6, -1.0, -0.08), V(-L / 2 + 0.2, 1.2, 0.08)), M.darkWood); // rudder
  // gunwale cap (a rail on both sides)
  for (const s of [-1, 1]) for (let i = 0; i < 24; i++) {
    const u0 = -0.96 + (i * 1.9) / 24, u1 = u0 + 1.9 / 24;
    add(beamBetween(V((u0 * L) / 2, sheer(u0) + 0.04, s * halfW(u0)), V((u1 * L) / 2, sheer(u1) + 0.04, s * halfW(u1)), 0.14), M.darkWood);
  }
  // mast (raked forward) + yard
  const mb = V(2.2, DECK, 0), mt = V(3.4, DECK + 13, 0);
  add(poleBetween(mb, mt, 0.22, 0.14), M.wood);
  if (o.sail) {
    const y0 = V(-6.5, DECK + 4.0, 0.3), y1 = V(11.5, DECK + 15.5, 0.3), foot = V(-4.8, DECK + 0.9, 0.35);
    add(poleBetween(y0, y1, 0.12, 0.08), M.wood);
    const g = new THREE.BufferGeometry(), belly = V(1.5, DECK + 6.5, 1.6);
    const P = [y0, y1, foot, belly];
    g.setAttribute("position", new THREE.Float32BufferAttribute([...P[0].toArray(), ...P[3].toArray(), ...P[1].toArray(), ...P[0].toArray(), ...P[2].toArray(), ...P[3].toArray(), ...P[3].toArray(), ...P[2].toArray(), ...P[1].toArray()], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 1, 0.5, 0.5, 1, 1, 0, 1, 0, 0, 0.5, 0.5, 0.5, 0.5, 0, 0, 1, 1], 2));
    g.computeVertexNormals();
    add(g, M.sail);
    add(poleBetween(foot, V(-6.8, sheer(-0.68), 0.2), 0.03), M.rope);
  } else {
    // yard lowered along the deck, sail furled on it
    const y0 = V(-6, DECK + 3.0, 0.9), y1 = V(9.5, DECK + 4.4, 0.9);
    add(poleBetween(y0, y1, 0.12, 0.09), M.wood);
    add(poleBetween(V(-3.5, DECK + 3.32, 0.9), V(6, DECK + 4.18, 0.9), 0.3, 0.26, 10), M.sail);
    add(poleBetween(V(-6, DECK + 3.0, 0.9), V(-6.4, DECK + 0.2, 0.9), 0.08), M.wood); // crutch
  }
  // stays
  add(poleBetween(mt, V(L / 2 + 1.4, sheer(1) + 1.0, 0), 0.03), M.rope);
  for (const s of [-1, 1]) add(poleBetween(V(3.2, DECK + 11, 0), V(0.5, sheer(0.05) + 0.05, s * halfW(0.05)), 0.025), M.rope);
  if (o.oars) for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
    // shipped oars: blades up, looms resting on the gunwale (pearling dhows carried a long row of them)
    const x = -3.8 + k * 1.35, u = (2 * x) / L, w = halfW(u), y = sheer(u);
    add(poleBetween(V(x - 0.3, y + 0.05, s * (w - 1.8)), V(x + 0.4, y + 1.4, s * (w + 2.6)), 0.05), M.wood);
    add(boxGeo(V(-0.09, -0.5, -0.03), V(0.09, 0.5, 0.03)), M.wood, new THREE.Matrix4().compose(V(x + 0.45, y + 1.55, s * (w + 2.9)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-s * 1.1, 0, 0)), V(1, 1, 1)));
  }
  // water jars + coiled ropes + diving stones on deck
  for (let k = 0; k < 4; k++) add(new THREE.SphereGeometry(0.32, 10, 8), M.mud2, T4(-4.6 + k * 0.7, DECK + 0.3, -1.6 + (k % 2) * 0.3));
  for (let k = 0; k < 5; k++) add(new THREE.TorusGeometry(0.28, 0.07, 6, 14).rotateX(Math.PI / 2), M.rope, T4(4.5 + k * 0.75, DECK + 0.07, 1.7));
  for (let k = 0; k < 5; k++) add(new THREE.DodecahedronGeometry(0.17), M.rock, T4(4.5 + k * 0.75, DECK + 0.15, 1.15));
};

// ---------------- Kuwait town ----------------
/** mud house: walls, parapet with small merlons, wooden drain spouts, door, shutters */
export const mudHouse = (b: Batch, M: Mats, x: number, z: number, w: number, d: number, h: number, i: number, y0: number, yaw = 0) => {
  const m = T4(x, y0, z, yaw), mat = [M.mud, M.mud2, M.mud3][i % 3];
  const add = (g: THREE.BufferGeometry, mt: THREE.Material) => b.add(g, mt, m);
  add(boxGeo(V(-w / 2, -0.3, -d / 2), V(w / 2, h, d / 2), 2.2), mat);
  add(boxGeo(V(-w / 2 - 0.05, -0.3, -d / 2 - 0.05), V(w / 2 + 0.05, 0.4, d / 2 + 0.05), 2.2), mat); // plinth
  // parapet ring + merlons
  for (const [a, c] of [[V(-w / 2, h, -d / 2), V(w / 2, h + 0.45, -d / 2 + 0.25)], [V(-w / 2, h, d / 2 - 0.25), V(w / 2, h + 0.45, d / 2)],
    [V(-w / 2, h, -d / 2), V(-w / 2 + 0.25, h + 0.45, d / 2)], [V(w / 2 - 0.25, h, -d / 2), V(w / 2, h + 0.45, d / 2)]] as const) add(boxGeo(a, c, 2.2), mat);
  for (let k = 0; k < Math.floor(w / 0.9); k++) {
    const xx = -w / 2 + 0.45 + k * 0.9;
    add(boxGeo(V(xx - 0.15, h + 0.45, -d / 2), V(xx + 0.15, h + 0.75, -d / 2 + 0.25)), mat);
  }
  // drain spouts on the front
  for (let k = 0; k < 2; k++) add(boxGeo(V(-w / 2 + w * (0.25 + 0.5 * k) - 0.08, h - 0.2, -d / 2 - 0.7), V(-w / 2 + w * (0.25 + 0.5 * k) + 0.08, h - 0.05, -d / 2 + 0.1)), M.darkWood);
  // roof beam ends (danchal) poking out under the parapet
  for (let k = 0; k < Math.floor(w / 0.6); k++) { const xx = -w / 2 + 0.3 + k * 0.6; add(boxGeo(V(xx - 0.06, h - 0.45, -d / 2 - 0.18), V(xx + 0.06, h - 0.33, -d / 2)), M.darkWood); }
  // door and shutters on the front
  const dx = (rnd(i, 1) - 0.5) * (w - 2.2);
  add(boxGeo(V(dx - 0.62, 0.3, -d / 2 - 0.06), V(dx + 0.62, 2.3, -d / 2 + 0.02)), M.door);
  add(boxGeo(V(dx - 0.8, 2.3, -d / 2 - 0.1), V(dx + 0.8, 2.48, -d / 2 + 0.02)), M.darkWood);
  for (const s of [-1, 1]) {
    const wx = dx + s * (1.5 + rnd(i, 2)), wy = h > 4.2 ? h - 1.4 : 1.4;
    if (Math.abs(wx) < w / 2 - 0.6) add(boxGeo(V(wx - 0.38, wy, -d / 2 - 0.06), V(wx + 0.38, wy + 0.85, -d / 2 + 0.02)), M.shutter);
  }
};

export const minaret = (b: Batch, M: Mats, x: number, z: number, y0: number) => {
  b.add(new THREE.CylinderGeometry(1.0, 1.35, 15, 12), M.mud3, T4(x, y0 + 7.5, z));
  b.add(new THREE.CylinderGeometry(1.75, 1.35, 0.6, 12), M.mud3, T4(x, y0 + 15.2, z));
  b.add(new THREE.CylinderGeometry(0.75, 0.9, 3.0, 12), M.mud3, T4(x, y0 + 17, z));
  b.add(new THREE.ConeGeometry(0.85, 1.6, 12), M.mud2, T4(x, y0 + 19.3, z));
  // prayer hall + low dome beside it
  b.add(boxGeo(V(x + 1.2, y0 - 0.3, z - 6), V(x + 13, y0 + 5.2, z + 6), 2.2), M.mud3);
  b.add(new THREE.SphereGeometry(3.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.dome, T4(x + 7, y0 + 5.2, z));
};

export const palm = (b: Batch, M: Mats, x: number, z: number, y0: number, h: number, i: number) => {
  const lean = (rnd(i, 3) - 0.5) * 0.25, lz = (rnd(i, 4) - 0.5) * 0.25;
  let prev = V(x, y0, z);
  for (let k = 1; k <= 6; k++) {
    const t = k / 6, p = V(x + lean * h * t * t, y0 + h * t, z + lz * h * t * t);
    b.add(poleBetween(prev, p, 0.24 - 0.04 * t, 0.22 - 0.04 * t, 7), M.palmTrunk);
    b.add(new THREE.TorusGeometry(0.22 - 0.04 * t, 0.04, 4, 8).rotateX(Math.PI / 2), M.palmTrunk, T4(p.x, p.y - 0.05, p.z));
    prev = p;
  }
  // fronds: drooping strips
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2 + rnd(i, k), len = 3.2 + rnd(i, k + 20) * 1.0, pts: number[] = [], uvs: number[] = [], idx: number[] = [];
    const ca = Math.cos(a), sa = Math.sin(a), N = 8;
    for (let j = 0; j <= N; j++) {
      const t = j / N, r = len * t, y = 0.9 * t - 1.9 * t * t * (0.6 + rnd(i, k + 40) * 0.6), wdt = 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05));
      pts.push(prev.x + ca * r - sa * wdt, prev.y + y, prev.z + sa * r + ca * wdt, prev.x + ca * r + sa * wdt, prev.y + y + 0.05, prev.z + sa * r - ca * wdt);
      uvs.push(t, 0, t, 1);
      if (j < N) { const q = j * 2; idx.push(q, q + 1, q + 3, q, q + 3, q + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx); g.computeVertexNormals();
    b.add(g, k % 2 ? M.frond : M.frondDark);
  }
};

// ---------------- Japan ----------------
export const pine = (b: Batch, M: Mats, x: number, z: number, y0: number, h: number, i: number) => {
  const tx = x + (rnd(i, 5) - 0.5) * 1.2;
  b.add(poleBetween(V(x, y0, z), V(tx, y0 + h * 0.75, z), 0.22, 0.12, 7), M.bark);
  for (let k = 0; k < 3; k++) {
    const t = 0.45 + k * 0.2, r = h * (0.34 - k * 0.08);
    const c = new THREE.SphereGeometry(r, 10, 6); c.scale(1, 0.32, 1);
    b.add(c, M.pine, T4(tx + (rnd(i, k + 7) - 0.5) * 1.5, y0 + h * t, z + (rnd(i, k + 9) - 0.5) * 1.2));
  }
};
export const torii = (b: Batch, M: Mats, x: number, z: number, y0: number, s = 1, yaw = 0) => {
  const m = T4(x, y0, z, yaw, s);
  for (const sx of [-1.6, 1.6]) b.add(new THREE.CylinderGeometry(0.2, 0.24, 5, 12), M.torii, m.clone().multiply(T4(sx, 2.5, 0)));
  b.add(boxGeo(V(-2.3, 3.8, -0.15), V(2.3, 4.15, 0.15)), M.torii, m);
  b.add(boxGeo(V(-2.9, 4.6, -0.22), V(2.9, 4.95, 0.22)), M.torii, m);
  b.add(boxGeo(V(-3.1, 4.95, -0.28), V(3.1, 5.25, 0.28)), M.black, m);
  b.add(boxGeo(V(-0.15, 4.15, -0.12), V(0.15, 4.6, 0.12)), M.torii, m);
};
export const jHouse = (b: Batch, M: Mats, x: number, z: number, y0: number, w: number, d: number, yaw = 0) => {
  const m = T4(x, y0, z, yaw), add = (g: THREE.BufferGeometry, mt: THREE.Material) => b.add(g, mt, m);
  add(boxGeo(V(-w / 2, 0, -d / 2), V(w / 2, 1.2, d / 2), 2), M.darkWood);
  add(boxGeo(V(-w / 2 + 0.02, 1.2, -d / 2 + 0.02), V(w / 2 - 0.02, 3.0, d / 2 - 0.02), 2), M.plaster);
  for (let k = 0; k <= Math.floor(w / 1.2); k++) add(boxGeo(V(-w / 2 + k * 1.2 - 0.08, 0, -d / 2 - 0.06), V(-w / 2 + k * 1.2 + 0.08, 3.0, -d / 2 + 0.02)), M.darkWood);
  // hip-gable roof: two sloped quads + end triangles via a scaled prism
  const roof = new THREE.CylinderGeometry(0.01, 1, 1, 4, 1); roof.rotateY(Math.PI / 4);
  const rm = new THREE.Matrix4().compose(V(0, 3.0 + 1.1, 0), new THREE.Quaternion(), V((w / 2 + 0.9) * 1.42, 2.2, (d / 2 + 0.9) * 1.42));
  b.add(roof, M.kawara, m.clone().multiply(rm));
};
/** a 6 x 6 m bamboo raft with floats; baskets of oysters hang under it (tops showing) */
export const raft = (b: Batch, M: Mats, x: number, z: number, y: number, i: number) => {
  for (let k = 0; k <= 4; k++) {
    b.add(poleBetween(V(x - 3.2, y, z - 3 + k * 1.5), V(x + 3.2, y, z - 3 + k * 1.5), 0.07, 0.07, 6), M.bamboo);
    b.add(poleBetween(V(x - 3 + k * 1.5, y + 0.12, z - 3.2), V(x - 3 + k * 1.5, y + 0.12, z + 3.2), 0.07, 0.07, 6), M.bamboo);
  }
  for (const [fx, fz] of [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, 0]]) b.add(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 10).rotateZ(Math.PI / 2), M.float, T4(x + fx, y - 0.2, z + fz));
  for (let k = 0; k < 6; k++) {
    const bx = x - 2.25 + (k % 3) * 2.25, bz = z - 1.5 + Math.floor(k / 3) * 3;
    b.add(boxGeo(V(bx - 0.35, y - 0.6, bz - 0.35), V(bx + 0.35, y + 0.05, bz + 0.35)), M.basket);
    if ((i + k) % 2) b.add(boxGeo(V(bx - 0.35, y + 0.2, bz - 0.35), V(bx + 0.35, y + 0.65, bz + 0.35)), M.basket); // a basket pulled up
  }
};
export const walkway = (b: Batch, M: Mats, x: number, z0: number, z1: number, y: number) => {
  b.add(boxGeo(V(x - 1.1, y - 0.1, z0), V(x + 1.1, y, z1), 1.5), M.deck);
  for (let z = z0; z <= z1; z += 3) for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.12, 0.12, 3, 8), M.darkWood, T4(x + s * 1.05, y - 1.4, z));
};

// ---------------- desert ----------------
/** displaced dune field (size x size m, centred at cx, cz), flat within `flat` m of (fx, fz) */
export const dunes = (b: Batch, M: Mats, cx: number, cz: number, y0: number, size: number, seed: number, flat?: [number, number, number]) => {
  const N = 90, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const hAt = (x: number, z: number) => {
    let h = 0;
    for (let k = 0; k < 7; k++) {
      const a = rnd(seed, k) * Math.PI, f = 0.012 + 0.02 * rnd(seed, k + 10), ph = rnd(seed, k + 20) * 7;
      const s = Math.sin((x * Math.cos(a) + z * Math.sin(a)) * f + ph);
      h += (1.0 + 1.6 * rnd(seed, k + 30)) * (0.5 + 0.5 * s) ** 2.2;
    }
    const r = Math.hypot(x, z) / (size / 2);
    h *= Math.min(1, r * 3) * Math.max(0, 1 - (r - 0.7) / 0.3);
    if (flat) { const d = Math.hypot(x + cx - flat[0], z + cz - flat[1]); h *= Math.min(1, Math.max(0, (d - flat[2]) / 18)); }
    return h;
  };
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = -size / 2 + (size * i) / N, z = -size / 2 + (size * j) / N;
    pos.push(cx + x, y0 + hAt(x, z) - 0.05, cz + z); uv.push(x / 9, z / 9);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, c = a + N + 1; idx.push(a, c, c + 1, a, c + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  b.add(g, M.dune);
  return hAt;
};
/** Burgan No. 1: tapering lattice derrick, crown block, floor, shed, tents, drums */
export const derrick = (b: Batch, M: Mats, x: number, y0: number, z: number) => {
  const H = 24, B0 = 3.6, B1 = 0.75, at = (t: number, sx: number, sz: number) => V(x + sx * (B0 + (B1 - B0) * t), y0 + 1.2 + H * t, z + sz * (B0 + (B1 - B0) * t));
  const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [sx, sz] of corners) b.add(beamBetween(at(0, sx, sz), at(1, sx, sz), 0.22), M.steel);
  const levels = 8;
  for (let k = 0; k <= levels; k++) {
    const t = k / levels, t2 = (k + 1) / levels;
    for (let c = 0; c < 4; c++) {
      const [ax, az] = corners[c], [bx, bz] = corners[(c + 1) % 4];
      b.add(beamBetween(at(t, ax, az), at(t, bx, bz), 0.13), M.steel);
      if (k < levels) b.add(beamBetween(at(t, ax, az), at(t2, bx, bz), 0.08), M.steel);
    }
  }
  b.add(boxGeo(V(x - 1.1, y0 + 1.2 + H, z - 1.1), V(x + 1.1, y0 + 2.4 + H, z + 1.1)), M.darkWood);
  b.add(boxGeo(V(x - 5, y0, z - 5), V(x + 5, y0 + 1.2, z + 5), 2), M.deck);
  for (const [sx, sz] of corners) b.add(boxGeo(V(x + sx * 4.6 - 0.3, y0 - 0.5, z + sz * 4.6 - 0.3), V(x + sx * 4.6 + 0.3, y0 + 1.25, z + sz * 4.6 + 0.3)), M.darkWood);
  // wellhead + pipes
  b.add(new THREE.CylinderGeometry(0.35, 0.45, 1.6, 12), M.black, T4(x, y0 + 2.0, z));
  b.add(poleBetween(V(x + 0.4, y0 + 1.5, z), V(x + 30, y0 + 0.3, z + 6), 0.16), M.black);
  // engine shed
  b.add(boxGeo(V(x + 8, y0, z + 2), V(x + 14, y0 + 3.2, z + 8), 2), M.wood);
  b.add(boxGeo(V(x + 7.6, y0 + 3.2, z + 1.6), V(x + 14.4, y0 + 3.45, z + 8.4)), M.steel);
  // tents
  for (const [tx, tz, s] of [[-14, 10, 1], [-20, 4, 0.8], [16, -12, 0.9]] as const) {
    const g = new THREE.CylinderGeometry(0.01, 2.6 * s, 2.8 * s, 3, 1); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI);
    b.add(g, M.tent, T4(x + tx, y0 + 1.25 * s, z + tz, 0.4));
  }
  for (let k = 0; k < 7; k++) b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 12), k % 3 ? M.drumRed : M.drumBlue, T4(x - 7 - (k % 4) * 0.7, y0 + 0.45, z - 6 + Math.floor(k / 4) * 0.7));
};
