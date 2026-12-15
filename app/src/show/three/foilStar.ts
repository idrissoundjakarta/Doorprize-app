import * as THREE from "three";

/**
 * Balon foil bintang yang menggembung seperti bantal:
 * - ujung bintang membulat (balon asli tidak runcing),
 * - tebal mengikuti jarak ke tepi → ada punggungan di tiap lengan & lekukan ke sudut dalam,
 * - jahitan tipis di sekeliling tepi,
 * - "ekor" katup pipih di sudut bawah (tempat tali diikat).
 * Titik tengah bintang di (0,0,0), ujung atas menghadap +Y.
 */
export function makeFoilStar(mat: THREE.Material, hemat = false) {
  // 1) Garis tepi: bintang 5 sudut, dihaluskan (Chaikin) supaya ujung & sudut dalam membulat.
  let pts: THREE.Vector2[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? 1.2 : 0.56;
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  const iters = hemat ? 3 : 4;
  for (let it = 0; it < iters; it++) {
    const next: THREE.Vector2[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      next.push(p.clone().lerp(q, 0.25), p.clone().lerp(q, 0.75));
    }
    pts = next;
  }
  const outline = pts; // 160 (atau 80) titik, urut berlawanan jarum jam

  // Jarak titik ke garis tepi (dipakai untuk "ketebalan" gembung).
  const distToEdge = (x: number, y: number) => {
    let best = Infinity;
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i], b = outline[(i + 1) % outline.length];
      const abx = b.x - a.x, aby = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (y - a.y) * aby) / (abx * abx + aby * aby)));
      const dx = a.x + abx * t - x, dy = a.y + aby * t - y;
      best = Math.min(best, dx * dx + dy * dy);
    }
    return Math.sqrt(best);
  };

  // 2) Grid polar: cincin dari pusat ke tepi mengikuti garis tepi.
  const rings = hemat ? 14 : 24;
  const n = outline.length;
  const H = 0.34; // tebal maksimum tiap sisi
  const D = 0.42; // jarak dari tepi sampai gembung penuh
  const pos: number[] = [];
  const idx: number[] = [];
  const zAt: number[] = [];
  // titik pusat
  const dc = distToEdge(0, 0);
  const sc = Math.min(dc / D, 1);
  pos.push(0, 0, H * Math.sqrt(1 - (1 - sc) * (1 - sc)));
  for (let r = 1; r <= rings; r++) {
    const rho = r / rings;
    for (let k = 0; k < n; k++) {
      const x = outline[k].x * rho, y = outline[k].y * rho;
      const s = Math.min(distToEdge(x, y) / D, 1);
      // Profil bantal: naik cepat dari tepi lalu mendatar.
      let z = H * Math.sqrt(1 - (1 - s) * (1 - s));
      if (r === rings) z = 0;
      pos.push(x, y, z);
      zAt.push(z);
    }
  }
  // segitiga depan
  const ring = (r: number, k: number) => 1 + (r - 1) * n + (k % n);
  for (let k = 0; k < n; k++) idx.push(0, ring(1, k), ring(1, k + 1));
  for (let r = 1; r < rings; r++) {
    for (let k = 0; k < n; k++) {
      const a = ring(r, k), b = ring(r, k + 1), c = ring(r + 1, k), d = ring(r + 1, k + 1);
      idx.push(a, c, d, a, d, b);
    }
  }
  const front = new THREE.BufferGeometry();
  front.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  front.setIndex(idx);
  front.computeVertexNormals();

  // sisi belakang = cermin sisi depan (balik urutan segitiga).
  const back = front.clone();
  back.scale(1, 1, -1);
  const bi = back.getIndex()!;
  for (let i = 0; i < bi.count; i += 3) {
    const t = bi.getX(i + 1);
    bi.setX(i + 1, bi.getX(i + 2));
    bi.setX(i + 2, t);
  }
  back.computeVertexNormals();

  const g = new THREE.Group();
  g.add(new THREE.Mesh(front, mat), new THREE.Mesh(back, mat));

  // 3) Jahitan tepi: tabung tipis pipih mengelilingi bintang.
  const curve = new THREE.CatmullRomCurve3(outline.map((p) => new THREE.Vector3(p.x, p.y, 0)), true);
  const seamGeo = new THREE.TubeGeometry(curve, hemat ? 120 : 240, 0.035, 5, true);
  const seam = new THREE.Mesh(seamGeo, mat);
  seam.scale.z = 0.7;
  g.add(seam);

  // 4) Ekor katup pipih di sudut dalam bawah.
  const bottomInner = 0.56 * 0.82; // sudut dalam yang sudah dibulatkan sedikit masuk
  const valve = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.025), mat);
  valve.position.set(0, -bottomInner - 0.17, 0);
  g.add(valve);

  return g;
}

/** Jarak dari titik tengah bintang ke ujung bawah ekor katup (untuk mengikat tali). */
export const FOIL_STAR_TAIL = 0.56 * 0.82 + 0.38;
