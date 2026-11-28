# Design system KAPASITAS™

Satu acuan visual untuk seluruh halaman. Ubah nilai di `frontend/src/style.css` (bagian `:root`), jangan di tiap halaman.

## Karakter
Modern, bersih, profesional, ramah. Banyak ruang kosong. Kesan **marketplace penyewaan aset**, bukan aplikasi makanan. Foto/ilustrasi aset adalah visual utama.

## Logo dan banner
Logo: huruf K dengan cincin orbit (vektor, `components/Logo.vue`). Biru `#2456C7` di latar terang, putih di latar gelap. Beri ruang bebas minimal setinggi 1/2 logo di sekelilingnya. Cara mengganti: `frontend/src/assets/brand/README.md`.
Banner beranda (`.hero`): latar selalu berada di belakang konten dan mengikuti ukuran hero.
- Laptop/desktop: gambar menutup hero (`object-fit: cover`, rata kiri-bawah agar produk tidak terpotong). Tinggi hero `clamp(34rem, 40vw, max(34rem, 800px))`.
- Layar sangat lebar: gambar tajam di tengah (maks. 2300px); sisi kiri-kanan diperpanjang dengan warna tepi gambar (`hero-edge-*.webp`), tidak diregangkan.
- Tablet/HP (<= 980px): gambar jadi latar di dasar hero dengan rasio asli 2:1, memudar ke atas; teks di atasnya.
- Dasar hero selalu memudar (`.hero-fade`) ke warna halaman agar transisi ke bagian bawah halus.
- Skala: ukuran `rem` membesar otomatis di layar >= 1920px (17px) sampai >= 5000px (30px).

## Warna
| Token | Nilai | Dipakai untuk |
|---|---|---|
| `--blue` | `#2456C7` | tombol utama, tautan, angka harga |
| `--blue-700` | `#1B43A0` | hover tombol utama |
| `--light` | `#DCE7FA` | latar ikon, tombol lembut, placeholder |
| `--blue-50` | `#EEF3FC` | latar kotak total, menu aktif |
| `--navy` | `#0E1B3D` | judul, kotak "perlu tindakan", chip aktif, CTA gelap |
| `--bg` | `#F5F6FA` | latar halaman |
| `--ink` | `#202938` | teks isi |
| `--muted` | `#5B6577` | teks pendukung |
| Amber `#F2A93B` | aksen kecil di ilustrasi | satu titik aksen per gambar |

Status booking: Menunggu = amber, Disetujui = biru, Dibayar = indigo, Selesai = hijau, Ditolak = merah, Dibatalkan = abu.

## Tipografi
- Judul: **Bricolage Grotesque** (650-750). Isi: **Figtree** (400-650). Keduanya dipaketkan lewat `@fontsource`, tanpa permintaan ke Google.
- Judul beranda memakai `clamp(2rem, 4.5vw, 3.1rem)`; judul seksi 1.4-1.9rem; isi 16px.

## Bentuk
Radius: kecil 8px, input/tombol kecil 10px, kartu 16px, kartu hero 24px, tombol dan chip = pil (999px). Garis pembatas 1px `--line`; bayangan hanya untuk elemen yang melayang (kartu hero, kartu booking lengket).

## Komponen
`Badge` (status), `AssetCard`, `Scene` (ilustrasi), `BookingFlow` (tahap booking), `StatusBar` (sebaran status), `ReasonDialog` (konfirmasi dengan alasan), `Pager`, `Icon` (set ikon garis 24px).
Kelas gaya: `.btn-primary|soft|ghost|danger`, `.card`, `.kpis`, `.todo` (satu kotak biru tua per halaman untuk hal yang perlu ditindak), `.chips`, `.empty`, `.timeline`.

## Ilustrasi dan foto
1. Foto asli dari Provider selalu didahulukan.
2. Tanpa foto, `Scene.vue` menampilkan ilustrasi sesuai kategori (`assets/illustrations/scenes.js`). Tidak pernah ikon kosong.
3. Gaya ilustrasi: bentuk datar, sudut membulat, palet biru per kategori, satu aksen amber.
4. Foto produk realistis untuk demo: taruh file `oven.jpg`, `mixer.jpg`, `vacuum.jpg`, `press.jpg`, `camera.jpg`, `lights.jpg`, `studio.jpg`, `coworking.jpg` di satu folder, lalu jalankan `db:seed:demo` dengan `DEMO_PHOTOS_DIR=<folder>`. Pakai foto milik sendiri atau berlisensi bebas (misalnya Unsplash/Pexels) dan cantumkan sumbernya.

## Aturan halaman
- Satu tindakan utama per layar; tindakan berbahaya (batal, tolak) memakai `.btn-danger` dan selalu meminta alasan.
- Status ditulis dengan kata, bukan hanya warna. Semua input punya label. Fokus keyboard terlihat.
- Tabel di layar kecil bergulir ke samping di dalam wadahnya; halaman tidak boleh melebar.
