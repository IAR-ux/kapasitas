# Aset merek KAPASITAS

| File | Isi |
|---|---|
| `logo-path.txt` | data jalur vektor logo (K + cincin orbit). Dipakai `components/Logo.vue` sehingga warna mengikuti konteks (biru/putih). |
| `logo-mark.svg`, `logo-mark-white.svg`, `logo-mark-navy.svg` | logo mandiri untuk dokumen, slide, atau media sosial |
| `source/logo-original.png` | berkas asli dari tim (putih di latar hitam) |
| `hero-banner.webp` | foto banner beranda (peralatan dapur dan kamera) |
| `../illustrations/scenes.js` | 8 ilustrasi aset sebagai foto cadangan |

## Mengganti logo
1. Siapkan PNG: bentuk logo putih, latar hitam polos.
2. `pip install potracer pillow numpy`, lalu `python scripts/trace-logo.py logo.png` dari akar proyek.
3. Jika rasio lebar:tinggi logo berubah, sesuaikan `viewBox` di `components/Logo.vue` (sekarang `0 0 859 579`).
4. Jalankan ulang `npm --prefix frontend run dev` untuk melihat hasilnya.

## Mengganti banner beranda
Ganti `hero-banner.webp` (disarankan lebar 1600-1800 px, rasio 2:1, area kosong di sisi kanan untuk teks). Posisi gambar diatur di `style.css` (`.hero-bg`).
