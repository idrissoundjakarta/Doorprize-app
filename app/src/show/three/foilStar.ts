import * as THREE from "three";

/**
 * Balon foil bintang mengikuti foto referensi:
 * - lengan gemuk di pangkal, sisi agak cekung, ujung lancip tapi tidak tajam,
 * - menggembung: punggungan di tiap lengan, lipatan dari sudut dalam ke tengah,
 * - jahitan tepi yang berkerut (bergelombang kecil) + lipatan-lipatan pendek di dekat jahitan,
 * - katup pipih di sudut bawah untuk tali.
 * Bentuk dihitung sekali per adegan; tiap bintang memakai ulang geometrinya.
 * Titik tengah bintang di (0,0,0), ujung atas menghadap +Y.
 */
// Disimpan per halaman: bentuk cukup dihitung sekali (geometri yang sudah di-dispose
// otomatis diunggah ulang oleh three.js saat dipakai adegan berikutnya).
const kitCache = new Map<boolean, ReturnType<typeof buildKit>>();
export function makeFoilStarKit(hemat = false) {
  let kit = kitCache.get(hemat);
  if (!kit) {
    kit = buildKit(hemat);
    kitCache.set(hemat, kit);
  }
  return kit;
}

function buildKit(hemat: boolean) {
  const R = 1.25, r = 0.68;
  const N = hemat ? 240 : 400; // titik tepi
  // 1) garis tepi rapat: tiap sisi = kurva kuadrat cekung dari ujung ke sudut dalam.
  const raw: THREE.Vector2[] = [];
  const per = N / 10;
  for (let i = 0; i < 10; i++) {
    const a0 = (i / 10) * Math.PI * 2 + Math.PI / 2, a1 = ((i + 1) / 10) * Math.PI * 2 + Math.PI / 2;
    const r0 = i % 2 === 0 ? R : r, r1 = i % 2 === 0 ? r : R;
    const p0 = new THREE.Vector2(Math.cos(a0) * r0, Math.sin(a0) * r0);
    const p1 = new THREE.Vector2(Math.cos(a1) * r1, Math.sin(a1) * r1);
    const c = p0.clone().add(p1).multiplyScalar(0.5 * 0.94); // ditarik ke pusat → sisi cekung
    for (let k = 0; k < per; k++) {
      const t = k / per;
      raw.push(new THREE.Vector2(
        (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * c.x + t * t * p1.x,
        (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * c.y + t * t * p1.y,
      ));
    }
  }
  // haluskan sudut (ujung sedikit membulat, sudut dalam lebih lembut)
  let pts = raw;
  for (let it = 0; it < (hemat ? 18 : 40); it++) {
    pts = pts.map((p, i) => {
      const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
      return new THREE.Vector2((a.x + 2 * p.x + b.x) / 4, (a.y + 2 * p.y + b.y) / 4);
    });
  }
  const outline = pts;
  const n = outline.length;

  const distToEdge = (x: number, y: number) => {
    let best = Infinity;
    for (let i = 0; i < n; i += 4) {
      const a = outline[i], b = outline[(i + 4) % n];
      const abx = b.x - a.x, aby = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (y - a.y) * aby) / (abx * abx + aby * aby)));
      const dx = a.x + abx * t - x, dy = a.y + aby * t - y;
      best = Math.min(best, dx * dx + dy * dy);
    }
    return Math.sqrt(best);
  };

  // 2) permukaan depan (grid polar).
  const rings = hemat ? 16 : 30;
  const H = 0.36, D = 0.5;
  const pos: number[] = [];
  const rhoOf = (ri: number) => 1 - Math.pow(1 - ri / rings, 1.6);
  const xy = (ri: number, k: number) => [outline[k % n].x * rhoOf(ri), outline[k % n].y * rhoOf(ri)];
  const dist: number[][] = [];
  const z: number[][] = [];
  for (let ri = 0; ri <= rings; ri++) {
    dist.push([]); z.push([]);
    for (let k = 0; k < n; k++) {
      const [x, y] = xy(ri, k);
      const d = ri === rings ? 0 : distToEdge(x, y);
      const s = Math.min(d / D, 1);
      dist[ri].push(d);
      z[ri].push(H * Math.pow(1 - (1 - s) * (1 - s), 0.65));
    }
  }
  // haluskan permukaan → lipatan dari sudut dalam jadi lembut, tepi tetap 0
  for (let it = 0; it < (hemat ? 6 : 14); it++) {
    const nz = z.map((row) => row.slice());
    for (let ri = 1; ri < rings; ri++)
      for (let k = 0; k < n; k++) {
        const kk = Math.max(1, Math.round(n / 160)); // langkah sudut ~ sama rapat di semua resolusi
        nz[ri][k] = (z[ri][k] * 2 + z[ri - 1][k] + z[ri + 1][k] + z[ri][(k + kk) % n] + z[ri][(k - kk + n) % n]) / 6;
      }
    const c = z[1].reduce((a, v) => a + v, 0) / n; // pusat = rata-rata cincin pertama
    for (let k = 0; k < n; k++) nz[0][k] = c;
    for (let ri = 0; ri <= rings; ri++) z[ri] = nz[ri];
  }
  pos.push(0, 0, z[0][0]);
  for (let ri = 1; ri <= rings; ri++)
    for (let k = 0; k < n; k++) {
      const [x, y] = xy(ri, k);
      let h = z[ri][k];
      if (ri < rings) {
        // lipatan pendek dekat jahitan (tegak lurus tepi), hilang ke arah tengah
        const band = Math.max(0, 1 - Math.abs(dist[ri][k] - 0.04) / 0.05);
        h += 0.007 * Math.sin(k * ((Math.PI * 2) / 6) + Math.sin(k * 0.37) * 2) * band;
      } else h = 0;
      pos.push(x, y, h);
    }
  const idx: number[] = [];
  const at = (ri: number, k: number) => 1 + (ri - 1) * n + (k % n);
  for (let k = 0; k < n; k++) idx.push(0, at(1, k), at(1, k + 1));
  for (let ri = 1; ri < rings; ri++)
    for (let k = 0; k < n; k++) {
      const a = at(ri, k), b = at(ri, k + 1), c = at(ri + 1, k), d = at(ri + 1, k + 1);
      idx.push(a, c, d, a, d, b);
    }
  const front = new THREE.BufferGeometry();
  front.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  front.setIndex(idx);
  front.computeVertexNormals();
  const back = front.clone();
  back.scale(1, 1, -1);
  const bi = back.getIndex()!;
  for (let i = 0; i < bi.count; i += 3) {
    const t = bi.getX(i + 1);
    bi.setX(i + 1, bi.getX(i + 2));
    bi.setX(i + 2, t);
  }
  back.computeVertexNormals();


  // 3) jahitan berkerut: tabung pipih dengan jari-jari bergelombang.
  const seg = 6;
  const sp: number[] = [], si: number[] = [];
  for (let k = 0; k < n; k++) {
    const p = outline[k], q = outline[(k + 1) % n], o = outline[(k - 1 + n) % n];
    const tx = q.x - o.x, ty = q.y - o.y, tl = Math.hypot(tx, ty);
    const nx = ty / tl, ny = -tx / tl; // normal keluar (urutan berlawanan jarum jam)
    const rr = 0.022 * (1 + 0.25 * Math.sin(k * ((Math.PI * 2) / 4)) + 0.15 * Math.sin(k * 0.9));
    for (let j = 0; j < seg; j++) {
      const th = (j / seg) * Math.PI * 2;
      sp.push(p.x + nx * (0.012 + rr * Math.cos(th)), p.y + ny * (0.012 + rr * Math.cos(th)), rr * 0.55 * Math.sin(th));
    }
  }
  for (let k = 0; k < n; k++)
    for (let j = 0; j < seg; j++) {
      const a = k * seg + j, b = k * seg + ((j + 1) % seg), c = ((k + 1) % n) * seg + j, d = ((k + 1) % n) * seg + ((j + 1) % seg);
      si.push(a, c, d, a, d, b);
    }
  const seamGeo = new THREE.BufferGeometry();
  seamGeo.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
  seamGeo.setIndex(si);
  seamGeo.computeVertexNormals();

  // 4) katup pipih di sudut dalam bawah
  const bottom = outline.reduce((m, p) => (Math.abs(p.x) < 0.05 && p.y < m ? p.y : m), 0);
  const valveGeo = new THREE.BoxGeometry(0.09, 0.36, 0.012);
  valveGeo.translate(0, bottom - 0.16, 0);
  return {
    /** Jarak dari titik tengah bintang ke ujung bawah katup (untuk mengikat tali). */
    tail: -(bottom - 0.34),
    make(mat: THREE.Material) {
      const g = new THREE.Group();
      for (const geo of [front, back, seamGeo, valveGeo]) g.add(new THREE.Mesh(geo, mat));
      return g;
    },
  };
}

/**
 * Lingkungan pantulan "studio" untuk foil: ruang redup dengan softbox terang,
 * supaya kilau foil kontras (terang–gelap) seperti balon foil di foto.
 */
export function foilStudio() {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x4a4640);
  const box = (w: number, h: number, x: number, y: number, z: number, i: number) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.97, 0.9).multiplyScalar(i), side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    studio.add(m);
  };
  box(7, 4, -5, 4, 6, 7);
  box(3, 9, 7, 0, 3, 5);
  box(12, 3, 0, 8, -2, 4);
  box(8, 5, 0, -6, 6, 2.2);
  box(10, 8, 0, 0, -9, 2.5);
  box(2, 10, -8, -1, 0, 0.05);
  box(2, 10, 3, -1, 9, 0.05);
  return studio;
}
