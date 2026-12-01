// The whole film as one three.js scene: sky, the Gulf (one sea plane, seen from above and from below), the Kuwait
// seafront (mud town, minaret, palms, the laid-up fleet on the sif), the pearling dhow at sea with the oyster bank
// under it, Mikimoto's bay, the dunes and Burgan No. 1. update(id, f, camera) poses everything for shot `id` at f.
import * as THREE from "three";
import { Batch, V, lam, boxGeo, poleBetween, T4 } from "./geo";
import { ctex, rep, waterNear, waterFar, cloudHD, grassHD } from "./paint";
import { LIGHTS, LOOK, LightPreset, LightName } from "./lights";
import { TONE, CHAR, LFB, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { mats, dhow, mudHouse, minaret, palm, pine, torii, jHouse, raft, walkway, dunes, derrick, Mats } from "./props";
import { sandHD } from "./tex";
import { FPS, SHOTS, ShotDef, camAt, LAND, SEA_Z, BED, JP, RAFT_Y, DUNES, BG, DIVER_UW, diverY, sailZ, SAIL_X, AT, add } from "./story";

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
/** per-shot sun (camera-relative az/el in degrees) where the preset would light the faces badly */
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 120, el: 40 }, 2: { az: 130 }, 4: { az: 115, el: 42 }, 5: { az: 110 }, 6: { az: 125 }, 7: { az: 120 }, 8: { az: 125, el: 40 },
  9: { az: 8, el: 7 }, 10: { az: 70, el: 24 }, 11: { az: 130, el: 40 }, 12: { az: 20, el: 9 },
};

/** horizontal quad at y over x0..x1, z0..z1 */
const quadUp = (x0: number, x1: number, z0: number, z1: number, y: number, u: number, v: number) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
};
/** sloping beach strip from (y0 at z0) to (y1 at z1) over x0..x1 */
const slope = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, u: number, v: number) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y1, z1, x1, y1, z1, x1, y0, z0, x0, y1, z1, x1, y0, z0, x0, y0, z0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  g.computeVertexNormals();
  return g;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private WU: Record<string, THREE.IUniform>;
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private boom = new THREE.Group();
  private rope: THREE.Mesh; private stone: THREE.Mesh;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor() {
    const R = this.root, M = mats();
    // ---- sky + light ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(abs(normalize(vP).y), 0.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      m.layers.set(NOINK); m.frustumCulled = false;
      this.clouds.push(m); R.add(m);
    }

    const b = new Batch();
    this.buildKuwait(b, M);
    this.buildSea(b, M);
    this.buildJapan(b, M);
    this.buildDesert(b, M);
    b.build(R);

    // the boom under sail (shot 5): its own group, moved per frame
    const bb = new Batch();
    dhow(bb, M, T4(0, 0, 0, Math.PI / 2), { sail: true, oars: false, dark: true });
    bb.build(this.boom);
    R.add(this.boom);
    // the diver's rope and stone (shot 3)
    this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 6).translate(0, 0.5, 0), M.rope);
    this.stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22), M.rock);
    this.stone.scale.set(1.2, 0.8, 1);
    for (const m of [this.rope, this.stone]) { m.castShadow = true; m.receiveShadow = true; R.add(m); }

    // ---- the sea: one plane, river shader from the template (depression-angle gradient + drifting marks) ----
    const wNear = waterNear(), wFar = waterFar();
    for (const t of [wNear, wFar]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 16; t.needsUpdate = true; }
    this.WU = {
      wNearC: { value: new THREE.Color() }, wMidC: { value: new THREE.Color() }, wFarC: { value: new THREE.Color() },
      wCrest: { value: new THREE.Color() }, wTrough: { value: new THREE.Color() }, wGlint: { value: new THREE.Color() },
      wShade: { value: new THREE.Vector3(0.5, 0.56, 0.72) }, wNearTex: { value: wNear }, wFarTex: { value: wFar }, wTime: { value: 0 },
    };
    const waterM = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    waterM.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.WU);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", WATER_DECL)
        .replace("#include <map_fragment>", WATER_COL)
        .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  reflectedLight.directDiffuse = diffuseColor.rgb * mix(wShade, vec3(1.0), sunVis);\n  reflectedLight.indirectDiffuse = vec3(0.0);");
    };
    waterM.customProgramCacheKey = () => "sea1";
    const wm = new THREE.Mesh(quadUp(-3000, 3000, -3000, 3000, 0, 1, 1), waterM);
    wm.receiveShadow = true; wm.frustumCulled = false;
    R.add(wm);
  }

  private buildKuwait(b: Batch, M: Mats) {
    // land (the sand), the beach slope into the sea, wet sand band
    b.add(quadUp(-1500, 1450, 2, 1500, LAND, 750, 375), M.sand);
    b.add(slope(-1500, 1450, -14, 2, -1.2, LAND, 750, 8), M.wetSand);
    // the town: rows of mud houses behind the sif, lanes between them
    let i = 0;
    for (let row = 0; row < 5; row++) {
      let x = -95 + (row % 2) * 4;
      while (x < 95) {
        const w = 5 + ((i * 7) % 5), d = 6 + ((i * 3) % 4), h = 3.4 + ((i * 5) % 4) * 0.55 + (row > 2 ? 0.6 : 0);
        const z = 21 + row * 11 + ((i * 13) % 3);
        if (!(row === 0 && Math.abs(x + 8) < 6)) mudHouse(b, M, x + w / 2, z, w, d, h, i, LAND);
        x += w + 1.4 + ((i * 11) % 3) * 0.8 + (i % 5 === 0 ? 3 : 0);
        i++;
      }
    }
    minaret(b, M, 14, 36, LAND);
    // the sea wall / sif edge: low coral-stone wall with gaps
    for (let x = -100; x < 100; x += 14) b.add(boxGeo(V(x, LAND - 0.2, 15), V(x + 10, LAND + 0.8, 15.8), 2.2), M.mud2);
    for (let k = 0; k < 14; k++) palm(b, M, -70 + k * 11 + ((k * 7) % 5), 17.5 + ((k * 5) % 4), LAND, 7 + ((k * 3) % 4), k);
    // the laid-up fleet on the shore (sif): hulls resting on the sand, propped, slightly heeled
    for (let k = 0; k < 7; k++) {
      const x = -36 + k * 11.5, z = 5.5 + (k % 2) * 2.2, roll = (k % 2 ? 1 : -1) * 0.12;
      const m = new THREE.Matrix4().compose(V(x, LAND + 0.95, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(roll, 0.25 + (k % 3) * 0.12, 0)), V(0.85, 0.85, 0.85));
      if (k !== 3) dhow(b, M, m, { oars: false });
      if (k !== 3) for (const s of [-1, 1]) b.add(poleBetween(V(x, LAND, z + s * 2.9), V(x, LAND + 1.6, z + s * 1.9), 0.07), M.wood);
    }
    // the tawash's mat by the sea wall + a small reed shade
    const tw = AT.tawashShore;
    b.add(boxGeo(V(tw[0] - 1.3, LAND, tw[2] - 1.0), V(tw[0] + 1.3, LAND + 0.03, tw[2] + 1.0)), M.rug);
    for (const [sx, sz] of [[-1.4, -1.1], [1.4, -1.1], [-1.4, 1.2], [1.4, 1.2]]) b.add(poleBetween(V(tw[0] + sx, LAND, tw[2] + sz), V(tw[0] + sx, LAND + 2.5, tw[2] + sz), 0.06), M.wood);
    b.add(boxGeo(V(tw[0] - 1.6, LAND + 2.5, tw[2] - 1.3), V(tw[0] + 1.6, LAND + 2.6, tw[2] + 1.4)), M.reed);
    b.add(new THREE.BoxGeometry(0.5, 0.35, 0.4), M.darkWood, T4(tw[0] + 0.7, LAND + 0.2, tw[2] + 0.5)); // pearl chest
  }

  private buildSea(b: Batch, M: Mats) {
    // the pearling dhow at anchor + two more boats on the bank
    dhow(b, M, T4(0, 0, SEA_Z));
    dhow(b, M, T4(-60, 0, SEA_Z - 70, 0.5, 0.95), { dark: true });
    dhow(b, M, T4(70, 0, SEA_Z - 120, -0.3, 0.95));
    // the oyster bank under it
    b.add(quadUp(-80, 80, SEA_Z - 80, SEA_Z + 80, BED, 16, 16), M.seabed);
    for (let k = 0; k < 160; k++) {
      const x = DIVER_UW[0] + ((k * 37) % 23) - 11, z = DIVER_UW[2] + ((k * 53) % 17) - 8.5;
      const g = new THREE.SphereGeometry(0.16 + ((k * 7) % 5) * 0.03, 8, 5); g.scale(1.3, 0.45, 1);
      b.add(g, M.oyster, T4(x, BED + 0.06, z, k));
    }
    for (let k = 0; k < 18; k++) {
      const g = new THREE.DodecahedronGeometry(0.5 + ((k * 3) % 5) * 0.25); g.scale(1.4, 0.6, 1.1);
      b.add(g, M.rock, T4(DIVER_UW[0] - 14 + ((k * 31) % 28), BED, DIVER_UW[2] - 12 + ((k * 17) % 22), k));
    }
  }

  private buildJapan(b: Batch, M: Mats) {
    const [jx, , jz] = JP;
    b.add(quadUp(jx - 300, jx + 300, jz + 10, jz + 400, 0.55, 150, 100), M.grass);
    b.add(slope(jx - 300, jx + 300, jz - 2, jz + 10, -1, 0.55, 150, 3), lam("jpSand", () => ({ map: sandHD("jp", "#d9c9a2", false) })));
    // hills: the green islands of the bay
    for (const [dx, dz, r, h, far] of [[-60, 120, 70, 38, 0], [40, 160, 90, 52, 0], [140, 110, 60, 30, 0], [-160, 90, 70, 34, 1], [10, 300, 160, 90, 1], [-90, -170, 60, 24, 1], [120, -210, 70, 30, 1]] as const) {
      const g = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(r, h, r * 0.8);
      b.add(g, far ? M.hillFar : M.hill, T4(jx + dx, 0, jz + dz));
    }
    for (let k = 0; k < 40; k++) pine(b, M, jx - 90 + ((k * 37) % 180), jz + 14 + ((k * 23) % 40), 0.55, 6 + ((k * 3) % 5), k);
    torii(b, M, jx + 18, jz + 4, -0.2, 1.1);
    jHouse(b, M, jx - 14, jz + 22, 0.55, 9, 6);
    jHouse(b, M, jx + 6, jz + 28, 0.55, 7, 5, 0.2);
    // pearl rafts in rows, a plank walkway out to them
    let i = 0;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) raft(b, M, jx - 9 + c * 6.8 + (c > 1 ? 1.2 : 0), jz - 14 - r * 8, RAFT_Y - 0.1, i++);
    walkway(b, M, jx, jz - 2, jz - 22, RAFT_Y);
  }

  private buildDesert(b: Batch, M: Mats) {
    dunes(b, M, DUNES[0], DUNES[2] + 30, LAND, 260, 3, [DUNES[0], DUNES[2] + 15, 7]);
    dunes(b, M, BG[0], BG[2], LAND, 420, 7, [BG[0], BG[2], 34]);
    derrick(b, M, BG[0], LAND, BG[2]);
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], ln: LightName = s.light, L = LIGHTS[ln];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.15; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig ----
    const K = LOOK[ln], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (ln === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, sun disc, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = ln === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60, w = 130 + (i % 4) * 30;
      m.position.set(cam.position.x + Math.cos(a) * d, 120 + (i % 4) * 38, cam.position.z + Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      m.visible = ln !== "under";
      mat.map = this.cloudMaps[ln === "golden" ? "golden" : "day"][i % 4];
    }
    // ---- sea colours ----
    const W = this.WU, wc = K.water;
    untone(wc.near, W.wNearC.value); untone(wc.mid, W.wMidC.value); untone(wc.far, W.wFarC.value);
    untone(wc.crest, W.wCrest.value); untone(wc.trough, W.wTrough.value); untone(wc.glint, W.wGlint.value);
    W.wShade.value.set(...wc.shade); W.wTime.value = t;
    // ---- moving pieces ----
    this.boom.visible = id === 5;
    this.boom.position.set(SAIL_X, 0.15 * Math.sin(t * 1.3), sailZ(f));
    this.boom.rotation.set(0.02 * Math.sin(t * 1.1), 0, 0.03 * Math.sin(t * 0.9));
    const showRope = id === 3 || id === 4 || id === 1 || id === 5;
    const dy = id === 3 ? diverY(f) : BED + 0.55;
    this.stone.visible = this.rope.visible = showRope;
    this.stone.position.set(DIVER_UW[0], dy - 0.12, DIVER_UW[2] - 0.12);
    this.rope.position.set(DIVER_UW[0], dy - 0.1, DIVER_UW[2] - 0.2);
    this.rope.scale.set(1, Math.max(0.1, 2.9 - dy), 1);
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, f, { pos: cam.position, right });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e3 of fused) e3.bind();
    return focus;
  }
}

const WATER_DECL = `#include <common>
varying vec3 vWP;
uniform vec3 wNearC, wMidC, wFarC, wCrest, wTrough, wGlint, wShade;
uniform sampler2D wNearTex, wFarTex;
uniform float wTime;`;
// seen from below (camera under the surface) the same colours read as the bright rippled ceiling: the depression
// angle uses |dy|, so looking straight up gives the near (bright) colour and grazing views fade to the far one
const WATER_COL = `
  vec3 wV = vWP - cameraPosition;
  float wd = length(wV);
  float wDep = asin(clamp(abs(wV.y) / wd, 0.0, 1.0));
  float wf = 1.0 - smoothstep(0.0, 0.42, wDep);
  vec3 wc = mix(mix(wNearC, wMidC, smoothstep(0.0, 0.55, wf)), wFarC, smoothstep(0.55, 1.0, wf));
  vec2 wp = vWP.xz + vec2(0.25 * wTime, 0.12 * wTime);
  vec4 mk = mix(texture2D(wNearTex, wp / 8.0), texture2D(wFarTex, wp / 40.0 + 0.37), smoothstep(25.0, 90.0, wd));
  wc = mix(wc, wTrough, mk.g * 0.6);
  wc = mix(wc, wCrest, mk.r * 0.45);
  wc = mix(wc, wGlint, mk.b * (0.2 + 0.35 * wf));
  diffuseColor.rgb = wc;`;
// silence unused-import lint for helpers kept for tuning
void rep; void grassHD; void add; void LAND;
