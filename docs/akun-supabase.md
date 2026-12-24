# Akun: cara menyambungkan ke Supabase

> Update 24 Des 2026: hosting pindah ke **Vercel** (lihat [`pindah-vercel.md`](pindah-vercel.md)), dan **masuk lewat tautan email ditunda** (tombolnya disembunyikan, `EMAIL_LINK = false` di `AuthPages.tsx`). Untuk sekarang cukup login Google, jadi belum perlu layanan pengirim email.

Kerangka akun sudah ada di kode. Selama kunci Supabase **belum diisi**, aplikasi tetap memakai **mode pratinjau** (akun hanya di perangkat, seperti sekarang). Begitu kunci diisi, mode sungguhan langsung aktif.

## Yang sudah jadi (di kode)

| Bagian | File |
|---|---|
| Sambungan ke Supabase: masuk (tautan email & Google), profil, keluar, hapus akun, catatan pemakaian, berhenti promo | `app/src/lib/cloud.ts` |
| Halaman masuk/daftar/akun memakai sambungan itu | `app/src/components/AuthPages.tsx` |
| Halaman berhenti berlangganan (`/berhenti/?t=…`) | `app/src/app/berhenti/page.tsx` |
| Wajib masuk sekali sebelum setup (hanya di mode sungguhan) | `app/src/components/Operator.tsx` (`LoginGate`) |
| Tabel, aturan keamanan, fungsi | `supabase/migrations/0001_akun.sql` |
| Kunci dibaca dari Environment Variables Vercel saat build | (diatur di dasbor Vercel) |

### Cara kerjanya
- **Masuk sekali** (Google atau tautan email, tanpa password). Data akun disalin ke perangkat, jadi setelah itu **show jalan tanpa internet**. Sesi diperpanjang otomatis saat online.
- **Data peserta tidak pernah dikirim.** Server hanya menyimpan data penyelenggara (nama, email, perusahaan, peran, jenis acara, persetujuan promo + waktunya, waktu setuju kebijakan privasi) dan **angka** pemakaian (acara dibuat, undian sungguhan; gladi tidak dihitung).
- **Pemakaian offline tetap tercatat:** dicatat dulu di perangkat, dikirim saat online.
- **Keamanan (Row Level Security):** tiap akun hanya bisa membaca/mengubah datanya sendiri; email selalu diambil dari akun masuk (tidak bisa dipalsukan); catatan pemakaian tidak bisa diubah/dihapus dari aplikasi; token berhenti-langganan tidak terlihat oleh aplikasi. Sudah diuji di Postgres lokal (14 skenario).
- **Akun pratinjau lama** di perangkat tidak dianggap sudah masuk; pengguna masuk ulang sekali.

## Langkah pemasangan

Semua langkah di bawah butuh login kamu (akun designer). Ganti `<production>` dan `<staging>` dengan alamat Vercel yang sudah jadi.

1. **Buat project Supabase** 👤: supabase.com → masuk → **New project**, paket **Free**, region **Southeast Asia (Singapore)**. Simpan password database di tempat aman.
2. **Undang Pak Adi sebagai Owner** 👤: Organization settings → **Team** → *Invite* → email Pak Adi → peran **Owner**.
3. **Jalankan skema** 👤: Dashboard → **SQL Editor** → tempel isi `supabase/migrations/0001_akun.sql` → **Run**. Aman dijalankan ulang.
4. **Alamat aplikasi** 👤 (Authentication → **URL Configuration**):
   - Site URL: `https://<production>/`
   - Redirect URLs (tambahkan semua):
     - `https://<production>/masuk/`
     - `https://<staging>/masuk/`
     - `http://localhost:3000/masuk/`
5. **Login Google** 👤:
   1. console.cloud.google.com (akun designer) → buat project baru, misalnya "Doorprize".
   2. **APIs & Services → OAuth consent screen**: tipe *External*, isi nama aplikasi, email dukungan, logo (opsional), link kebijakan privasi `https://<production>/privasi/`. Selama tahap uji, tambahkan email penguji di *Test users*.
   3. **Credentials → Create credentials → OAuth client ID** → tipe **Web application**.
      - Authorized JavaScript origins: `https://<production>`, `https://<staging>`
      - Authorized redirect URI: `https://<id-project>.supabase.co/auth/v1/callback` (salin dari Supabase: Authentication → Sign In / Providers → Google).
   4. Salin **Client ID** & **Client Secret** → tempel langsung di Supabase (Authentication → Sign In / Providers → **Google** → Enable). Jangan kirim lewat chat/email.
6. **Isi kunci di Vercel** 👤: project Vercel → Settings → **Environment Variables**, centang Production & Preview:
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL (Supabase → Settings → API / Data API)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = kunci **anon / publishable** (aman ditaruh di aplikasi; data dilindungi aturan keamanan di atas). **Jangan** pakai kunci `service_role` / secret.
7. **Redeploy** (Vercel → Deployments → ⋯ → Redeploy). Mode akun sungguhan aktif: aplikasi minta masuk Google sekali sebelum setup.
8. Kabari saya untuk tes bareng dengan server sungguhan.

**Catatan paket gratis:** project Supabase gratis bisa di-*pause* otomatis kalau tidak ada aktivitas selama 7 hari (bisa dinyalakan lagi dari dasbor). Untuk tahap uji tidak masalah; sebelum rilis perlu dibahas lagi.

**Nanti, kalau login lewat email diaktifkan:** isi SMTP dari layanan pengirim email (Authentication → Emails → SMTP Settings), ubah teks email *Magic Link* ke bahasa Indonesia, lalu ubah `EMAIL_LINK` ke `true`.

## Membaca data (untuk tim)
Dari SQL Editor:
- `select * from ringkasan_bulanan;` → akun aktif, acara, undian per bulan.
- `select * from penerima_promo;` → daftar yang setuju email promosi, beserta token untuk tautan berhenti: `https://<production>/berhenti/?t=<unsubscribe_token>`.

## Asumsi yang perlu dicek
- Rate limit & harga layanan email pengirim: cek saat memilih layanan.
- Kebijakan privasi masih draf; teksnya menunggu final dari Pak Adi.
