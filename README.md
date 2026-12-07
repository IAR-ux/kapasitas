# KAPASITAS™

Marketplace penyewaan aset produktif untuk UMKM, pelaku usaha, dan individu. Proyek Akhir **DGT1.62.7009 Pengembangan Web**, Program Studi Bisnis Digital, Fakultas Ekonomi dan Bisnis, Universitas Negeri Padang (Kelas Rabu 202613670046, Kelompok 1).

| Informasi | Detail |
|---|---|
| **Aplikasi live** | https://kapasitas-eta.vercel.app/ |
| **Cek kesehatan API** | https://kapasitas-eta.vercel.app/api/health |
| **Versi rilis** | `v1.0.0` |
| **Profil tim di aplikasi** | https://kapasitas-eta.vercel.app/#/tim |

> Kredensial akun evaluasi untuk pengajar tidak dicantumkan di README ini. Lihat lampiran Laporan Akhir.

---

## 1. Masalah, target pengguna, dan solusi

**Masalah.** UMKM dan pelaku usaha sering membutuhkan peralatan produksi, dapur, atau konten hanya sesekali, sementara biaya untuk membelinya cukup besar. Di sisi lain, banyak aset produktif yang tidak digunakan sepanjang waktu.

**Target pengguna.** UMKM, pelaku usaha, dan individu yang membutuhkan atau memiliki aset produktif. Sumatera Barat menjadi wilayah target awal, tetapi platform tidak dibatasi pada wilayah tersebut.

**Solusi.** Penyewa dapat mencari dan memesan aset, pemilik aset dapat menyetujui dan menyewakannya, sedangkan Admin mengawasi aktivitas platform. Pembayaran di dalam aplikasi masih berupa simulasi dan belum menggunakan payment gateway sungguhan.

### Tiga pilar proyek

| Pilar | Penerapan |
|---|---|
| **Teknologi** | REST API Express 5, PostgreSQL (Neon), JWT dan bcrypt, pengaturan hak akses berdasarkan peran, perhitungan harga dan komisi di backend, serta mekanisme pencegahan overbooking. |
| **Bisnis** | Penyewa dapat menggunakan aset tanpa harus membelinya. Pemilik memperoleh peluang pendapatan tambahan dari aset yang dimiliki. Model pendapatan platform menggunakan komisi 5% dari total sewa yang dibebankan kepada pemilik aset. |
| **Sosial** | Empat indikator dampak dihitung dari database dan ditampilkan sebagai simulasi: pendapatan tambahan pemilik aset, tingkat pemanfaatan aset, penghematan penyewa dibandingkan membeli, dan jumlah UMKM yang terlibat. |

### Kejujuran data

Transaksi, komisi, dan indikator dampak dalam aplikasi menggunakan pembayaran simulasi serta data uji/demo. Tidak ada angka yang berasal dari transaksi uang sungguhan. Angka target dalam dokumen lain harus dibedakan dari hasil aktual.

---

## 2. Fitur utama

| Peran | Fitur |
|---|---|
| **Publik** | Melihat kategori dan aset, pencarian dan filter, simulasi harga, serta halaman profil tim. |
| **Penyewa** | Melakukan booking, pembayaran simulasi, pembatalan atau pengajuan pembatalan, konfirmasi penyelesaian, memberikan ulasan, dan melihat riwayat transaksi. |
| **Pemilik aset (Provider)** | Menambah, mengubah, menonaktifkan, dan menghapus aset secara soft delete; mengunggah foto aset; menerima atau menolak booking; mengonfirmasi pengembalian; melihat pendapatan bersih dan indikator dampak. |
| **Admin** | Mengelola pengguna dan kategori, memoderasi aset, mengelola booking, memantau transaksi, serta melihat pendapatan platform, indikator dampak, dan log aktivitas. |

Satu akun pengguna dapat berperan sebagai Penyewa sekaligus Pemilik aset. Akun Admin dibuat melalui skrip seed, bukan melalui pendaftaran biasa.

Foto pada halaman listing aset diunggah langsung oleh Provider sebagai pemilik aset. Setiap aset dapat memiliki maksimal lima foto.

---

## 3. Teknologi

- **Frontend:** Vue 3, Vite, Vue Router (`frontend/`)
- **Backend:** Node.js 22, Express 5, REST API (`src/`, titik masuk `server.js`)
- **Database:** PostgreSQL menggunakan `pg`; lokal untuk pengembangan dan Neon untuk produksi (`database/migrations/`)
- **Keamanan:** JWT, bcryptjs, Helmet, CORS, rate limiting, validasi input, dan role-based access control
- **Deployment:** Vercel dan Neon

Catatan: kode backend berada di folder `src/`, bukan folder `backend/`.

---

## 4. Menjalankan secara lokal

### Prasyarat

- Node.js 22 atau lebih baru
- PostgreSQL 14 atau lebih baru

### Instalasi

```powershell
# 1. Buat database PostgreSQL kosong, misalnya kapasitas_dev.

# 2. Siapkan konfigurasi
copy .env.example .env
# Isi DATABASE_URL, JWT_SECRET, ADMIN_EMAIL, dan ADMIN_PASSWORD.

# 3. Instal dependensi
npm install
npm --prefix frontend install

# 4. Siapkan database
npm run db:migrate
npm run db:seed:admin
npm run db:seed:demo

# 5. Jalankan aplikasi
npm run dev:all
```

Alternatif menjalankan frontend dan backend secara terpisah:

```powershell
# Terminal 1 - Backend
npm run dev

# Terminal 2 - Frontend
npm --prefix frontend run dev
```

Secara default, backend berjalan di `http://127.0.0.1:3000` dan frontend di `http://127.0.0.1:5173`.

Konfigurasi lingkungan dapat dilihat pada `.env.example`. Gunakan nilai rahasia milik sendiri dan jangan membagikan file `.env`.

### Pengujian otomatis

Siapkan database pengujian lokal dengan nama yang berakhiran `_test`, lalu sesuaikan koneksi pada `.env.test`.

```powershell
# Migrasi database pengujian
node scripts/migrate.js

# Jalankan pengujian
npm test
```

Terdapat **42 integration tests** yang mencakup hak akses per peran, perhitungan harga dan komisi, anti-overbooking, batas pembayaran 12 jam, aturan pembatalan, penyelesaian booking, ulasan, moderasi, indikator dampak, soft delete, dan constraint database.

Sistem pengujian menolak berjalan apabila nama database tidak berakhiran `_test`.

---

## 5. Deployment (Vercel dan Neon)

### Neon

1. Buat project PostgreSQL di Neon.
2. Salin connection string database.
3. Jalankan migrasi database dari komputer lokal menggunakan konfigurasi koneksi Neon.
4. Jalankan seed Admin.

### Vercel

1. Hubungkan repository GitHub KAPASITAS™ ke Vercel.
2. Gunakan direktori utama repository sebagai Root Directory.
3. Atur environment variables untuk Production.

| Variabel | Keterangan |
|---|---|
| `DATABASE_URL` | Connection string database Neon |
| `JWT_SECRET` | Secret acak minimal 32 karakter |
| `TRUST_PROXY_HOPS` | `1` |
| `PLATFORM_COMMISSION_PERCENT` | `5` (opsional) |
| `PAYMENT_WINDOW_MINUTES` | `720` (opsional) |
| `CRON_SECRET` | Opsional |

Setelah deployment, periksa halaman utama dan endpoint `/api/health`. Endpoint tersebut digunakan untuk memastikan API dan koneksi database berjalan.

---

## 6. Keputusan dan asumsi desain

| Topik | Keputusan |
|---|---|
| Peran pengguna | Satu akun dapat menjadi Penyewa dan Pemilik aset. Admin dibuat melalui seed. |
| Harga sewa | Harga satuan dikalikan durasi dan jumlah unit. Perhitungan dilakukan di backend dan disimpan sebagai snapshot pada booking. |
| Komisi | Default 5% dari total sewa, dibebankan kepada pemilik aset dan dihitung backend. |
| Dampak sosial | Dihitung dari data database dan ditampilkan dengan label simulasi. |
| Jenis pengguna | UMKM, pelaku usaha, atau individu. Digunakan untuk statistik dampak, bukan untuk menentukan hak akses. |
| Sewa harian dan per jam | Perhitungan tanggal harian menggunakan WIB (UTC+7). Sewa per jam hanya tersedia untuk kategori yang mendukungnya. Batas maksimal adalah 90 hari atau 72 jam. |
| Ketersediaan stok | Booking dengan status tertentu mengunci stok. Saat Provider menerima booking, stok diperiksa kembali untuk mencegah overbooking. |
| Batas pembayaran | Batas waktu pembayaran adalah 12 jam. Pembatalan otomatis diproses melalui mekanisme aplikasi. |
| Penghapusan aset | Menggunakan soft delete agar riwayat booking tetap tersimpan. Aset dengan booking berjalan tidak dapat dihapus. |
| Foto aset | Maksimal lima foto per aset, disimpan dalam database dengan format WebP dan ukuran maksimal 1280 piksel. |
| Moderasi | Aset yang dimoderasi Admin tidak ditampilkan di marketplace. |
| Token | JWT disimpan di localStorage dengan masa berlaku 8 jam. Perubahan password, penonaktifan akun, atau logout-all membuat token lama ditolak. |
| Routing frontend | Menggunakan hash routing agar tautan langsung dapat diakses pada deployment Vercel. |

---

## 7. Struktur proyek

```text
database/migrations/   Migrasi skema database
scripts/               Skrip migrasi dan seed
src/                   Backend: konfigurasi, database, middleware,
                       routes, dan services
tests/                 Pengujian integrasi menggunakan node:test
frontend/src/          Frontend: views, components, router, dan lib
docs/                  Dokumentasi, ERD, arsitektur, dan tangkapan layar
```

---

## 8. Ringkasan API

Respons API menggunakan format JSON berikut:

```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

Untuk respons gagal:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Pesan kesalahan"
  }
}
```

| Area | Endpoint utama |
|---|---|
| Auth | `POST /api/auth/register`, `/login`, `/logout-all`; `GET/PUT /api/auth/me`; `PUT /api/auth/password` |
| Publik | `GET /api/categories`, `/api/assets`, `/api/assets/:id`; `POST /api/bookings/quote` |
| Penyewa | `POST/GET /api/bookings`; `GET /api/bookings/:id`; endpoint pembatalan, pembayaran, konfirmasi penyelesaian, dan ulasan; `GET /api/renter/dashboard`, `/transactions` |
| Pemilik | `GET/POST /api/provider/assets`; `GET/PUT/DELETE /api/provider/assets/:id`; pengelolaan foto dan status aset; dashboard, booking, transaksi, dan dampak |
| Admin | Dashboard, pengguna, aset, booking, transaksi, log, dan kategori melalui `/api/admin/` |

---

## 9. Tim pengembang

| Nama | NIM | GitHub | Tanggung jawab |
|---|---|---|---|
| Amanah Kurnia Kasih | 23367004 | [kasihkurnia](https://github.com/kasihkurnia) | Project Manager |
| Imam Abdul Rahim | 24367041 | [IAR-ux](https://github.com/IAR-ux) | Frontend dan Backend Developer |
| Rafli Trinanda Kurnia | 24367081 | [raflitrinandakurnia](https://github.com/raflitrinandakurnia) | Frontend Developer |
| Mutiara Afifah Nabila | 23367037 | [mutiaraafifah221-cmyk](https://github.com/mutiaraafifah221-cmyk) | Konfigurasi Vercel |
| Dini Ayu Lestari | 23367063 | [milkitamax](https://github.com/milkitamax) | Konfigurasi Node |

---

## 10. Transparansi penggunaan AI

AI digunakan sebagai alat bantu selama proses pengembangan. Keputusan akhir, pemeriksaan, dan pengujian tetap menjadi tanggung jawab tim.

| Alat AI | Ruang lingkup bantuan | Verifikasi |
|---|---|---|
| ChatGPT | Membuat konsep logo awal dan membantu menyusun alur pengerjaan serta kebutuhan proyek. | Logo dimodifikasi menggunakan Canva. Alur pengerjaan dibandingkan dengan Panduan Proyek Akhir. |
| Claude | Membantu penulisan dan perbaikan kode, dokumentasi teknis, serta pembuatan empat ilustrasi kategori. | Kode diperiksa dan disesuaikan oleh tim, kemudian diuji melalui 42 integration tests dan pengujian manual pada aplikasi. |

Tim melakukan pengujian manual dengan mencoba fitur aplikasi secara langsung. Kode yang dihasilkan dengan bantuan AI juga diperiksa sebelum digunakan. Penggunaan AI tidak menggantikan tanggung jawab tim untuk memahami dan memastikan kode berjalan sesuai kebutuhan.

### Keamanan data dan kredensial

Selama proses pengembangan, file konfigurasi lokal `.env` sempat dibagikan dalam percakapan dengan platform AI untuk keperluan troubleshooting. File tersebut memuat konfigurasi koneksi database lokal, bukan kredensial database Neon produksi. JWT Secret telah diperbarui setelah kejadian tersebut.

Nilai kredensial aktif tidak dicantumkan dalam dokumentasi atau repository. Konfigurasi rahasia dikelola melalui environment variables. File `.env` tidak boleh dimasukkan ke repository publik.

---

## 11. Aset dan lisensi

| Aset | Sumber | Keterangan |
|---|---|---|
| Vue, Vue Router, Vite, dan plugin Vue | Proyek resmi masing-masing | MIT |
| Express, cors, helmet, express-rate-limit, jsonwebtoken, bcryptjs, pg | npm | MIT |
| sharp | npm | Apache-2.0 |
| Font Bricolage Grotesque dan Figtree | Fontsource | SIL Open Font License 1.1 |
| Logo K dan banner hero | Dibuat dengan bantuan ChatGPT, kemudian dimodifikasi menggunakan Canva | Hasil bantuan AI generatif |
| Empat ilustrasi kategori | Dibuat dengan bantuan Claude | Hasil bantuan AI generatif |
| Foto listing aset | Diunggah oleh Provider sebagai pemilik aset | Konten yang diberikan pengguna aplikasi |

---

## 12. Di luar cakupan MVP

Fitur berikut tidak termasuk dalam cakupan MVP KAPASITAS™:

- Paket mesin atau penyewaan aset dalam bentuk bundle.
- Production Capacity Matching.
- Maintenance dan Technical Support.
- Payment gateway atau pembayaran uang sungguhan.

---

**KAPASITAS™ — Platform penyewaan aset produktif.**