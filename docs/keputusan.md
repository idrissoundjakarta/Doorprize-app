# Arahan kerja: aplikasi doorprize (handoff dari sesi brainstorming)

> Dokumen sumber keputusan proyek, disalin dari handoff sesi brainstorming (18 Nov 2026). Perubahan keputusan dicatat di sini.

## 0. Cara bekerja dengan saya

- Kamu melanjutkan proyek yang sudah dibrainstorm di sesi lain. Semua keputusan sejauh ini ada di dokumen ini. **Jangan ulang brainstorming untuk hal yang sudah diputuskan**, kecuali kamu melihat masalah nyata. Kalau begitu, sampaikan alasannya.
- **Jangan langsung membangun hal besar tanpa persetujuan saya.** Ikuti urutan kerja di bagian 6. Tiap tahap yang ada tanda ✋ menunggu persetujuan saya dulu.
- Pakai bahasa Indonesia santai. Saya desainer, bukan programmer. Jelaskan istilah teknis dengan bahasa sederhana. Kalau ada pilihan, beri rekomendasi beserta trade-off-nya, jangan cuma daftar opsi.
- Pisahkan **fakta** dari **asumsi**. Asumsi ditandai supaya bisa divalidasi ke calon pengguna.
- **Produk ini sepenuhnya terpisah dari Soundjakarta.** Jangan pakai apa pun dari Soundjakarta: aset, warna, font, logo, design system, maupun skill. Kalau ada skill bernama "soundjakarta-…" yang aktif di akun ini, abaikan dan jangan dimuat.

## 1. Latar belakang

- Di event corporate (gathering, gala dinner, family day), undian doorprize bukan sekadar memilih pemenang. Tampilannya juga bagian dari pengalaman acara.
- Tools gratis seperti Wheel of Names terasa terbatas tampilan dan kustomisasinya, dan bisa menampilkan iklan.
- Pernah ada klien yang minta solusi door prize yang lebih menarik. Penawaran vendor waktu itu sekitar Rp3,5 juta untuk aplikasi plus operator. **Ini baru satu data, bukan harga pasar.**

## 2. Arah produk

- **Brand sendiri.** Nama produk belum ditentukan, jadi nama repo `doorprize-app` sementara.
- **Pengguna:** EO atau PIC perusahaan menyiapkan dan menjalankan undian sendiri. Ke depan, produk ini juga bisa dijual sebagai add-on layanan event bersama operator.
- **Model bisnis belum diputuskan.** Hipotesis awalnya: bayar per event untuk PIC corporate, langganan untuk EO/agency, versi gratis dengan watermark untuk akuisisi. Belum perlu dikerjakan di MVP.
- **Fokus saat ini:** engine dan flow show visual. Akun, pembayaran, dan multi-event menyusul.

## 3. Keputusan yang sudah diambil

### 3.1 Engine: cue list + tombol NEXT

- Dari daftar sesi dan hadiah, engine menyusun urutan adegan secara otomatis. Operator cukup menekan **NEXT** (keyboard atau clicker presentasi).
- Tiap adegan bersifat:
  - **Auto:** animasi jalan sendiri lalu lanjut otomatis (contoh: undian berputar).
  - **Hold:** berhenti menunggu operator, karena MC sedang bicara (contoh: showcase hadiah, nama pemenang).
- Prinsipnya: **tempo acara dipegang MC, bukan aplikasi.**
- Rancang engine supaya fitur yang ditunda (batch, eliminasi, claim timer, dll.) bisa ditambahkan belakangan tanpa bongkar ulang.

### 3.2 Sesi sebagai wadah

- Ada tombol **+ Tambah sesi**. Tiap sesi punya nama (misalnya "Sesi 1", "Grand Prize"), daftar hadiah di dalamnya, dan background opsional.
- Alasannya: kalau hadiahnya banyak, doorprize biasanya dibagi beberapa sesi sepanjang acara, supaya penonton nggak bosan dan tetap penasaran sampai akhir.
- **Opener sesi:** kartu judul singkat ("SESI 2") sebelum hadiah pertama di sesi itu.
- **Teaser di looping:** di antara sesi, looping menampilkan "Sesi berikutnya: …" plus foto hadiah unggulannya (bisa dibuat samar).

### 3.3 Flow adegan MVP

```
[Looping + teaser sesi berikutnya]
      │ NEXT
[Opener sesi] ── auto
      │
[Showcase hadiah] ── hold (MC membahas hadiah)
      │ NEXT
[Ready] ── hold (“500 peserta siap diundi”)
      │ NEXT
[Undi] ── auto
      │
[Reveal pemenang] ── hold
      ├─ Hangus (pemenang tidak hadir) → catat → kembali ke [Ready]
      └─ NEXT (sah):
           ├─ hadiah yang sama masih tersisa → langsung ke [Undi] (tanpa showcase ulang)
           ├─ hadiah habis, masih ada hadiah lain di sesi → [Showcase hadiah berikutnya]
           └─ sesi selesai → [Looping]
```

- **Pemenang maju ke panggung** untuk mengambil hadiah.
- **Koreksi wajib ada:** tombol **Hangus → undi ulang** di layar reveal. Pemenang yang hangus tetap tercatat dan dikeluarkan dari undian.
- **Default:** satu orang/nomor hanya bisa menang satu kali.
- **Keadilan:** pemenang dipilih dengan pengacakan kriptografis (misalnya `crypto.getRandomValues`). Animasi hanya cara *menampilkan* hasilnya.

### 3.4 Peserta

- **Yang paling sering dipakai nomor kupon, tapi bisa juga nama.** Nomor tampil sebagai identitas utama. Kalau data nama tersedia, nama tampil di bawah nomor saat reveal.
- **Sumber data:**
  - Generate rentang nomor kupon (misalnya 001–500)
  - Paste dari Excel, atau upload xlsx/csv
- Pilih kolom mana yang jadi Nomor, Nama, dan info tambahan (misalnya divisi).
- Bersihkan data: deteksi duplikat, baris kosong, nama terlalu panjang (otomatis disingkat di layar).

### 3.5 Hadiah

- Nama, jumlah, foto, urutan. Semua hadiah ada di dalam sesi.

### 3.6 Gaya undian MVP (2 gaya)

1. **Buka digit:** nomor terbuka digit demi digit. Kesannya formal, cocok untuk nomor kupon. Ini gaya bawaan.
2. **Slot reel:** gulungan nomor/nama vertikal yang melambat ke pemenang. Kesannya meriah.

### 3.7 Tampilan: 3 layer

```
3. BRAND       logo client, judul acara      ← tetap di semua adegan
2. KONTEN      nomor/nama, hadiah            ← berubah & dianimasikan per adegan
1. BACKGROUND  gambar / video looping        ← bisa beda per acara, sesi, atau adegan
```

- **Pustaka background:** pengguna bisa upload beberapa gambar (JPG/PNG) atau video looping (MP4).
- **Pengaturan bertingkat, supaya orang awam tetap paham:**
  1. **Default acara:** satu background untuk semua. Kalau cuma punya satu aset, berhenti di sini.
  2. **Per sesi (opsional):** misalnya sesi grand prize pakai background khusus.
  3. **Per adegan (opsional):** misalnya looping pakai video tenang, undi/reveal pakai video yang lebih intens.
- **Peredup background** (slider), supaya teks tetap terbaca.
- **Warna tema otomatis** diambil dari background. Untuk video, ambil dari salah satu frame-nya. Tetap bisa diubah manual.
- **Logo** client dan **judul acara**.
- **3 template bawaan berupa background generatif**, yaitu animasi yang digambar oleh kode (cahaya, gradien, partikel halus), lengkap dengan paket warna dan font. Kelebihannya: warnanya bisa ikut brand client, ukuran file hampir nol, dan loop-nya mulus dengan sendirinya. Usulan tema: **Gala Emas** (formal), **Neon Party** (meriah), **Corporate Navy** (bersih).
- **Template video** dibuat terpisah (lihat `docs/arahan-aset-video.md`) dan akan masuk belakangan sebagai template tambahan atau premium.

### 3.8 Operasional

- **Harus bisa jalan offline** saat undian. Internet di venue tidak bisa diandalkan.
- MVP cukup **satu laptop**, layar ditampilkan fullscreen ke LED/proyektor.
- Kontrol pakai **keyboard dan clicker presentasi**. Clicker biasanya mengirim tombol PageDown/PageUp, Panah, atau B.
- **Export daftar pemenang** ke CSV/Excel, termasuk yang hangus.
- Data tersimpan otomatis, jadi kalau aplikasi tertutup atau ter-refresh, posisi show tidak hilang.

## 4. Ditunda (sudah dicatat, jangan dikerjakan di MVP)

- **Batch:** banyak pemenang keluar sekaligus dalam satu papan, untuk hadiah massal. Ini fitur pertama yang ditambahkan setelah MVP kalau ternyata undian terasa lambat saat hadiahnya puluhan.
- **Eliminasi untuk grand prize:** peserta gugur bertahap (semua → 50 → 10 → 3 → 1) dengan jeda MC di tiap tahap.
- **Claim + timer:** "Silakan maju ke panggung" dengan hitung mundur sebelum hangus.
- Hitung mundur 3-2-1 di adegan Ready
- Recap pemenang di akhir sesi
- ~~Layar operator terpisah dari layar output (dua layar)~~ → dipindah ke MVP (lihat bagian 8)
- Aturan kelayakan per hadiah (misalnya grand prize hanya untuk karyawan tetap) dan penguncian data untuk audit
- Gaya undian tambahan (roda, sorot grid, bola 3D, kocokan arisan, kapsul gacha, dll.)
- Mystery prize (pemenang diundi dulu, lalu memilih kotak hadiah)
- Check-in peserta lewat QR, interaksi penonton lewat HP
- HP sebagai remote operator (prioritas pertama setelah MVP, lihat bagian 8)
- Akun, pembayaran, dashboard banyak event, white-label

## 5. Pertanyaan terbuka dan asumsi

- **Pilihan teknologi belum diputuskan.** Syarat offline dan penyimpanan video berukuran besar menentukan apakah cukup aplikasi web/PWA atau perlu aplikasi desktop. Ini dibahas di tahap 2.
- Nama dan identitas visual produk belum ada. Untuk sementara, pakai tampilan netral untuk UI pengaturan.
- **Asumsi:** EO/PIC mau dan mampu menyiapkan undian sendiri tanpa operator.
- **Asumsi:** laptop di venue bisa memutar video 1080p sambil menjalankan animasi undian dengan lancar.
- Rasio layar LED di venue bervariasi. Layout harus tetap aman di layar yang lebih lebar atau lebih sempit dari 16:9.

## 6. Urutan kerja

1. **Siapkan repo:**
   - Simpan isi dokumen ini sebagai `docs/keputusan.md`.
   - Buat `CLAUDE.md` berisi ringkasan proyek dan aturan kerja dari bagian 0.
   - Buat `README.md` singkat.
   - Rencanakan struktur folder untuk aplikasi dan `assets-video/`.
2. **Pilihan teknologi** ✋: usulkan 2–3 opsi dengan trade-off (offline, penyimpanan video, performa animasi, kemudahan dipakai orang awam, kemudahan dikembangkan nanti), lalu beri rekomendasi.
3. **Spesifikasi adegan MVP** ✋: dokumen 1–2 halaman di `docs/spesifikasi-adegan.md`. Untuk tiap adegan, tuliskan:
   - data yang tampil
   - sifatnya (auto/hold) dan transisinya
   - slot visual per layer
   - pola timing (masuk, tahan, keluar)
   - tombol operator yang berlaku
4. **Prototipe engine** ✋: visual seadanya (kotak dan teks), yang penting flow-nya bisa saya coba seperti operator di acara: sesi, NEXT, hold, hangus/undi ulang, langsung undi untuk hadiah yang sama.
5. **Visual dan animasi:** 3 layer, pustaka background bertingkat, warna otomatis, 3 template generatif, 2 gaya undian, animasi tiap adegan.
6. **Uji:** pakai data contoh (misalnya 500 nomor kupon, 3 sesi, 10 hadiah) dan video contoh. Render screenshot tiap adegan, cek keterbacaan di ukuran layar yang berbeda, lalu saya coba sendiri.

## 7. Referensi: prototipe awal (opsional)

Sebelum brainstorming, sempat dibuat prototipe satu file HTML. Kalau saya upload ke repo sebagai `reference/prototype-v0.html`, gunakan hanya sebagai referensi teknik, bukan sebagai dasar desain. Yang sudah terbukti jalan di sana:

- Wheel yang selalu berhenti tepat di pemenang yang sudah dipilih lebih dulu secara acak
- Pengambilan palet warna dari gambar
- Penyimpanan otomatis ke browser
- Confetti dan suara yang dibuat lewat kode (WebAudio)

**Jangan dibawa:** kredit dan font Soundjakarta, flow tanpa sesi, dan 5 gaya undian sekaligus.

## 8. Keputusan lanjutan (18 Nov 2026)

- **Teknologi:** aplikasi web (PWA, bisa di-install dan jalan offline) di Chrome/Edge, dibangun dengan **Next.js** (mode static export). Background dan efek digambar live dengan **WebGL**. Nomor/nama tetap berupa teks HTML yang dianimasikan di atasnya supaya tajam. Bagian penyimpanan dibuat sebagai lapisan terpisah. Font disertakan di dalam aplikasi, tidak dimuat dari internet.
- **MVP tanpa upload background (video maupun gambar).** Tampilan memakai 3 template generatif WebGL. Upload video background menjadi fitur update berikutnya. Alasannya: aplikasi perlu cepat jadi.
- **Yang bisa dikustom di MVP:** daftar peserta, logo klien, foto hadiah, serta **warna dan font** yang dipilih saat setup supaya mendekati KV klien. Font dipilih dari koleksi bawaan (offline). Upload font sendiri ditunda.
- Karena tidak ada upload background, "warna tema otomatis dari background" (3.7) diganti dengan pemilihan warna manual. Opsi tambahan yang diusulkan: upload KV hanya untuk mengambil palet warna (gambarnya tidak ditampilkan).
- **Tidak pakai wheel/roda** sebagai gaya undian, termasuk di daftar gaya tambahan nanti. Gaya undian harus terasa eksklusif dan mahal, layak sebagai aplikasi berbayar.
- **Opsi "pilih sebagai pemenang"** (pemenang ditentukan manual): **ditunda, tidak dikerjakan di MVP.** Engine tetap menyimpan catatan sumber tiap hasil (`acak`/`manual`) supaya bisa ditambahkan nanti.
- **Upload KV untuk ambil palet warna** masuk MVP sebagai **opsi sampingan di setup**. KV hanya dipakai untuk menyarankan palet, tidak ditampilkan di layar show. Pengguna tetap bisa mengubah warna manual.
- **Mode dua layar masuk MVP sebagai mode utama:** jendela operator di laptop, jendela show fullscreen di LED/proyektor. **Mode satu layar jadi cadangan** (panel operator kecil di atas layar show, tombol M).

- **Tampilan UI operator & setup: terang, mengikuti referensi minimalis** (19 Nov 2026, menggantikan gading): warna utama Lunar Shadow `#282828`, dasar Clean White `#FFFFFF` dan Gray Whisper `#F7F7F7`, font UI **Sora**, kartu membulat besar. **Aksen identitas: Champagne `#E8CB7D` + Rose Quartz `#EBC2B5`**, hanya untuk logo, badge pemenang, progres, dan dekorasi, **tidak untuk tombol**. Tombol dan status memakai **warna fungsi** sesuai artinya: lanjut/sah = jade `#A9D3B9` (teks `#2F7A55`), hangus/hapus = merah lembut `#FBE6E2` (teks `#B4483D`), peringatan = oranye, info = biru. Status selalu memakai ikon + teks. Lihat `docs/styleframes/ui-sistem-warna.html`. Mode gelap untuk UI menyusul di update berikutnya. Tampilan **layar LED tidak ikut tema UI**: warnanya mengikuti KV/brand klien.
- **Gerak di semua adegan:** selain animasi masuk/keluar, adegan *hold* tetap punya gerak halus (foto hadiah melayang, cahaya mengalir, kilau sesekali) supaya tidak garing saat MC bicara. Saat nomor/nama pemenang tampil, gerak dibuat lebih kalem supaya tetap terbaca.
- **Confetti + suara di Reveal** (lebih heboh untuk Grand Prize).
- **Gaya undian jadi 5** (tetap tanpa wheel): **Buka digit** (bawaan, formal), **Slot reel** (meriah), **Amplop emas** (elegan, ala malam penghargaan, tanpa adegan kocok), **Debu emas** (partikel emas pelan berkumpul jadi nomor), **Sorot cahaya** (nomor seperti ukiran pelat logam, disapu cahaya). Tiap gaya berdiri sendiri, jadi bisa direvisi atau dihapus kalau tidak cocok. Sorot grid ditunda (kurang elegan, sulit dibaca untuk peserta >1.000).

- **Versi mobile = HP sebagai remote operator** (23 Nov 2026). Laptop tetap menjalankan show di LED, operator memegang HP untuk NEXT / Hangus / Layar hitam dan melihat adegan berikutnya. **Dikerjakan setelah MVP.** Rencana teknis: aplikasi dibungkus jadi aplikasi desktop (Tauri/Electron) yang menjalankan server kecil di laptop; HP tersambung lewat hotspot laptop (tanpa internet) dengan scan QR. Selama MVP, remote = clicker presentasi. Persiapan sejak sekarang: UI setup & operator dibuat responsif, dan perintah operator sudah lewat satu jalur (`app/src/lib/channel.ts`) sehingga remote HP tinggal disambungkan ke jalur yang sama.
- **Mode HP masuk MVP** (23 Nov 2026, menggantikan "setup/show dari HP belum direncanakan"): seluruh doorprize bisa dibuat dan dijalankan dari HP, dari setup sampai export. Aplikasi responsif; show di HP memakai mode satu layar dengan kontrol sentuh (tap = lanjut, tahan = menu), layar dijaga tetap menyala, background otomatis hemat di HP. HP disambung ke LED lewat kabel USB-C→HDMI (paling stabil) atau screen mirroring. Rekomendasi pemakaian: acara kecil–menengah; gala besar tetap laptop + clicker. Remote HP untuk laptop tetap setelah MVP.
- Aplikasi di App Store/Play Store: belum direncanakan.

- **Memindahkan data HP → laptop: ditunda** (24 Nov 2026). Usulan yang sudah dibahas: (A) file "paket acara" yang dikirim lewat WhatsApp/Drive, lalu dibuka di laptop, tanpa server; (B) kode acara 6 digit, perlu server; (C) akun + sinkron otomatis, digabung dengan fitur akun. Rekomendasi saat dikerjakan nanti: A dulu, C setelah MVP. B/C menyimpan data pribadi peserta di server, jadi kepatuhan UU PDP perlu dicek dulu. Fokus sekarang: engine & UX.

- **UX awal & pengaman sebelum show** (24 Nov 2026):
  - Halaman awal: **Buat acara baru** (mulai kosong, dipandu Setup) atau **Coba dengan data contoh** (ditandai "Data contoh" di jendela operator).
  - **Cek sebelum show**: error (✕) memblokir mulai show (belum ada peserta/hadiah, hadiah > peserta); peringatan (!) tidak memblokir (sesi kosong, hadiah tanpa nama/foto, judul kosong, peserta hampir habis); info (i). Klik baris = langsung ke langkah Setup terkait.
  - Perubahan peserta/sesi **tersimpan otomatis selama show belum dimulai**; konfirmasi hanya kalau show sudah berjalan.
  - Tombol "Mulai acara baru" di Setup (dengan konfirmasi).
  - Layar pemenang menyambung dari animasi undi (tanpa jeda kosong).
  - **Mode gladi**: tombol Mulai gladi (hanya sebelum ada hasil asli) / Selesai gladi. Selama gladi ada tanda kecil "GLADI" di layar LED, banner di operator, export dinonaktifkan; saat selesai semua hasil gladi dihapus dan show kembali ke awal.
  - **Urutan show (cue list)** di jendela operator: semua adegan dari awal sampai penutup per sesi (Looping, Opener, Showcase, Ready, Undi n/m), status selesai / LIVE / berikutnya / dilewati, gulung otomatis ke adegan sekarang, lompat sesi dari sini.

- **Elemen 3D** (24 Nov 2026): dibuat live dengan **Three.js** (library di atas WebGL), bentuk dibuat dari kode, warna ikut palet KV, dimuat hanya saat dipakai. Referensi gaya dari gambar stok (Magnific/Pinterest) hanya sebagai inspirasi, tidak memakai asetnya. Urutan: (1) gaya undian ke-6 **Kado kejutan** ✓, (3) podium 3D + sorot lampu di Showcase, (2) ornamen 3D (balon, kado kecil, pita) di layar pemenang, jumlah & jenis ikut template. Asumsi: tetap lancar di laptop kantor & HP menengah; mode hemat sebagai cadangan.

### Rencana MVP (ringkas)

1. Setup: sesi & hadiah (nama, jumlah, foto, urutan), peserta (generate rentang / paste / upload xlsx-csv, pilih kolom, bersihkan data), brand (logo, judul acara), tampilan (template generatif, warna, font, opsi ambil palet dari KV), gaya & tempo undian.
2. Engine cue list: Looping → Opener → Showcase → Ready → Undi → Reveal, hangus/undi ulang, simpan otomatis.
3. Show: 3 layer (background WebGL, konten HTML, brand), 3 template generatif, 5 gaya undian, gerak di semua adegan, confetti + suara.
4. Operator: mode dua layar (utama) dan satu layar (cadangan), keyboard & clicker, export pemenang CSV/Excel.
5. Offline (PWA) ✓: service worker menyimpan semua file aplikasi setelah dibuka sekali; versi lama tidak dihapus selama masih ada jendela terbuka (show yang berjalan tidak terganggu pembaruan).
6. Keamanan saat acara & nilai jual (30 Nov 2026) ✓:
   - **File acara (.doorprize):** simpan/buka seluruh acara (peserta, hadiah & foto, logo, tema, frame LED, hasil undian) dalam satu file, untuk cadangan dan pindah laptop. Bisa dibuka dari halaman awal. Ini cara manual; sinkron otomatis HP → laptop tetap ditunda.
   - **Kualitas efek "Otomatis" (bawaan):** tiap jendela show mengukur kelancaran animasi; kalau di bawah ±38 fps selama 3 detik, efek 3D/confetti/background diringankan dan diingat di perangkat itu. Pilihan lain: Selalu tinggi / Selalu hemat.
   - **Volume & senyap** di panel operator (juga di menu Mode HP), tombol **S** = senyap.
   - **Sheet "Bukti Undian"** di export Excel: cara pemenang dipilih, sidik jari SHA-256 daftar peserta, dan jumlah peserta yang ikut di tiap undian.
   - **Cek data peserta saat upload:** nomor kehilangan 0 di depan (bisa disamakan sekali klik), nomor rusak format ilmiah Excel, nama sama dengan nomor berbeda.
   - Asumsi untuk divalidasi: ambang 38 fps cocok untuk LED venue; klien korporat menghargai laporan bukti undian.
7. Revisi UI/UX Setup (1 Des 2026) ✓:
   - Teks yang sudah diisi berwarna gelap; contoh (placeholder) jauh lebih pucat.
   - **Grand prize** ditandai per sesi (tombol di Sesi & hadiah, badge champagne); data lama tetap dikenali dari nama "grand".
   - Semua tempat gambar (logo, KV, frame LED, foto hadiah) memakai ikon kamera + tanda tambah.
   - **Warna dipisah**: Teks (nomor & judul, kilau nomor, nama, teks samar) dan Objek & background (background tengah/pinggir, objek utama, kilau objek). Objek = 3D, bokeh, amplop, sorot, cincin, dll.
   - "Pakai warna bawaan template" diganti **Acak warna** (kombinasi serasi, mendekati warna KV kalau KV sudah diupload, teks dijaga terbaca) + tombol "Sebelumnya".
   - Peserta: urutan **Upload file → Paste data → Buat nomor kupon**.
   - **Objek di layar** (Gaya undian): Showcase = podium bertingkat / panggung bundar / podium kotak / tanpa podium; Layar pemenang = balon & kado / kado & pita / bintang foil / confetti saja / polos.
8. Showcase & Kado kejutan (1 Des 2026) ✓:
   - Kamera podium **rendah, hampir sejajar mata**; podium lebar di sepertiga bawah. Foto hadiah **berdiri di podium** (sedikit menutupi tepi atasnya) dengan bayangan kontak + pantulan samar.
   - **Foto produk tanpa latar (PNG transparan)** terdeteksi otomatis → tampil tanpa kartu, langsung berdiri di podium. Hapus latar otomatis di aplikasi tidak dikerjakan (berat, hasil tidak selalu rapi).
   - **Kado kejutan** saat dibuka: tutup terlempar, dinding mekar seperti kelopak, kilatan + sinar memancar, kado mini/hati/bintang/pita emas menyembur ke kiri-kanan lalu melayang, confetti foil. Terang sesaat lalu meredup supaya angka terbaca. Referensi stok hanya inspirasi.
   - Ditunda: pilihan objek "Panggung + kado" (kado kecil di sekeliling podium).
9. Percikan emas / pyro (2 Des 2026) ✓:
   - Hanya **cold spark (percikan emas)**; semburan api ditolak karena terkesan murah.
   - Layar pemenang: 4 air mancur dari bawah (2 tinggi di pinggir, 2 pendek di dalam), penuh ±2,5 dtk lalu mengecil supaya MC bisa bicara, padam ±9 dtk. Suara desis + letupan kecil. Warna ikut palet objek.
   - Pengaturan: bawaan **Hanya Grand prize** (Semua pemenang / Tidak ada), bisa diubah per hadiah (Percikan: ikut acara / ya / tidak).
10. Uji sebelum launch & alur branch (2 Des 2026):
    - Uji LED (otomatis, browser): 1920×640 (3:1), 1920×1080, 1024×768 → area show 16:9 di tengah, frame rapi, teks pemenang tidak terpotong, tata letak ikut berubah tanpa refresh. Nama panjang dibatasi 60% lebar supaya tidak menimpa ornamen.
    - Uji clicker lewat keyboard: PageDown/→/Spasi lanjut, PageUp mundur, B layar hitam, H×2 hangus (hanya di layar pemenang), Manual satu tekan = satu digit, tombol ditahan = satu tekan. Uji fisik (clicker & LED asli) tetap perlu.
    - **Branch:** `staging` untuk semua otak-atik; `main` = production (nanti di Vercel), hanya di-merge dari `staging` setelah dites. Sampai pindah ke Vercel, GitHub Pages masih dari `main`.
11. Amplop emas Manual 3 langkah (2 Des 2026): **Buka segel → Keluarkan kartu (masih terbalik, sisi belakang berpola ★) → Balik kartu** (nomor muncul). Auto memakai urutan yang sama (kartu keluar terbalik lalu berbalik sendiri).
12. Acak warna = pasangan warna KV (2 Des 2026): acak diambil dari 18 pasangan yang lazim di KV usaha/acara (Navy & Emas, Biru tua & Kuning, Merah & Putih, Biru muda & Pink, Teal & Coral, Krem & Coklat, dll.). Warna dominan → background & objek kedua; warna pasangan → nomor & objek utama, sehingga dua warna berselang-seling (balon dua warna). Dengan KV: dipilih dari 4 pasangan paling mirip. Ada juga deretan "kombinasi populer" untuk dipilih langsung.
13. Alur kerja & akun (7 Des 2026):
    - ~~**Vercel ditunda sampai benar-benar siap rilis.**~~ Diganti poin 20: pindah ke Vercel sekarang.
    - **Akun penyelenggara: tahap tampilan dulu** (belum tersambung Supabase). Halaman: Masuk/daftar (email + tautan, opsi Google), Lengkapi data (nama, email, perusahaan, peran, jenis acara, setuju kebijakan privasi [wajib], email promosi [opsional, opt-in]), Akun (profil, pemakaian bulan ini, berhenti langganan, keluar, hapus akun), Kebijakan privasi (draf, perlu tinjauan hukum). Data akun pratinjau disimpan di perangkat saja; ditandai "Pratinjau tampilan". Login tidak memblokir pemakaian aplikasi.
    - Masih menunggu keputusan atasan: login wajib/opsional, metode login, penyusun kebijakan privasi, proyek Supabase.
14. Acak warna dirapikan (15 Des 2026): deretan contoh kombinasi dihapus (cukup tombol Acak warna + label nama kombinasi). Kombinasi latar terang dibuat lebih berani: objek memakai versi jenuh/gelap tiap warna dengan kontras minimal ±2,5 terhadap latar (sebelumnya 1,2–1,6). "Pink & Rose gold" diganti "Blush & Burgundy"; pink di "Biru muda & Pink" dibuat lebih terang. Dijaga lewat tes otomatis untuk semua kombinasi.
15. Font (15 Des 2026):
    - **21 font bawaan** (lisensi OFL, bebas komersial) dikelompokkan: Elegan & mewah, Modern & korporat (termasuk Plus Jakarta Sans & Poppins), Meriah & playful, Tegas & display. Font hanya diunduh saat dipakai; yang dipilih otomatis ikut tersimpan untuk offline (yang bawaan template di-precache). Duplikat font di build dihapus.
    - **Upload font sendiri** (font brand) di dalam pemilih font: .ttf/.otf/.woff/.woff2 maks 5 MB, dicek bisa dibaca & punya angka 0–9, disimpan di perangkat, ikut di file acara, dipakai juga di jendela LED. Ada pengingat lisensi font brand.
    - Tidak membuat "ambil font dari Google Fonts saat acara" (butuh internet di venue).
16. Showcase "Panggung + kado" (15 Des 2026) ✓: pilihan objek baru: panggung bundar dikelilingi kado 3D (warna satu keluarga dengan latar, pita warna objek) + bingkai kubus emas tipis; kado muncul memantul. Bentuk kado mengikuti kado kertas asli: hampir kubus, tutup tebal menjorok, kertas doff, pita satin glossy, pita kupu-kupu pom-pom; bayangan nyata (dimatikan di mode hemat). Bentuk kado di three/giftShapes.ts agar bisa dipakai ulang. Revisi: bingkai kubus garis diganti kado warna terbalik (sempat dikira kado rusak); pita pom-pom lebih padat (3 lapis, pita menguncup di ikatan & sedikit terpuntir) + 2 ekor pita menjuntai; sisi kado bergradasi gelap ke bawah; kado "hidup": pita bernapas pelan, ekor berayun, kado bergoyang sangat halus, dan kilau lampu kecil menyapu kado bergantian. Mode hemat kini tetap memakai pita lengkap (yang dihemat hanya bayangan & resolusi).
17. Layar pemenang pilih-campur (15 Des 2026) ✓: objek pemanis layar pemenang sekarang bisa dipilih lebih dari satu (Balon, Bintang foil, Kado, Pita serpentin, Confetti), dikombinasi bebas; tidak memilih apa pun = layar polos. Acara lama tetap tampil sama (preset lama dipetakan otomatis). Objek showcase tetap pilih satu. Kado di layar pemenang kini memakai bentuk kado yang sama dengan "Panggung + kado". Balon bintang foil dibuat ulang mengikuti foto balon foil asli: lengan gemuk, sisi agak cekung, ujung lancip lembut, menggembung dengan lipatan halus dari sudut dalam, jahitan tepi berkerut, katup tempat tali, dan pantulan "studio" supaya kilau foilnya kontras (three/foilStar.ts; bentuk dihitung sekali per halaman).
18. Paket suara (24 Des 2026, disetujui Pak Adi lewat brief Days) — di staging untuk dicek:
    - **3 pilihan: Elegan, Meriah, Boom.** Satu pilihan berlaku untuk semua suara di acara (pembuka, layar hadiah, undian sesuai tempo, tiap angka, angka terakhir, pemenang, pemenang grand). Tiap pilihan punya tombol **▶ Dengar**. Letaknya di Setup → Gaya → Suara, di atas volume. Default: Elegan.
    - Bunyi alat musik dari rekaman orkestra asli **VSCO-2-CE (lisensi CC0, bebas komersial)**; efek ledakan/kembang api di Boom dibuat lewat kode. Skrip pembuatnya di `assets-sfx/`.
    - Layar hadiah sekarang ikut berbunyi (singkat & pelan supaya tidak menabrak MC).
    - Offline: paket yang dipilih diunduh & disimpan otomatis dari jendela operator (±1 MB per paket, tidak memperberat kunjungan pertama). Kalau file belum sempat tersimpan, bunyi lama yang dibuat lewat kode dipakai sebagai cadangan, jadi show tidak pernah senyap.
    - Keras ketiga paket disamakan supaya ganti paket tidak bikin volume melonjak.
19. Kerangka akun Supabase (24 Des 2026) — sudah di kode, **belum aktif** (menunggu akses project Supabase, Google OAuth, dan pengirim email). Selama kunci kosong, aplikasi tetap mode pratinjau. Panduan pemasangan & cara kerjanya: [`docs/akun-supabase.md`](akun-supabase.md).
20. Repo private, hosting pindah ke Vercel, login email ditunda (24 Des 2026, keputusan Pak Adi lewat email Days) — **menggantikan "Vercel ditunda sampai benar-benar siap rilis" di poin 13**:
    - Repo dijadikan private (calon produk jualan). Hosting tes pindah ke **Vercel sekarang**: `main` = production, `staging` = preview (`NEXT_PUBLIC_APP_NS=staging`). GitHub Pages dimatikan setelah Vercel jalan. Langkahnya: [`docs/pindah-vercel.md`](pindah-vercel.md).
    - Commit harus atas nama pemilik akun Vercel (paket gratis + repo private).
    - Akun: project Supabase dibuat dengan akun designer (paket gratis), Pak Adi diundang sebagai Owner. **Login cukup Google**; masuk lewat tautan email **ditunda** (tombol disembunyikan, belum perlu layanan pengirim email). Kunci Supabase diisi di Environment Variables Vercel.
    - Sound effect: Pak Adi merasa paket di staging masih kurang; bahan pengganti dari Drive (pack SFX berbayar + ElevenLabs). **Tidak di-push sebelum repo private.** Isi staging belum boleh digabung ke `main`. *(Perlu konfirmasi: aturan "terpisah total dari Soundjakarta" di CLAUDE.md vs. asal pack SFX tersebut.)*
