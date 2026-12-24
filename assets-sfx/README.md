# Paket suara (sound effect)

Tiga paket suara aplikasi: **Elegan**, **Meriah**, **Boom**. Hasil jadinya ada di `app/public/sfx/<paket>/<cue>.mp3`.

## Sumber bunyi

- Alat musik: rekaman asli dari **VS Chamber Orchestra: Community Edition (VSCO-2-CE)**, https://github.com/sgossner/VSCO-2-CE. Lisensinya **CC0 1.0** (domain publik), jadi boleh dipakai komersial tanpa wajib mencantumkan sumber.
- Efek non-musik di paket Boom (dentuman bass, siulan roket, ledakan, percikan, desis naik): dibuat lewat kode di `boom.py`.

## Daftar cue (sama untuk semua paket)

| File | Kapan diputar |
|---|---|
| `pembuka` | Adegan pembuka sesi |
| `layar-hadiah` | Layar hadiah (showcase) muncul |
| `undian-cepat` / `undian-normal` / `undian-dramatis` | Undian berjalan (4 / 6 / 8 detik, ikut tempo) |
| `angka-1` … `angka-7` | Tiap angka/langkah terbuka (nadanya naik) |
| `angka-terakhir` | Angka/langkah terakhir |
| `pemenang` / `pemenang-grand` | Pemenang keluar (grand = sesi hadiah utama) |

## Membuat ulang

1. Clone VSCO-2-CE (±5 GB) ke `/home/user/sgossner/vsco-2-ce` (atau ubah `ROOT` di `lib.py`).
2. `pip install numpy scipy soundfile`
3. Jalankan: `python3 elegan.py out/elegan`, `python3 meriah.py out/meriah`, `python3 boom.py out/boom`.
4. Ubah ke MP3 128 kbps, dengan penyeimbang keras antar paket (Elegan −3,1 dB, Meriah −0,8 dB, Boom 0 dB):
   `ffmpeg -i out/elegan/pemenang.wav -af volume=-3.1dB -b:a 128k app/public/sfx/elegan/pemenang.mp3` (dan seterusnya untuk semua file).

File `0-contoh-urutan` hanya untuk didengar, tidak masuk aplikasi.
