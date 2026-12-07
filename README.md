# KAPASITAS™

Marketplace penyewaan aset produktif untuk UMKM, pelaku usaha, dan individu. Proyek Akhir **DGT1.62.7009 Pengembangan Web**, Program Studi Bisnis Digital, Fakultas Ekonomi dan Bisnis, Universitas Negeri Padang (Kelas Rabu 202613670046, Kelompok 1).

| | |
|---|---|
| **Aplikasi live** | https://kapasitas-eta.vercel.app/ |
| **Cek kesehatan API** | https://kapasitas-eta.vercel.app/api/health |
| **Versi final** | Tag `[ISI: v1.0.0]` / commit `[ISI: SHA 7 karakter pertama]` |
| **Profil Tim di aplikasi** | https://kapasitas-eta.vercel.app/#/tim |

> Kredensial akun evaluasi untuk pengajar **tidak** dicantumkan di sini. Lihat lampiran Laporan Akhir.

---

## 1. Masalah, target pengguna, dan solusi

**Masalah.** UMKM dan pelaku usaha sering butuh peralatan produksi, dapur, atau konten hanya sesekali, sementara membelinya mahal. Di sisi lain, banyak aset produktif menganggur sebagian waktunya.

**Target pengguna.** UMKM, pelaku usaha, dan individu yang membutuhkan atau memiliki aset produktif di berbagai kategori. Sumatera Barat menjadi wilayah target awal, tetapi platform tidak dibatasi pada wilayah itu.

**Solusi.** Penyewa mencari aset dan memesan, pemilik aset menyetujui dan menyewakan, Admin mengawasi platform. Pembayaran **hanya simulasi** di dalam aplikasi (tanpa payment gateway).

### Ringkasan tiga pilar

| Pilar | Wujud di proyek |
|---|---|
| **Teknologi** | REST API Express 5, PostgreSQL (Neon), JWT + bcrypt, hak akses per peran diverifikasi di backend, perhitungan harga, komisi, dan dampak dari database, anti-overbooking dengan penguncian baris, 42 tes integrasi. |
| **Bisnis** | Proposisi nilai: akses aset tanpa membeli, dan pendapatan tambahan dari aset menganggur. Model pendapatan: **komisi platform 5%** dari total sewa, dibebankan ke pemilik aset, dihitung backend. Struktur biaya: hosting gratis (Vercel, Neon), tanpa biaya payment gateway karena simulasi. |
| **Sosial** | Empat indikator dampak dihitung dari database dan diberi label **simulasi**: pendapatan tambahan pemilik aset, tingkat pemanfaatan aset, penghematan penyewa dibanding membeli, dan jumlah UMKM yang terlibat. |

### Kejujuran data

Semua transaksi, komisi, dan indikator dampak berasal dari **pembayaran simulasi** dan data uji/demo. Tidak ada angka yang berasal dari transaksi uang sungguhan. Angka target di dokumen lain dilabeli sebagai target, bukan hasil.

---

## 2. Fitur utama per peran

| Peran | Fitur |
|---|---|
| **Publik** | Jelajah kategori dan aset, pencarian dan filter, simulasi harga, halaman Profil Tim. |
| **Pengguna (Penyewa)** | Booking, bayar (simulasi), batal atau ajukan pembatalan, konfirmasi selesai, ulasan, riwayat transaksi. |
| **Pengguna (Pemilik aset)** | Tambah/ubah/nonaktifkan/hapus (soft delete) aset, unggah foto (maks. 5), terima atau tolak booking, konfirmasi pengembalian, pendapatan bersih dan indikator dampak miliknya. |
| **Admin** | Kelola pengguna (nonaktifkan/aktifkan), moderasi aset, kelola kategori, batalkan atau selesaikan booking, pantau transaksi, pendapatan platform (simulasi), indikator dampak, log aktivitas. |

Satu akun pengguna dapat menyewa sekaligus menyewakan. Admin dibuat lewat skrip seed, tidak lewat pendaftaran.

---

## 3. Teknologi

- **Frontend:** Vue 3, Vite, Vue Router (`frontend/`)
- **Backend:** Node.js 22, Express 5, REST API (`src/`, titik masuk `server.js`)
- **Database:** PostgreSQL (`pg`), lokal saat pengembangan dan Neon untuk produksi (`database/migrations/`)
- **Keamanan:** JWT, bcryptjs, Helmet, CORS, rate limit, validasi input, role-based access control
- **Deploy:** Vercel (frontend dan backend dalam satu repo, lihat `vercel.json`) + Neon

Catatan struktur: panduan menyarankan folder `backend/`; di proyek ini kode backend berada di `src/`, dan fungsinya setara.

---

## 4. Menjalankan di komputer sendiri

Prasyarat: Node.js 22+, PostgreSQL 14+.

```powershell
# 1) Buat database kosong, misalnya: kapasitas_dev
# 2) Siapkan konfigurasi
copy .env.example .env        # isi DATABASE_URL, JWT_SECRET (min. 32 karakter), ADMIN_EMAIL, ADMIN_PASSWORD
npm install
npm --prefix frontend install

# 3) Siapkan database
npm run db:migrate            # membuat tabel + 4 kategori + komisi/dampak/soft delete
npm run db:seed:admin         # membuat akun Admin dari ADMIN_EMAIL / ADMIN_PASSWORD
npm run db:seed:demo          # (opsional) data contoh, butuh DEMO_PASSWORD

# 4) Jalankan
npm run dev:all               # backend + frontend sekaligus
#   atau dua terminal:
npm run dev                   # backend  -> http://127.0.0.1:3000
npm --prefix frontend run dev # frontend -> http://127.0.0.1:5173
```

Variabel lingkungan lengkap ada di `.env.example` (termasuk `PLATFORM_COMMISSION_PERCENT=5` dan `PAYMENT_WINDOW_MINUTES=720`).

### Tes otomatis

```powershell
# buat database lokal kosong bernama kapasitas_test, salin .env.test.example menjadi .env.test, sesuaikan DATABASE_URL
$env:DATABASE_URL="postgresql://postgres:PASSWORD@localhost:5432/kapasitas_test"; node scripts/migrate.js
npm test
```

42 tes integrasi memverifikasi: hak akses per peran, rumus harga, komisi dan pembulatannya, anti-overbooking, batas bayar 12 jam, aturan pembatalan, penyelesaian dan ulasan, moderasi, indikator dampak, soft delete, dan constraint database. Tes menolak berjalan jika nama database tidak berakhiran `_test`.

---

## 5. Deployment (Vercel + Neon)

1. **Neon:** buat project, salin connection string (host berakhiran `-pooler`). Dari komputer, isi `.env` dengan `DATABASE_URL` Neon dan `JWT_SECRET` baru, lalu jalankan `npm run db:migrate` dan `npm run db:seed:admin`.
2. **Vercel:** *Add New, Project*, pilih repo, biarkan Root Directory di akar repo (`vercel.json` mendefinisikan service `app` = Express dan `frontend` = Vite).
3. Isi *Environment Variables* (Production):

   | Variabel | Nilai |
   |---|---|
   | `DATABASE_URL` | connection string Neon (host `-pooler`) |
   | `JWT_SECRET` | rahasia acak ≥ 32 karakter |
   | `TRUST_PROXY_HOPS` | `1` |
   | `PLATFORM_COMMISSION_PERCENT` | `5` (opsional) |
   | `PAYMENT_WINDOW_MINUTES` | `720` (opsional) |
   | `CRON_SECRET` | opsional |

4. Uji: halaman utama tampil, `/api/health` menunjukkan `"database":"connected"`, login Admin, buat aset, booking sampai `Completed`.

---

## 6. Keputusan dan asumsi desain

| Topik | Keputusan |
|---|---|
| Peran | Satu akun = Penyewa **dan** Pemilik. Admin dibuat lewat `db:seed:admin` dan tidak dapat menyewa/menyewakan. |
| Harga | Harga satuan × durasi × jumlah unit, **dihitung backend**. Constraint database menjaga `total = harga × durasi × unit`. Harga disalin (snapshot) ke booking. |
| Komisi | `PLATFORM_COMMISSION_PERCENT` (default 5%) dari total sewa, dibulatkan ke Rupiah, dibebankan ke pemilik. Persentase disalin ke tiap booking. Constraint: `total = komisi + pendapatan bersih pemilik`. Penyewa membayar total penuh. |
| Dampak sosial | Dihitung di `src/services/dampak.js`; definisi lengkap ada di kode dan kartu "Cara menghitung" pada dashboard. Semua berlabel simulasi. |
| Jenis pengguna | Dipilih saat mendaftar (UMKM / Pelaku usaha / Individu), hanya untuk statistik dampak, tidak memengaruhi hak akses. |
| Harian vs jam | Tanggal harian dihitung WIB (UTC+7). Harga per jam hanya untuk kategori yang `allows_hourly`. Maks 90 hari / 72 jam. |
| Stok | Hanya `Paid` dan `Accepted` (batas bayar belum lewat) yang mengunci stok. Saat pemilik menerima, aset dikunci (`SELECT … FOR UPDATE`) dan stok dicek ulang, sehingga tidak bisa overbooking. |
| Batas bayar | 12 jam, pembatalan otomatis dilakukan saat ada request. |
| Penghapusan | **Soft delete** untuk aset (`deleted_at`): aset hilang dari semua daftar, riwayat booking tetap utuh. Aset dengan booking berjalan (Pending/Accepted/Paid) tidak dapat dihapus. Pengguna dinonaktifkan, bukan dihapus. Kategori dinonaktifkan atau dihapus hanya jika belum dipakai aset. |
| Foto | Maks 5 per aset, disimpan di database (WebP ≤ 1280 px) karena disk Vercel tidak permanen. |
| Moderasi | Aset yang dimoderasi Admin hilang dari marketplace; "Pulihkan" mengembalikannya ke `inactive`. |
| Token | JWT di `localStorage` (8 jam). Ganti password / nonaktifkan akun / keluar menaikkan `token_version` sehingga token lama ditolak. |
| Routing frontend | Hash (`/#/aset/3`) agar tautan langsung bekerja di Vercel tanpa aturan rewrite tambahan. |

## 7. Struktur proyek

```
database/migrations/   skema SQL berurutan (001 skema, 002 kategori, 003 komisi/dampak/soft delete)
scripts/               migrate, seed-admin, seed-demo, reset-local
src/                   backend: config, db, lib, middleware, routes (tipis), services (logika bisnis & SQL)
tests/                 tes integrasi (node:test)
frontend/src/          views/, components/, router/, lib/ (api, sesi, format, tim)
docs/                  ERD, arsitektur, tangkapan layar (untuk laporan)
```

## 8. Ringkasan API

Respons: `{ "success": true, "data": ..., "meta"?: ... }` atau `{ "success": false, "error": { "code", "message" } }`.

| Area | Endpoint |
|---|---|
| Auth | `POST /api/auth/register` (nama, email, telepon, password, `userType`), `/login`, `/logout-all` · `GET/PUT /api/auth/me` · `PUT /api/auth/password` |
| Publik | `GET /api/categories` · `GET /api/assets` · `GET /api/assets/:id` · `/reviews` · `/photos/:photoId` · `POST /api/bookings/quote` |
| Penyewa | `POST/GET /api/bookings` · `GET /api/bookings/:id` · `POST …/:id/cancel`, `/request-cancel`, `/pay`, `/confirm-completion`, `/review` · `GET /api/renter/dashboard`, `/transactions` |
| Pemilik | `GET/POST /api/provider/assets` · `GET/PUT/DELETE …/:id` (DELETE = soft delete) · `PATCH …/:id/status` · `POST/DELETE …/:id/photos` · `GET /api/provider/bookings`, `/transactions`, `/dashboard`, `/impact` · `POST /api/bookings/:id/accept`, `/reject`, `/confirm-return` |
| Admin | `GET /api/admin/dashboard`, `/impact`, `/users`, `/assets`, `/bookings`, `/transactions`, `/logs`, `/categories` · `POST …/users/:id/deactivate`, `/activate` · `POST …/assets/:id/moderate`, `/restore` · `POST …/bookings/:id/cancel`, `/complete`, `/dismiss-cancel-request` · `POST/PUT/DELETE /api/admin/categories` |

## 9. Tim

| Nama | NIM | GitHub | Pembagian tugas |
|---|---|---|---|
| Amanah Kurnia Kasih | 23367004 | [kasihkurnia](https://github.com/kasihkurnia) | Project Manager |
| Imam Abdul Rahim | 24367041 | [IAR-ux](https://github.com/IAR-ux) | Frontend dan Backend Developer |
| Rafli Trinanda Kurnia | 24367081 | [raflitrinandakurnia](https://github.com/raflitrinandakurnia) | Frontend Developer |
| Mutiara Afifah Nabila | 23367037 | [mutiaraafifah221-cmyk](https://github.com/mutiaraafifah221-cmyk) | Konfigurasi Vercel |
| Dini Ayu Lestari | 23367063 | [milkitamax](https://github.com/milkitamax) | Konfigurasi Node |

## 10. Transparansi penggunaan AI

| Alat AI | Ruang lingkup bantuan | Metode verifikasi |
|---|---|---|
| ChatGPT | Membuat logo awal, membantu merancang alur pengerjaan dari awal sampai akhir (kebutuhan proyek). | Logo dimodifikasi sendiri dengan Canva; alur dibandingkan dengan Panduan Proyek Akhir. |
| Claude | Penulisan sintaks/kode, perbaikan, dan penyusunan dokumentasi teknis. | Dijalankan lewat 42 tes integrasi otomatis. `[ISI: tambahkan uji manual dan peninjauan kode yang benar-benar dilakukan tim]` |

Pembuatan aplikasi mengikuti modul pembuatan SisaBaik. Setiap anggota bertanggung jawab memahami kode yang dihasilkan. `[ISI: pernyataan kerahasiaan data, hanya jika benar; pastikan tidak ada kunci API, token, atau kata sandi asli yang pernah diunggah ke platform AI]`

## 11. Aset pihak ketiga dan lisensi

| Aset | Sumber | Lisensi |
|---|---|---|
| Vue, Vue Router, Vite, @vitejs/plugin-vue | vuejs.org, vite.dev | MIT |
| Express, cors, helmet, express-rate-limit, jsonwebtoken, bcryptjs, pg | npm | MIT |
| sharp | npm | Apache-2.0 |
| Font Bricolage Grotesque dan Figtree (`@fontsource-variable/*`) | Fontsource | SIL Open Font License 1.1 |
| Logo K dan banner hero | Dibuat dengan ChatGPT, lalu dimodifikasi tim di Canva | Karya tim (hasil bantuan AI generatif) |
| Ilustrasi aset dan ikon | Dibuat tim di dalam repositori (`frontend/src/assets/illustrations/`, `components/Icon.vue`) | Karya tim |
| Foto demo | `[ISI: sumber dan lisensi, atau tulis "tidak dipakai; memakai ilustrasi bawaan"]` | `[ISI]` |

## 12. Di luar cakupan MVP

Paket mesin/bundle, production capacity matching, maintenance dan technical support, serta payment gateway sungguhan.
