# Akun: cara menyambungkan ke Supabase

Kerangka akun sudah ada di kode. Selama kunci Supabase **belum diisi**, aplikasi tetap memakai **mode pratinjau** (akun hanya di perangkat, seperti sekarang). Begitu kunci diisi, mode sungguhan langsung aktif.

## Yang sudah jadi (di kode)

| Bagian | File |
|---|---|
| Sambungan ke Supabase: masuk (tautan email & Google), profil, keluar, hapus akun, catatan pemakaian, berhenti promo | `app/src/lib/cloud.ts` |
| Halaman masuk/daftar/akun memakai sambungan itu | `app/src/components/AuthPages.tsx` |
| Halaman berhenti berlangganan (`/berhenti/?t=…`) | `app/src/app/berhenti/page.tsx` |
| Wajib masuk sekali sebelum setup (hanya di mode sungguhan) | `app/src/components/Operator.tsx` (`LoginGate`) |
| Tabel, aturan keamanan, fungsi | `supabase/migrations/0001_akun.sql` |
| Kunci dibaca dari GitHub Secrets saat build | `.github/workflows/pages.yml` |

### Cara kerjanya
- **Masuk sekali** (Google atau tautan email, tanpa password). Data akun disalin ke perangkat, jadi setelah itu **show jalan tanpa internet**. Sesi diperpanjang otomatis saat online.
- **Data peserta tidak pernah dikirim.** Server hanya menyimpan data penyelenggara (nama, email, perusahaan, peran, jenis acara, persetujuan promo + waktunya, waktu setuju kebijakan privasi) dan **angka** pemakaian (acara dibuat, undian sungguhan; gladi tidak dihitung).
- **Pemakaian offline tetap tercatat:** dicatat dulu di perangkat, dikirim saat online.
- **Keamanan (Row Level Security):** tiap akun hanya bisa membaca/mengubah datanya sendiri; email selalu diambil dari akun masuk (tidak bisa dipalsukan); catatan pemakaian tidak bisa diubah/dihapus dari aplikasi; token berhenti-langganan tidak terlihat oleh aplikasi. Sudah diuji di Postgres lokal (14 skenario).
- **Akun pratinjau lama** di perangkat tidak dianggap sudah masuk; pengguna masuk ulang sekali.

## Langkah pemasangan (setelah akses diberikan)

1. **Buat project Supabase** (region Singapore paling dekat). Undang developer sebagai anggota.
2. **Jalankan skema:** Dashboard → SQL Editor → tempel isi `supabase/migrations/0001_akun.sql` → Run. Aman dijalankan ulang.
3. **Alamat aplikasi** (Authentication → URL Configuration):
   - Site URL: `https://idrissoundjakarta.github.io/Doorprize-app/`
   - Redirect URLs (tambahkan semua):
     - `https://idrissoundjakarta.github.io/Doorprize-app/masuk/`
     - `https://idrissoundjakarta.github.io/Doorprize-app/staging/masuk/`
     - `http://localhost:3000/masuk/`
   - Kalau nanti pindah domain (Vercel / domain sendiri), tambahkan `https://<domain>/masuk/`.
4. **Login Google** (Authentication → Sign In / Providers → Google):
   - Di Google Cloud Console: buat OAuth Client ID tipe *Web application*. Authorized redirect URI: `https://<id-project>.supabase.co/auth/v1/callback`.
   - Tempel Client ID & Client Secret ke Supabase. Isi juga OAuth consent screen (nama aplikasi, logo, link kebijakan privasi).
5. **Pengirim email** (Authentication → Emails → SMTP Settings): isi dari layanan pengirim email (contoh: Resend, Brevo, Postmark). Tanpa ini Supabase hanya mengirim sedikit email per jam. Ubah juga teks email tautan masuk ke bahasa Indonesia (Email Templates → Magic Link).
6. **Isi kunci di GitHub:** repo → Settings → Secrets and variables → Actions → New repository secret:
   - `SUPABASE_URL` = Project URL (Settings → API)
   - `SUPABASE_ANON_KEY` = kunci `anon` / *publishable* (aman ditaruh di aplikasi; yang dilindungi aturan keamanan di atas). **Jangan** pakai kunci `service_role`.
   - Opsional: `SUPABASE_URL_STAGING` & `SUPABASE_ANON_KEY_STAGING` kalau staging mau project terpisah.
7. Jalankan ulang deploy (push apa saja ke `staging`). Mode sungguhan aktif.

## Membaca data (untuk tim)
Dari SQL Editor:
- `select * from ringkasan_bulanan;` → akun aktif, acara, undian per bulan.
- `select * from penerima_promo;` → daftar yang setuju email promosi, beserta token untuk tautan berhenti: `https://idrissoundjakarta.github.io/Doorprize-app/berhenti/?t=<unsubscribe_token>`.

## Asumsi yang perlu dicek
- Rate limit & harga layanan email pengirim: cek saat memilih layanan.
- Kebijakan privasi masih draf; teksnya menunggu final dari Pak Adi.
