import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * Kado 3D yang lebih nyata (seperti kado kertas berpita satin):
 * kotak hampir kubus berbahan kertas doff, tutup tebal menjorok, pita satin pipih,
 * dan pita kupu-kupu "pom-pom" dari banyak lengkungan pita pipih.
 */

/**
 * Satu lengkung pita satin: menguncup di pangkal (ikatan), melebar di tengah,
 * dan sedikit terpuntir supaya kilaunya berubah-ubah seperti pita asli.
 */
function ribbonLoop(len: number, width: number, height = 0.55, segs = 40, twist = 0.35): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    // Lingkaran lewat titik pangkal (0,0), dipipihkan → bentuk tetes/loop pita
    const x = (len / 2) * (1 - Math.cos(a));
    const y = (len / 2) * Math.sin(a) * height;
    const half = (width / 2) * (0.45 + 0.55 * Math.sin(a / 2)); // kuncup di ikatan
    const tw = Math.sin(a) * twist; // puntiran kecil
    const dy = Math.sin(tw) * half, dz = Math.cos(tw) * half;
    pos.push(x, y - dy, -dz, x, y + dy, dz);
    if (i < segs) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Ekor pita: menjulur dari ikatan, melintang di atas tutup, lalu menjuntai di sisi kado
 * dengan sedikit gelombang dan ujung dipotong miring.
 */
function ribbonTail(reach: number, drop: number, width: number, wave: number, segs = 28): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    // datar di atas tutup sampai ~60%, lalu melengkung turun di tepi
    const x = reach * Math.min(u / 0.6, 1) + (u > 0.6 ? reach * 0.08 * Math.sin(((u - 0.6) / 0.4) * Math.PI * 0.5) : 0);
    const y = u > 0.6 ? -drop * Math.pow((u - 0.6) / 0.4, 1.3) : 0.012 * Math.sin(u * Math.PI);
    const zOff = Math.sin(u * Math.PI * 1.5) * wave;
    const half = width / 2;
    // ujung dipotong miring: sisi kiri lebih panjang dari sisi kanan
    const cut = i === segs ? width * 0.6 : 0;
    pos.push(x, y - cut, zOff - half, x, y, zOff + half);
    if (i < segs) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export type GiftLook = { box: string; ribbon: string; bow?: boolean; hemat?: boolean };

/**
 * Kado ukuran s (lebar). Mengembalikan grup, tinggi puncak tutup (untuk menumpuk),
 * dan update(t) untuk gerak halus pita (mekar-kuncup pelan, ekor pita berayun).
 */
export function makeGift(s: number, look: GiftLook): { group: THREE.Group; top: number; update: (t: number) => void } {
  const g = new THREE.Group();
  // Kertas doff (sedikit memantulkan lingkungan supaya sisi gelap tetap gelap) + pita satin glossy.
  const paper = new THREE.MeshStandardMaterial({ color: look.box, roughness: 0.85, metalness: 0, envMapIntensity: 0.12, vertexColors: true });
  // Gradasi gelap ke arah bawah (seperti bayangan lembut alami) supaya sisi kado tidak terlihat rata.
  const shade = (geo: THREE.BufferGeometry, y0: number, y1: number, lo: number) => {
    const p = geo.attributes.position;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const u = Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0)));
      const v = lo + (1 - lo) * Math.pow(u, 0.8);
      col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = v;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return geo;
  };
  const satin = new THREE.MeshPhysicalMaterial({ color: look.ribbon, roughness: 0.14, metalness: 0.75, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 2.6, side: THREE.DoubleSide });

  const h = s * 0.9; // hampir kubus
  const body = new THREE.Mesh(shade(new RoundedBoxGeometry(s, h, s, 2, s * 0.012), -h / 2, h / 2, 0.42), paper);
  body.position.y = h / 2;
  g.add(body);
  // Tutup tebal yang menjorok, dengan garis bayangan tipis di bawahnya
  const lidH = s * 0.24;
  const lid = new THREE.Mesh(shade(new RoundedBoxGeometry(s * 1.06, lidH, s * 1.06, 2, s * 0.012), -lidH / 2, lidH / 2, 0.8), paper);
  lid.position.y = h - lidH * 0.35 + lidH / 2;
  g.add(lid);
  const top = h - lidH * 0.35 + lidH;
  // Garis bayangan lembut tepat di bawah tepi tutup (kesan tutup menjorok)
  const lip = new THREE.Mesh(new THREE.BoxGeometry(s * 1.005, s * 0.035, s * 1.005), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45 }));
  lip.position.y = lid.position.y - lidH / 2 - s * 0.015;
  g.add(lip);

  // Pita satin pipih & lebar, membungkus badan (sedikit di depan permukaan)
  const rw = s * 0.17, t = s * 0.008;
  const bandMat = satin.clone();
  bandMat.vertexColors = true;
  for (const axis of ["x", "z"] as const) {
    const sideLen = (axis === "x" ? s * 1.06 : s * 1.06) + t * 2;
    const bh = top + t;
    const band = new THREE.Mesh(shade(new THREE.BoxGeometry(axis === "x" ? rw : sideLen, bh, axis === "x" ? sideLen : rw, 1, 6, 1), -bh / 2, bh / 2, 0.5), bandMat);
    band.position.y = (top + t) / 2;
    g.add(band);
  }

  const loops: { m: THREE.Mesh; tilt: number; ph: number }[] = [];
  const tails: { m: THREE.Object3D; ph: number }[] = [];
  let bowGroup: THREE.Group | null = null;
  if (look.bow !== false) {
    // Pita kupu-kupu pom-pom: 2 lapis lengkung pita yang mekar + 1 lengkung kecil di tengah
    const bow = new THREE.Group();
    bow.position.y = top;
    const loopW = s * 0.2;
    // Pom-pom padat: lapis luar rebah, lapis tengah condong, lapis dalam hampir tegak.
    // Mode hemat tetap pakai pita lengkap (murah); yang dihemat hanya bayangan & resolusi.
    const layers: [number, number, number, number][] = [[7, s * 0.5, 0.62, 0.22], [6, s * 0.42, 0.7, 0.7], [4, s * 0.32, 0.8, 1.2]];
    layers.forEach(([n, len, hgt, tilt], li) => {
      const geo = ribbonLoop(len, loopW, hgt);
      for (let k = 0; k < n; k++) {
        const m = new THREE.Mesh(geo, satin);
        const holder = new THREE.Group();
        holder.rotation.y = (k / n) * Math.PI * 2 + li * 0.6 + 0.3;
        m.rotation.z = tilt; // condong ke atas, makin dalam makin tegak
        loops.push({ m, tilt, ph: k * 1.7 + li * 2.3 });
        holder.add(m);
        bow.add(holder);
      }
    });
    const centre = new THREE.Mesh(ribbonLoop(s * 0.16, loopW * 1.05, 1.0), satin);
    centre.rotation.set(0, Math.PI / 2, Math.PI / 2);
    centre.position.set(0, s * 0.01, 0);
    bow.add(centre);
    // Dua ekor pita menjuntai ke arah berlawanan
    const tailGeo = ribbonTail(s * 0.5, s * 0.34, rw * 0.92, s * 0.03);
    [0.5, Math.PI + 0.25].forEach((ang, ti) => {
      const holder = new THREE.Group();
      holder.rotation.y = ang;
      const m = new THREE.Mesh(tailGeo, satin);
      m.position.y = t * 2;
      holder.add(m);
      bow.add(holder);
      tails.push({ m: holder, ph: ti * 2.1 });
    });
    g.add(bow);
    bowGroup = bow;
  }
  // Semua bagian ikut menjatuhkan & menerima bayangan (kalau bayangan aktif di adegan).
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== lip) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const seed = Math.random() * 6;
  const update = (time: number) => {
    const tt = time + seed;
    if (bowGroup) {
      // pita "bernapas" pelan & lengkungnya bergoyang sedikit → kilau satin bergeser
      bowGroup.scale.set(1 + Math.sin(tt * 1.3) * 0.025, 1 + Math.sin(tt * 1.3 + 1) * 0.04, 1 + Math.sin(tt * 1.3) * 0.025);
      bowGroup.rotation.y = Math.sin(tt * 0.5) * 0.06;
    }
    loops.forEach((l) => (l.m.rotation.z = l.tilt + Math.sin(tt * 1.6 + l.ph) * 0.05));
    tails.forEach((q) => (q.m.rotation.x = Math.sin(tt * 1.1 + q.ph) * 0.05));
  };
  return { group: g, top, update };
}
