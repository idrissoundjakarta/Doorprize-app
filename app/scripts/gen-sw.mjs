// Dijalankan setelah `next build`: membuat out/sw.js berisi daftar semua file aplikasi
// supaya bisa disimpan di browser dan dipakai tanpa internet (offline).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const OUT = new URL("../out/", import.meta.url).pathname;
const SKIP = new Set(["sw.js", ".nojekyll", "404.html"]);
// Font: hanya yang dipakai bawaan (template & UI) disimpan di awal. Font lain disimpan otomatis
// saat pertama dipakai (service worker menyimpan setiap file yang diambil).
const fontList = JSON.parse(readFileSync(new URL("../src/show/fontList.json", import.meta.url), "utf8"));
const PRECACHE_FONTS = new Set(fontList.filter((f) => f.precache).flatMap((f) => f.faces.map((x) => `fonts/${x.file}`)));

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const hash = createHash("sha256");
const files = [];
for (const p of walk(OUT).sort()) {
  let rel = relative(OUT, p).split(sep).join("/");
  if (SKIP.has(rel) || rel.endsWith(".txt") || rel.startsWith("_not-found")) continue;
  if (rel.startsWith("fonts/") && !PRECACHE_FONTS.has(rel)) continue;
  // Paket suara: tidak disimpan di awal (±1 MB per paket). Paket yang dipilih diambil & disimpan
  // otomatis oleh aplikasi. Isinya tetap ikut menentukan versi, supaya suara baru ikut terbarui.
  if (rel.startsWith("sfx/")) {
    hash.update(rel).update(readFileSync(p));
    continue;
  }
  hash.update(rel).update(readFileSync(p));
  // Halaman: simpan dengan alamat yang dibuka pengguna ("./" dan "show/").
  if (rel === "index.html") rel = "./";
  else if (rel.endsWith("/index.html")) rel = rel.slice(0, -"index.html".length);
  files.push(rel);
}
const version = hash.digest("hex").slice(0, 12);
const tpl = readFileSync(new URL("./sw.template.js", import.meta.url), "utf8");
writeFileSync(join(OUT, "sw.js"), tpl.replace("__NS__", process.env.NEXT_PUBLIC_APP_NS || "").replace("__VERSION__", version).replace("__FILES__", JSON.stringify(files)));
const kb = Math.round(files.reduce((n, f) => n + statSync(join(OUT, f.endsWith("/") || f === "./" ? join(f, "index.html") : f)).size, 0) / 1024);
console.log(`sw.js: versi ${version}, ${files.length} file (${kb} KB) disiapkan untuk offline`);
