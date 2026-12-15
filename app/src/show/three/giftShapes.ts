import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * Kado 3D yang lebih nyata (seperti kado kertas berpita satin):
 * kotak hampir kubus berbahan kertas doff, tutup tebal menjorok, pita satin pipih,
 * dan pita kupu-kupu "pom-pom" dari banyak lengkungan pita pipih.
 */

/** Satu lengkung pita pipih (seperti pita satin yang dilipat jadi loop). */
function ribbonLoop(len: number, width: number, height = 0.55, segs = 40): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    // Lingkaran lewat titik pangkal (0,0), dipipihkan → bentuk tetes/loop pita
    const x = (len / 2) * (1 - Math.cos(a));
    const y = (len / 2) * Math.sin(a) * height;
    pos.push(x, y, -width / 2, x, y, width / 2);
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

/** Kado ukuran s (lebar). Mengembalikan grup + tinggi puncak tutup (untuk menumpuk). */
export function makeGift(s: number, look: GiftLook): { group: THREE.Group; top: number } {
  const g = new THREE.Group();
  // Kertas doff (sedikit memantulkan lingkungan supaya sisi gelap tetap gelap) + pita satin glossy.
  const paper = new THREE.MeshStandardMaterial({ color: look.box, roughness: 0.85, metalness: 0, envMapIntensity: 0.12 });
  const satin = new THREE.MeshPhysicalMaterial({ color: look.ribbon, roughness: 0.14, metalness: 0.75, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 2.6, side: THREE.DoubleSide });

  const h = s * 0.9; // hampir kubus
  const body = new THREE.Mesh(new RoundedBoxGeometry(s, h, s, 2, s * 0.012), paper);
  body.position.y = h / 2;
  g.add(body);
  // Tutup tebal yang menjorok, dengan garis bayangan tipis di bawahnya
  const lidH = s * 0.24;
  const lid = new THREE.Mesh(new RoundedBoxGeometry(s * 1.06, lidH, s * 1.06, 2, s * 0.012), paper);
  lid.position.y = h - lidH * 0.35 + lidH / 2;
  g.add(lid);
  const top = h - lidH * 0.35 + lidH;
  // Garis bayangan lembut tepat di bawah tepi tutup (kesan tutup menjorok)
  const lip = new THREE.Mesh(new THREE.BoxGeometry(s * 1.005, s * 0.035, s * 1.005), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45 }));
  lip.position.y = lid.position.y - lidH / 2 - s * 0.015;
  g.add(lip);

  // Pita satin pipih & lebar, membungkus badan (sedikit di depan permukaan)
  const rw = s * 0.17, t = s * 0.008;
  for (const axis of ["x", "z"] as const) {
    const sideLen = (axis === "x" ? s * 1.06 : s * 1.06) + t * 2;
    const band = new THREE.Mesh(new THREE.BoxGeometry(axis === "x" ? rw : sideLen, top + t, axis === "x" ? sideLen : rw), satin);
    band.position.y = (top + t) / 2;
    g.add(band);
  }

  if (look.bow !== false) {
    // Pita kupu-kupu pom-pom: 2 lapis lengkung pita yang mekar + 1 lengkung kecil di tengah
    const bow = new THREE.Group();
    bow.position.y = top;
    const loopW = s * 0.17;
    const layers: [number, number, number, number][] = look.hemat
      ? [[4, s * 0.6, 0.7, 0.5]]
      : [[5, s * 0.64, 0.72, 0.42], [4, s * 0.5, 0.78, 0.95]];
    layers.forEach(([n, len, hgt, tilt], li) => {
      const geo = ribbonLoop(len, loopW, hgt);
      for (let k = 0; k < n; k++) {
        const m = new THREE.Mesh(geo, satin);
        const holder = new THREE.Group();
        holder.rotation.y = (k / n) * Math.PI * 2 + li * 0.6 + 0.3;
        m.rotation.z = tilt; // condong ke atas, makin dalam makin tegak
        holder.add(m);
        bow.add(holder);
      }
    });
    const centre = new THREE.Mesh(ribbonLoop(s * 0.16, loopW * 1.05, 1.0), satin);
    centre.rotation.set(0, Math.PI / 2, Math.PI / 2);
    centre.position.set(0, s * 0.01, 0);
    bow.add(centre);
    g.add(bow);
  }
  // Semua bagian ikut menjatuhkan & menerima bayangan (kalau bayangan aktif di adegan).
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== lip) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return { group: g, top };
}
