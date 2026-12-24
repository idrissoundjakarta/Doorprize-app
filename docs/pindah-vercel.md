# Pindah hosting ke Vercel + repo private

Keputusan Pak Adi (email Days, 24 Des 2026): repo dijadikan **private**, hosting tes pindah ke **Vercel sekarang**. Ikuti urutannya supaya selalu ada link tes yang hidup. Bagian bertanda 👤 butuh login kamu (dasbor Vercel / GitHub / Google / Supabase).

Kode sudah siap untuk Vercel: `app/vercel.json` (perintah build, folder hasil `out`, `sw.js` tidak di-cache). Alamat file (font, suara) otomatis ikut alamat baru.

## 1. Simpan acara yang masih dipakai 👤
Data acara tersimpan per alamat web, jadi **tidak ikut pindah**. Di alamat lama (GitHub Pages), buka acara → **Simpan file acara**. Nanti dibuka lagi di alamat baru lewat halaman awal → *Buka file acara*.

## 2. Pasang di Vercel 👤
1. Buka vercel.com → **Sign Up** → paket **Hobby** (gratis) → **Continue with GitHub**, pakai akun GitHub pemilik repo.
2. **Add New… → Project** → pilih repo **Doorprize-app** → **Import**.
3. Isi pengaturan:
   - **Root Directory:** `app` (klik *Edit*, pilih folder `app`).
   - **Framework Preset:** biarkan *Other* (sudah diatur oleh `vercel.json`).
   - **Environment Variables:** jangan isi `NEXT_BASE_PATH` (dikosongkan).
4. **Deploy.** Setelah selesai, catat alamat production (contoh: `doorprize-app.vercel.app`).
5. Settings → **Environments / Git**: pastikan **Production Branch = `main`**. Branch lain (termasuk `staging`) otomatis jadi *Preview*.
6. Settings → **Environment Variables** → tambah:
   - `NEXT_PUBLIC_APP_NS` = `staging`, centang **Preview** saja (bukan Production).
7. Push sekali ke `staging` (atau klik *Redeploy*) supaya preview staging terbentuk. Alamat staging yang tetap ada di **Deployments → filter branch staging → Domains** (bentuknya `doorprize-app-git-staging-<akun>.vercel.app`).
8. Settings → **Deployment Protection** → matikan **Vercel Authentication**, supaya Pak Adi bisa membuka link staging tanpa login Vercel. Cek dari HP / browser yang tidak login Vercel.

## 3. Tes di alamat baru 👤
Di production & staging: Setup, Show, jendela LED, suara (tombol Dengar + Satu layar), font, dan mode offline (✓ Siap offline → matikan internet → buka ulang).

## 4. Baru jadikan repo private 👤
1. GitHub → repo → **Settings → General → Danger Zone → Change visibility → Private**.
2. Matikan workflow lama: **Actions** → *Deploy prototipe ke GitHub Pages* → ⋯ → **Disable workflow**; sama untuk *Perbarui pratinjau staging*. (Atau minta saya menghapus file `pages.yml` & `staging-preview.yml`.)
3. Minta saya mengganti link lama di README dengan alamat Vercel.

## 5. Tes satu push setelah private
Di Vercel gratis, commit dari repo private hanya di-deploy kalau **penulis commit = pemilik akun Vercel**. Saya atur git di sesi ini memakai nama & email akun GitHub kamu. Kalau deploy tetap ditolak, kabari dulu, **jangan langsung upgrade paket**.

## Setelah itu
- Sound effect baru boleh di-push ke staging. Gabung ke `main` menunggu Pak Adi mendengar & setuju.
- Supabase: alamat & kuncinya pakai Vercel, lihat [`akun-supabase.md`](akun-supabase.md).
- Balas email Days dengan link production & staging yang baru.
