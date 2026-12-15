import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { makeGift } from "./giftShapes";

/**
 * Podium 3D bertingkat + sorot lampu + kilau turun (Showcase hadiah).
 * Dibuat dari kode, warna mengikuti palet KV. t = detik sejak adegan mulai.
 */
export type PodiumOptions = { metal: string; glow: string; light: boolean; hemat: boolean; sparkles: number; shape?: "bertingkat" | "tunggal" | "kotak"; gifts?: string };

/** Seberapa jauh bingkai digeser (bagian dari tinggi layar). Dipakai juga untuk menaruh foto hadiah. */
export const VIEW_SHIFT = 0.2;

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);

function gradientTexture(stops: [number, string][], w = 4, h = 256, vertical = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const gr = vertical ? g.createLinearGradient(0, h, 0, 0) : g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  return new THREE.CanvasTexture(c);
}

export function createPodiumScene(canvas: HTMLCanvasElement, o: PodiumOptions) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !o.hemat });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, o.hemat ? 1 : 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  // Mode kado: pantulan lingkungan diredam supaya kado doff punya sisi terang-gelap yang jelas.
  if (o.gifts) scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  // Mode kado: cahaya rata dikecilkan supaya sisi gelap & bayangan kado terasa (podium logam tetap dari pantulan).
  scene.add(new THREE.AmbientLight(0xffffff, o.gifts ? 0.06 : 0.3));
  const spot = new THREE.SpotLight(0xffffff, 120, 30, 0.42, 0.6, 1.4);
  spot.position.set(0, 12, 1.5);
  spot.target.position.set(0, 0, 0);
  scene.add(spot, spot.target);
  const rim = new THREE.DirectionalLight(new THREE.Color(o.glow), 1.5);
  rim.position.set(-4, 2, -5);
  scene.add(rim);

  // Podium 3 tingkat
  const metal = new THREE.MeshStandardMaterial({ color: o.metal, metalness: 1, roughness: 0.28 });
  const edge = new THREE.MeshStandardMaterial({ color: o.glow, metalness: 1, roughness: 0.15, emissive: new THREE.Color(o.glow), emissiveIntensity: 0.25 });
  const podium = new THREE.Group();
  scene.add(podium);
  podium.scale.set(1.3, 1, 1.3); // lebar & pipih seperti panggung
  const shape = o.shape ?? "bertingkat";
  const tiers: [number, number][] = shape === "tunggal" ? [[3.6, 0.55]] : shape === "kotak" ? [[3.3, 0.42], [2.6, 0.38], [1.9, 0.34]] : [[3.4, 0.42], [2.7, 0.38], [2.0, 0.34]];
  let y = 0;
  tiers.forEach(([r, h]) => {
    if (shape === "kotak") {
      // Tingkat kotak (diputar 45° supaya sudutnya menghadap penonton) + garis tepi tipis.
      const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.02, h, 4, 1), metal);
      t.rotation.y = Math.PI / 4;
      t.position.y = y + h / 2;
      podium.add(t);
      const lip = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, 0.05, 4, 1), edge);
      lip.rotation.y = Math.PI / 4;
      lip.position.y = y + h;
      podium.add(lip);
    } else {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.02, h, 72), metal);
      t.position.y = y + h / 2;
      podium.add(t);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.005, 0.035, 10, 96), edge);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y + h;
      podium.add(ring);
    }
    y += h;
  });
  const topY = y;

  // ---------- Kado di sekeliling panggung (pilihan "Panggung + kado") ----------
  // Kotak warna senada latar + pita logam, beberapa bertumpuk, ditambah bingkai kubus emas tipis.
  const glint = o.gifts ? new THREE.PointLight(0xfff1d0, 0, 9, 1.6) : null;
  if (glint) scene.add(glint);
  type Gift = { obj: THREE.Object3D; delay: number; baseY: number; rot: number; ph: number; update: (t: number) => void };
  const gifts: Gift[] = [];
  if (o.gifts) {
    // Lampu utama dari samping atas + bayangan asli (sisi kado yang membelakangi cahaya lebih gelap,
    // bayangan jatuh ke lantai & antarkado). Mode hemat: tanpa bayangan peta (lebih ringan).
    const key = new THREE.DirectionalLight(0xfff4e6, 4.6);
    key.position.set(-8, 9, 5);
    scene.add(key);
    const fillL = new THREE.DirectionalLight(0xbfd4ff, 0.18);
    fillL.position.set(6, 3, 4);
    scene.add(fillL);
    if (!o.hemat) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.radius = 4;
      key.shadow.bias = -0.0006;
      key.shadow.normalBias = 0.02;
      const cam = key.shadow.camera;
      cam.left = -11;
      cam.right = 11;
      cam.top = 7;
      cam.bottom = -7;
      cam.near = 1;
      cam.far = 30;
      // Lantai tak terlihat yang hanya menampilkan bayangan
      const catcher = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.ShadowMaterial({ opacity: 0.55 }));
      catcher.rotation.x = -Math.PI / 2;
      catcher.position.y = 0.003;
      catcher.receiveShadow = true;
      scene.add(catcher);
    }
    // Bayangan lembut di lantai supaya kado terasa "napak", tidak melayang.
    const shadowTex = (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const g = c.getContext("2d")!;
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(0,0,0,.55)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
    // [x, z, ukuran, rotasi, jenis, tumpuk di atas kado ke-]
    // "balik" = kado warna pita dengan pita warna kado (variasi, menggantikan bingkai garis).
    const spots: [number, number, number, number, "kado" | "balik", number?][] = [
      [-6.4, 0.6, 1.5, 0.35, "kado"],
      [-6.35, 0.6, 0.95, -0.15, "kado", 0],
      [-4.9, 2.2, 0.95, 0.6, "kado"],
      [-8.0, -0.9, 1.15, 0.1, "balik"],
      [6.3, 0.4, 1.4, -0.4, "kado"],
      [5.0, 2.3, 0.85, -0.7, "kado"],
      [7.9, -0.7, 1.1, -0.1, "balik"],
      [7.0, 1.9, 0.8, 0.3, "kado"],
    ];
    const tops: number[] = [];
    spots.forEach(([x, z, s, r, kind, on], i) => {
      if (o.hemat && i % 2 && on === undefined) return;
      const stacked = spots.some((q) => q[5] === i); // ada kado lain di atasnya → tanpa pita kupu-kupu
      const k = kind === "kado"
        ? makeGift(s, { box: o.gifts!, ribbon: o.metal, bow: !stacked, hemat: o.hemat })
        : makeGift(s, { box: o.metal, ribbon: o.gifts!, bow: true, hemat: o.hemat });
      const obj = k.group;
      tops[i] = k.top;
      const baseY = on !== undefined ? (tops[on] ?? 0) : 0;
      obj.position.set(x, baseY, z);
      obj.rotation.y = r;
      scene.add(obj);
      if (on === undefined) {
        const sh = new THREE.Mesh(new THREE.PlaneGeometry(s * 1.9, s * 1.9), shadowMat);
        sh.rotation.x = -Math.PI / 2;
        sh.position.set(x, 0.01, z);
        scene.add(sh);
      }
      gifts.push({ obj, delay: 0.5 + i * 0.08, baseY, rot: r, ph: i * 1.3, update: k.update });
    });
  }

  // Cahaya bulat di lantai
  const floorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 12),
    new THREE.MeshBasicMaterial({ map: gradientTexture([[0, o.light ? "rgba(255,255,255,.7)" : "rgba(255,240,210,.55)"], [1, "rgba(0,0,0,0)"]], 256, 256, false), transparent: true, depthWrite: false, blending: o.light ? THREE.NormalBlending : THREE.AdditiveBlending }),
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = 0.005;
  scene.add(floorGlow);

  // Kerucut sorot lampu (terang di atas, memudar ke bawah)
  const beamMat = new THREE.MeshBasicMaterial({ color: o.glow, alphaMap: gradientTexture([[0, "#000"], [0.25, "#444"], [1, "#fff"]]), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 3.8, 13, 48, 1, true), beamMat);
  beam.position.y = 6.5;
  scene.add(beam);

  // Kilau yang turun pelan
  const N = o.sparkles;
  const pos = new Float32Array(N * 3);
  const seed = Array.from({ length: N }, () => ({ x: (Math.random() - 0.5) * 6, z: (Math.random() - 0.5) * 3, y: Math.random() * 11, s: 0.3 + Math.random() * 0.7, ph: Math.random() * 6 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const star = gradientTexture([[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,.6)"], [1, "rgba(255,255,255,0)"]], 64, 64, false);
  const sparkMat = new THREE.PointsMaterial({ color: o.light ? o.metal : "#FFF6DC", size: 0.16, map: star, transparent: true, depthWrite: false, blending: o.light ? THREE.NormalBlending : THREE.AdditiveBlending, opacity: 0 });
  const sparks = new THREE.Points(geo, sparkMat);
  scene.add(sparks);

  let w = 1, h = 1;
  const resize = (cw: number, ch: number) => {
    w = cw;
    h = ch;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Kamera rendah, hampir sejajar mata (podium terlihat lebar & megah, permukaan atas tipis),
    // lalu bingkai digeser ke atas supaya podium duduk di sepertiga bawah layar.
    const back = Math.max(1, 1.45 / camera.aspect);
    camera.position.set(0, 2.3 * back, 19 * back);
    camera.lookAt(0, 1.15, 0);
    camera.setViewOffset(w, h, 0, -h * VIEW_SHIFT, w, h);
    camera.updateProjectionMatrix();
  };

  const update = (t: number) => {
    const rise = easeOut(clamp(t / 1.1));
    podium.position.y = (1 - rise) * -4;
    const light = clamp((t - 0.4) / 0.8);
    beamMat.opacity = light * (0.32 + Math.sin(t * 1.3) * 0.04);
    spot.intensity = 30 + light * 90;
    sparkMat.opacity = light;
    floorGlow.material.opacity = light;
    podium.rotation.y = t * 0.15;
    // Kado muncul memantul satu per satu setelah panggung naik.
    gifts.forEach((g) => {
      const k = clamp((t - g.delay) / 0.6);
      const back = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
      g.obj.scale.setScalar(Math.max(0.001, back));
      g.obj.position.y = g.baseY + (1 - k) * 1.2;
      // goyang sangat pelan (seperti tersentuh angin panggung) + pita bergerak halus
      g.obj.rotation.y = g.rot + Math.sin(t * 0.45 + g.ph) * 0.035;
      g.update(t);
    });
    // Kilau berjalan: lampu kecil hangat menyapu kado kiri–kanan → pita satin berkilau bergantian.
    if (glint) {
      glint.position.set(Math.sin(t * 0.5) * 8, 3.2 + Math.sin(t * 0.9) * 0.6, 4.5);
      glint.intensity = clamp((t - 0.8) / 0.8) * 22;
    }
    seed.forEach((q, i) => {
      const yy = ((q.y - t * 0.45 * q.s) % 11 + 11) % 11;
      pos[i * 3] = q.x * (0.35 + yy / 14) + Math.sin(t * 0.8 + q.ph) * 0.15;
      pos[i * 3 + 1] = yy + topY * 0.5;
      pos[i * 3 + 2] = q.z;
    });
    geo.attributes.position.needsUpdate = true;
    sparkMat.size = 0.12 + Math.sin(t * 6) * 0.02;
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
