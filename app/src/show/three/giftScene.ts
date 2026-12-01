import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * Adegan 3D "Kado kejutan" (Three.js di atas WebGL).
 * Semua bentuk dibuat dari kode (tanpa file 3D), warna mengikuti palet objek.
 * Timeline dikendalikan dari luar lewat update(p, t): p = 0..1 progres undian, t = detik berjalan.
 *
 * 1. Kado jatuh & memantul   2. Bergoyang makin kencang   3. MELEDAK TERBUKA:
 *    tutup terlempar tinggi, dinding kotak mekar ke luar seperti kelopak (melengkung),
 *    kilatan cahaya + sinar memancar, kado mini / hati / pita emas menyembur lalu melayang,
 *    hujan confetti foil.
 */
export type GiftOptions = { box: string; ribbon: string; glow: string; accent?: string; hemat: boolean };

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const easeOutBack = (x: number, s = 2.2) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
function bounce(x: number) {
  const n = 7.5625, d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
}
// Angka acak yang tetap (sama di jendela LED & pratinjau).
const rnd = (i: number, k: number) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function gradTex(stops: [number, string][], w: number, h: number, radial = false) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const gr = radial ? g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2) : g.createLinearGradient(0, h, 0, 0);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  return new THREE.CanvasTexture(c);
}

export function createGiftScene(canvas: HTMLCanvasElement, o: GiftOptions) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !o.hemat, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, o.hemat ? 1 : 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 2.2, 11);

  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(4, 7, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(new THREE.Color(o.glow), 2.5);
  rim.position.set(-5, 3, -4);
  scene.add(rim);

  // ---------- Bahan ----------
  const boxMat = new THREE.MeshPhysicalMaterial({ color: o.box, roughness: 0.32, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.18, side: THREE.DoubleSide });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: o.ribbon, metalness: 1, roughness: 0.22, side: THREE.DoubleSide });
  const insideMat = new THREE.MeshBasicMaterial({ color: o.glow });
  const accent = o.accent ?? o.glow;

  // ---------- Kotak kado: alas + 4 dinding berengsel (2 ruas supaya bisa "melengkung" saat mekar) ----------
  const gift = new THREE.Group();
  scene.add(gift);
  const W = 2.2, H = 1.7, T = 0.09, HALF = H / 2;
  const floor = new THREE.Mesh(new RoundedBoxGeometry(W, T, W, 2, 0.04), boxMat);
  floor.position.y = T / 2;
  gift.add(floor);
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.15, W - 0.15), insideMat);
  inside.rotation.x = -Math.PI / 2;
  inside.position.y = T + 0.01;
  gift.add(inside);

  type Wall = { hinge: THREE.Group; upper: THREE.Group; axis: "x" | "z"; sign: number };
  const walls: Wall[] = [];
  const wallPiece = (parent: THREE.Object3D, y: number) => {
    // Kotak biasa (bukan bersudut bulat) supaya sambungan dua ruas tidak terlihat saat tertutup.
    const m = new THREE.Mesh(new THREE.BoxGeometry(W, HALF + 0.01, T), boxMat);
    m.position.y = y + HALF / 2;
    parent.add(m);
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.36, HALF + 0.005, T + 0.03), ribbonMat); // pita vertikal di dinding
    r.position.y = y + HALF / 2;
    parent.add(r);
  };
  // [posisi engsel, sumbu putar, arah putar supaya mekar ke luar, rotasi dinding]
  const defs: [THREE.Vector3, "x" | "z", number, number][] = [
    [new THREE.Vector3(0, 0, W / 2 - T / 2), "x", 1, 0],
    [new THREE.Vector3(0, 0, -W / 2 + T / 2), "x", -1, 0],
    [new THREE.Vector3(W / 2 - T / 2, 0, 0), "z", -1, Math.PI / 2],
    [new THREE.Vector3(-W / 2 + T / 2, 0, 0), "z", 1, Math.PI / 2],
  ];
  defs.forEach(([p, axis, sign, rotY]) => {
    const hinge = new THREE.Group();
    hinge.position.copy(p);
    gift.add(hinge);
    const body = new THREE.Group(); // memutar dinding samping supaya sejajar sisinya
    body.rotation.y = rotY;
    hinge.add(body);
    wallPiece(body, 0);
    const upper = new THREE.Group();
    upper.position.y = HALF;
    body.add(upper);
    wallPiece(upper, 0);
    walls.push({ hinge, upper, axis, sign });
  });

  // Tutup + pita + simpul
  const lid = new THREE.Group();
  lid.position.y = H;
  gift.add(lid);
  const lidMesh = new THREE.Mesh(new RoundedBoxGeometry(W + 0.2, 0.42, W + 0.2, 4, 0.1), boxMat);
  lidMesh.position.y = 0.21;
  lid.add(lidMesh);
  const band = (w: number, h: number, d: number, y: number, parent: THREE.Object3D) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ribbonMat);
    m.position.y = y;
    parent.add(m);
  };
  band(0.38, 0.44, W + 0.23, 0.21, lid);
  band(W + 0.23, 0.44, 0.38, 0.21, lid);
  const loopGeo = new THREE.TorusGeometry(0.42, 0.1, 14, 40);
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(loopGeo, ribbonMat);
    loop.position.set(s * 0.36, 0.72, 0);
    loop.rotation.set(0, s * 0.35, s * 0.55);
    loop.scale.set(1, 0.72, 1);
    lid.add(loop);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), ribbonMat);
  knot.position.y = 0.5;
  lid.add(knot);

  // ---------- Cahaya: sorot dari dalam kotak, sinar memancar, kilatan ----------
  const beamMat = new THREE.MeshBasicMaterial({ color: o.glow, alphaMap: gradTex([[0, "#fff"], [0.35, "#888"], [1, "#000"]], 4, 256), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 0.9, 8, 40, 1, true), beamMat);
  beam.position.y = 4.2;
  scene.add(beam);
  const rayTex = gradTex([[0, "rgba(255,255,255,1)"], [0.5, "rgba(255,255,255,.35)"], [1, "rgba(255,255,255,0)"]], 8, 256);
  const rays: THREE.Mesh[] = [];
  const NR = o.hemat ? 7 : 13;
  for (let i = 0; i < NR; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5 + rnd(i, 1) * 0.6, 10), new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xffffff : o.glow, map: rayTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.geometry.translate(0, 5, 0); // pangkal sinar di mulut kotak
    const holder = new THREE.Group();
    holder.position.y = H * 0.6;
    holder.rotation.z = (i / (NR - 1) - 0.5) * 2.4 + (rnd(i, 2) - 0.5) * 0.15;
    holder.rotation.y = (rnd(i, 3) - 0.5) * 1.2;
    holder.add(m);
    scene.add(holder);
    rays.push(m);
  }
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: gradTex([[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,.7)"], [1, "rgba(255,255,255,0)"]], 128, 128, true), color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  flash.position.y = H + 0.3;
  scene.add(flash);
  const glowLight = new THREE.PointLight(new THREE.Color(o.glow), 0, 14, 1.5);
  glowLight.position.y = H + 0.6;
  scene.add(glowLight);

  // Bayangan lembut di lantai
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: gradTex([[0, "rgba(0,0,0,.55)"], [1, "rgba(0,0,0,0)"]], 128, 128, true), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  scene.add(shadow);

  // ---------- Isi kejutan yang menyembur: kado mini, hati, bintang, pita emas ----------
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.5);
  heartShape.bezierCurveTo(-0.6, -0.05, -0.55, 0.45, -0.25, 0.45);
  heartShape.bezierCurveTo(-0.08, 0.45, 0, 0.3, 0, 0.2);
  heartShape.bezierCurveTo(0, 0.3, 0.08, 0.45, 0.25, 0.45);
  heartShape.bezierCurveTo(0.55, 0.45, 0.6, -0.05, 0, -0.5);
  const heartGeo = new THREE.ExtrudeGeometry(heartShape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: o.hemat ? 3 : 6, curveSegments: o.hemat ? 8 : 16 });
  heartGeo.center();
  const heartMat = new THREE.MeshPhysicalMaterial({ color: accent, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, emissive: new THREE.Color(accent).multiplyScalar(0.15) });
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.22 : 0.5;
    if (i) starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.06, bevelSegments: 3 });
  starGeo.center();
  const goldMat = new THREE.MeshStandardMaterial({ color: o.ribbon, metalness: 1, roughness: 0.18 });
  const miniGift = () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.5, 0.6, 2, 0.05), boxMat));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.62), ribbonMat));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.12), ribbonMat));
    for (const s of [-1, 1]) {
      const l = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 20), ribbonMat);
      l.position.set(s * 0.1, 0.33, 0);
      l.rotation.z = s * 0.6;
      g.add(l);
    }
    return g;
  };
  const curl = (i: number) => {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 50; k++) {
      const a = k * 0.42;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.16, -k * 0.03, Math.sin(a) * 0.16));
    }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 100, 0.03, 5, false), goldMat);
    m.geometry.center();
    m.scale.setScalar(0.9 + rnd(i, 9) * 0.5);
    return m;
  };
  type Burst = { obj: THREE.Object3D; v: THREE.Vector3; spin: THREE.Vector3; s: number; delay: number; ph: number; g: number };
  const bursts: Burst[] = [];
  const NB = o.hemat ? 10 : 18;
  for (let i = 0; i < NB; i++) {
    const kind = i % 4; // 0 kado mini, 1 hati, 2 pita emas, 3 bintang
    const obj = kind === 0 ? miniGift() : kind === 1 ? new THREE.Mesh(heartGeo, heartMat) : kind === 2 ? curl(i) : new THREE.Mesh(starGeo, goldMat);
    obj.visible = false;
    scene.add(obj);
    // Menyembur ke atas & ke samping, sedikit ke arah kamera.
    // Ke kiri-kanan bergantian (tengah dikosongkan untuk angka pemenang).
    const side = i % 2 ? 1 : -1;
    const spread = 4.5 + rnd(i, 5) * 5;
    bursts.push({
      obj,
      v: new THREE.Vector3(side * spread, 4.5 + rnd(i, 6) * 5, (rnd(i, 4) - 0.3) * 3),
      spin: new THREE.Vector3((rnd(i, 7) - 0.5) * 5, (rnd(i, 8) - 0.5) * 6, (rnd(i, 10) - 0.5) * 4),
      s: kind === 0 ? 0.8 + rnd(i, 11) * 0.5 : kind === 1 ? 0.55 + rnd(i, 11) * 0.35 : kind === 3 ? 0.5 + rnd(i, 11) * 0.3 : 1,
      delay: rnd(i, 12) * 0.12,
      ph: rnd(i, 13) * 6,
      g: kind === 0 ? -3.2 : -1.6, // hati & pita lebih ringan: melayang lebih lama
    });
  }

  // Confetti foil (instanced = satu gambar untuk ratusan keping)
  const N = o.hemat ? 120 : 320;
  const bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.08), new THREE.MeshStandardMaterial({ metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide }), N);
  const pal = [new THREE.Color(o.ribbon), new THREE.Color(o.glow), new THREE.Color(accent), new THREE.Color("#ffffff")];
  const P = Array.from({ length: N }, (_, i) => {
    bits.setColorAt(i, pal[i % pal.length]);
    const a = rnd(i, 20) * Math.PI * 2, sp = 1.5 + rnd(i, 21) * 4.5;
    return { v: new THREE.Vector3(Math.cos(a) * sp, 7 + rnd(i, 22) * 7, Math.sin(a) * sp * 0.7 + 0.6), r: rnd(i, 23) * 6, spin: 4 + rnd(i, 24) * 10, sway: rnd(i, 25) * 6 };
  });
  bits.visible = false;
  scene.add(bits);
  const dummy = new THREE.Object3D();

  let w = 1, h = 1;
  const resize = (cw: number, ch: number) => {
    w = cw;
    h = ch;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  // Gerak jatuh dengan hambatan udara (rumus, bukan simulasi per frame): konsisten di semua jendela.
  const fly = (out: THREE.Vector3, v: THREE.Vector3, g: number, k: number, tt: number) => {
    const e = (1 - Math.exp(-k * tt)) / k;
    const vt = g / k;
    out.set(v.x * e, vt * tt + (v.y - vt) * e, v.z * e);
    return out;
  };
  const tmp = new THREE.Vector3();
  let popT: number | null = null;

  const update = (p: number, t: number) => {
    // 1. Kado jatuh dan memantul
    const drop = seg(p, 0, 0.14);
    gift.position.y = (1 - bounce(drop)) * 7;
    // 2. Bergoyang makin kencang (berhenti saat meledak)
    const shake = Math.pow(seg(p, 0.16, 0.7), 1.6) * (p < 0.7 ? 1 : 0);
    const f = 10 + shake * 26;
    gift.rotation.z = Math.sin(t * f) * 0.1 * shake;
    gift.rotation.x = Math.cos(t * f * 0.9) * 0.06 * shake;
    gift.rotation.y = -0.55 + Math.sin(t * 0.6) * 0.12 + seg(p, 0, 0.7) * 0.3;
    const sq = 1 + Math.sin(t * f * 1.3) * 0.035 * shake;
    gift.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));

    // 3. Meledak terbuka. Waktu nyata sejak meledak (untuk fisika serpihan).
    if (p >= 0.7 && popT === null) popT = t - (p - 0.7) * 2.5;
    if (p < 0.7) popT = null;
    const tt = popT === null ? 0 : Math.max(0, t - popT);

    // Tutup terlempar tinggi sambil berputar, keluar layar.
    lid.position.set(tt * 1.6, H + tt * 9 - tt * tt * 2.2, -tt * 1.4);
    lid.rotation.set(tt * 2.2, tt * 1.3, -tt * 3.2);
    lid.visible = tt < 3;

    // Dinding mekar ke luar seperti kelopak: ruas bawah rebah, ruas atas melengkung lebih jauh.
    walls.forEach((wl, i) => {
      const lag = seg(p, 0.7 + i * 0.008, 0.82 + i * 0.008);
      const a = easeOutBack(lag, 1.6) * 1.45 * wl.sign;
      if (wl.axis === "x") wl.hinge.rotation.x = a;
      else wl.hinge.rotation.z = a;
      // Ruas atas melengkung searah (dinding samping diputar 90°, jadi arahnya dibalik).
      wl.upper.rotation.x = easeOut(lag) * 0.6 * wl.sign * (wl.axis === "x" ? 1 : -1);
    });

    // Cahaya
    const burstLight = seg(p, 0.7, 0.74);
    // Terang sesaat, lalu meredup supaya angka pemenang tetap terbaca.
    const calm = 0.45 + 0.55 * Math.exp(-tt * 1.4);
    beamMat.opacity = burstLight * calm * (0.28 + Math.sin(t * 3) * 0.04);
    glowLight.intensity = burstLight * 70 * calm;
    insideMat.color.set(o.glow).multiplyScalar(0.4 + burstLight * 1.5);
    rays.forEach((r, i) => {
      const m = r.material as THREE.MeshBasicMaterial;
      m.opacity = burstLight * calm * (0.2 + Math.sin(t * 2 + i) * 0.07);
      r.scale.set(1, 0.3 + easeOut(seg(p, 0.7, 0.82)) * 0.9, 1);
      r.parent!.rotation.y += 0.002;
    });
    const fl = popT === null ? 0 : Math.exp(-tt * 3.2);
    (flash.material as THREE.SpriteMaterial).opacity = fl * 0.95;
    flash.scale.setScalar(1 + (1 - fl) * 9);

    // Kado mini, hati, pita, bintang menyembur lalu melayang pelan.
    bursts.forEach((b) => {
      const bt = tt - b.delay;
      b.obj.visible = popT !== null && bt > 0;
      if (!b.obj.visible) return;
      fly(tmp, b.v, b.g, 1.35, bt);
      const sway = Math.sin(t * 1.3 + b.ph) * 0.25 * clamp(bt - 0.6);
      b.obj.position.set(tmp.x + sway, H * 0.8 + tmp.y, tmp.z);
      b.obj.rotation.set(b.spin.x * bt * 0.6 + b.ph, b.spin.y * bt * 0.6, b.spin.z * bt * 0.4);
      b.obj.scale.setScalar(b.s * easeOutBack(clamp(bt / 0.35), 1.4));
    });

    // Confetti
    if (popT !== null) {
      bits.visible = true;
      P.forEach((q, i) => {
        fly(tmp, q.v, -7, 1.6, tt);
        dummy.position.set(tmp.x + Math.sin(tt * 2 + q.sway) * 0.3 * clamp(tt - 0.5), H + tmp.y, tmp.z);
        dummy.rotation.set(q.r + q.spin * tt, q.r * 0.7 + q.spin * tt * 0.6, tt * 2);
        dummy.updateMatrix();
        bits.setMatrixAt(i, dummy.matrix);
      });
      bits.instanceMatrix.needsUpdate = true;
    } else bits.visible = false;

    // Kamera: mendekat pelan, sedikit guncang saat meledak, lalu naik mengikuti semburan.
    const back = Math.max(1, 1.5 / camera.aspect);
    const kick = popT === null ? 0 : Math.exp(-tt * 6) * 0.12;
    camera.position.set(Math.sin(t * 47) * kick, 2.2 + p * 0.3 + Math.cos(t * 53) * kick, (11 + seg(p, 0.7, 0.85) * 1.5) * back);
    camera.lookAt(0, 2.15 + seg(p, 0.7, 1) * 0.45, 0);
    renderer.render(scene, camera);
  };

  const dispose = () => {
    renderer.dispose();
    pmrem.dispose();
    env.dispose();
    scene.traverse((ob) => {
      const m = ob as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose());
    });
  };

  return { resize, update, dispose, size: () => [w, h] };
}
