# KAPASITAS™

Marketplace penyewaan aset produktif (MVP). Penyewa (*Renter*) mencari dan menyewa aset, pemilik aset (*Provider*) menyewakannya, dan *Admin* mengawasi platform. Pembayaran **hanya simulasi** di dalam aplikasi.

- **Frontend:** Vue 3, Vite, Vue Router (folder `frontend/`)
- **Backend:** Node.js 22, Express 5, REST API (`src/`)
- **Database:** PostgreSQL (`pg`) — lokal saat pengembangan, **Neon** untuk produksi
- **Keamanan:** JWT, bcryptjs, Helmet, CORS, rate limit, validasi input, role-based access control
- **Deploy:** Vercel (frontend + backend dalam satu repo, lihat `vercel.json`)

---

## 1. Menjalankan di komputer sendiri

Prasyarat: Node.js 22+, PostgreSQL 14+.

```powershell
# 1) Buat database kosong (contoh lewat psql / pgAdmin): kapasitas_dev
# 2) Siapkan konfigurasi
copy .env.example .env        # lalu isi DATABASE_URL, JWT_SECRET (min. 32 karakter), ADMIN_EMAIL, ADMIN_PASSWORD
npm install
npm --prefix frontend install

# 3) Siapkan database
npm run db:migrate            # membuat tabel + 4 kategori
npm run db:seed:admin         # membuat akun Admin dari ADMIN_EMAIL / ADMIN_PASSWORD
npm run db:seed:demo          # (opsional) data contoh, butuh DEMO_PASSWORD

# 4) Jalankan
npm run dev:all               # backend + frontend sekaligus dalam satu terminal
#   atau dua terminal:
npm run dev                   # backend  -> http://127.0.0.1:3000
npm --prefix frontend run dev # frontend -> http://127.0.0.1:5173  (otomatis meneruskan /api ke backend)
```

> Jika halaman terbuka tetapi kategori/aset kosong dan muncul pesan "Server API tidak dapat dihubungi", backend belum berjalan. Gunakan `npm run dev:all`.
> Batas bayar 12 jam: pastikan `.env` berisi `PAYMENT_WINDOW_MINUTES=720` (salinan lama dari `.env.example` mungkin masih `60`).

Akun demo (jika `db:seed:demo` dijalankan): `budi@`, `sari@`, `rina@demo.kapasitas.id` dengan `DEMO_PASSWORD`.

### Tes otomatis

```powershell
# buat database lokal kosong bernama kapasitas_test, salin .env.test.example menjadi .env.test, sesuaikan DATABASE_URL
$env:DATABASE_URL="postgresql://postgres:PASSWORD@localhost:5432/kapasitas_test"; node scripts/migrate.js
npm test
```

35 tes integrasi memverifikasi aturan bisnis: hak akses per peran, rumus harga, anti-overbooking (termasuk dua penerimaan serentak), batas bayar 12 jam, aturan pembatalan, penyelesaian + review, moderasi, dan constraint database. Tes menolak berjalan jika nama database tidak berakhiran `_test`.

---

## 2. CHECKPOINT: Neon + Vercel (bagian untuk teman)

Semua kode, migration, seed, dan tes sudah selesai. Dua langkah di bawah ini adalah titik serah-terima.

### A. Database di Neon

1. Buat project di [neon.tech](https://neon.tech), lalu salin **Connection string**. Untuk Vercel pakai host yang berakhiran **`-pooler`** (bentuk: `postgresql://USER:PASS@ep-xxxx-pooler.REGION.aws.neon.tech/neondb?sslmode=require`).
2. Di komputer, isi `.env` dengan `DATABASE_URL` Neon + `JWT_SECRET` baru (buat: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
3. Jalankan:
   ```powershell
   npm run db:migrate        # membuat tabel di Neon
   npm run db:seed:admin     # akun Admin produksi (ADMIN_EMAIL / ADMIN_PASSWORD yang kuat)
   ```
   `db:seed:demo` di produksi ditolak kecuali `ALLOW_DEMO_SEED=true` — isi hanya bila ingin data contoh untuk presentasi.
4. Cek: `npm run dev`, lalu buka `http://127.0.0.1:3000/api/health` → `"database":"connected"`.

### B. Deploy ke Vercel

1. Push repo ke GitHub (pastikan `.env` **tidak** ikut — sudah di `.gitignore`).
2. Di Vercel: *Add New → Project*, pilih repo. Biarkan **Root Directory** di akar repo; `vercel.json` mendefinisikan dua service (`app` = Express, `frontend` = Vite).
3. Isi *Environment Variables* (Production):

   | Variabel | Nilai |
   |---|---|
   | `DATABASE_URL` | connection string Neon (host `-pooler`) |
   | `JWT_SECRET` | rahasia acak ≥ 32 karakter |
   | `TRUST_PROXY_HOPS` | `1` |
   | `JWT_TTL_SECONDS` | `28800` (opsional) |
   | `PAYMENT_WINDOW_MINUTES` | `720` = 12 jam (opsional) |
   | `CRON_SECRET` | opsional (lihat catatan 3) |

4. Deploy, lalu uji: `/#/` tampil, `/api/health` terhubung, login Admin, buat aset, booking sampai Completed.

> **Catatan:** konfigurasi `services` pada `vercel.json` mengikuti pola project SisaBaik (folder *Pendamping Modul 11*) dan **belum diuji di akun Vercel** dari sisi kami. Jika Vercel menolak formatnya, fallback yang aman: deploy `frontend/` sebagai project Vercel sendiri dan backend sebagai project kedua, lalu arahkan `/api` lewat *rewrites*, atau isi `CORS_ORIGINS`.

---

## 3. Keputusan & asumsi desain (baca sebelum mengubah)

| Topik | Keputusan |
|---|---|
| Peran | Satu akun = Renter **dan** Provider. Admin dibuat lewat `db:seed:admin`, tidak lewat registrasi. Admin tidak dapat menyewa/menyewakan. |
| Harga | Harga satuan × durasi × jumlah unit, **dihitung backend**; frontend hanya menampilkan hasil `quote`. Constraint database menjaga `total = harga × durasi × unit`. Harga disalin (*snapshot*) ke booking, jadi perubahan harga aset tidak mengubah booking lama. |
| Harian vs jam | Tanggal harian dihitung WIB (UTC+7); tanggal akhir ikut dihitung. Harga per jam hanya untuk kategori yang `allows_hourly` (Ruang & Fasilitas Usaha). Maks 90 hari / 72 jam. |
| Stok | Hanya `Paid` dan `Accepted` (batas bayar belum lewat) yang mengunci stok. `Pending` tidak. Saat Provider menerima, aset dikunci (`SELECT … FOR UPDATE`) lalu stok dicek ulang → tidak bisa overbooking. |
| Batas bayar | 12 jam (`PAYMENT_WINDOW_MINUTES=720`, dapat diubah; UI membaca nilainya dari `GET /api/config`). Pembatalan otomatis dilakukan "malas" (setiap request booking) dan booking kedaluwarsa tidak pernah mengunci stok. Endpoint opsional `POST /api/internal/expire-bookings` (header `Authorization: Bearer CRON_SECRET`) bisa dipanggil cron. |
| Pembatalan | Renter: Pending/Accepted (alasan wajib). `Paid`: Renter hanya dapat **mengajukan** pembatalan; Admin yang membatalkan + mencatat status pengembalian dana simulasi. |
| Penyelesaian | Provider konfirmasi pengembalian → Renter konfirmasi selesai → `Completed`. Admin dapat menyelesaikan paksa. Ulasan hanya setelah `Completed`, satu per booking. Tidak ada pembatasan waktu (provider boleh konfirmasi sebelum periode berakhir) — sederhana untuk MVP. |
| Foto | Maks 5 per aset (dijaga constraint DB). Disimpan di database (WebP ≤ 1280 px) karena disk Vercel tidak permanen. Batas body Vercel ± 4,5 MB, jadi frontend memperkecil foto sebelum diunggah. |
| Moderasi | Provider langsung publish. Aset dimoderasi Admin → hilang dari marketplace, tidak bisa diaktifkan Provider. "Pulihkan" mengembalikan ke `inactive` (Provider memutuskan mengaktifkan lagi). |
| Pengguna nonaktif | Tidak bisa login; token lama langsung tidak berlaku; asetnya disembunyikan; riwayat tetap ada. |
| Routing frontend | Hash (`/#/aset/3`) agar tautan langsung bekerja di Vercel tanpa aturan rewrite tambahan. |
| Token | JWT di `localStorage` (8 jam). Ganti password / nonaktifkan akun / "keluar" menaikkan `token_version` sehingga token lama ditolak. |

## 4. Struktur proyek

```
database/migrations/   skema SQL berurutan (001 skema, 002 kategori)
scripts/               migrate, seed-admin, seed-demo, reset-local
src/
  config/env.js        pembacaan & validasi environment
  db/                  pool pg + helper transaksi
  lib/                 validasi, waktu/periode, token JWT, olah foto
  middleware/          autentikasi/otorisasi, penanganan error
  routes/              route tipis → memanggil service
  services/            logika bisnis & SQL (auth, assets, bookings, admin, ...)
tests/                 tes integrasi (node:test)
frontend/src/          views/, components/, router/, lib/ (api, sesi, format)
```

## 5. Ringkasan API

Semua respons: `{ "success": true, "data": ..., "meta"?: ... }` atau `{ "success": false, "error": { "code", "message" } }`.

| Area | Endpoint |
|---|---|
| Auth | `POST /api/auth/register`, `/login`, `/logout-all` · `GET/PUT /api/auth/me` · `PUT /api/auth/password` |
| Publik | `GET /api/categories` · `GET /api/assets` (q, category, location, minPrice, maxPrice, priceUnit, sort, page) · `GET /api/assets/:id` · `/reviews` · `/photos/:photoId` · `POST /api/bookings/quote` |
| Renter | `POST/GET /api/bookings` · `GET /api/bookings/:id` · `POST …/:id/cancel`, `/request-cancel`, `/pay`, `/confirm-completion`, `/review` · `GET /api/renter/dashboard`, `/transactions` |
| Provider | `GET/POST /api/provider/assets` · `GET/PUT/DELETE …/:id` · `PATCH …/:id/status` · `POST/DELETE …/:id/photos` · `GET /api/provider/bookings`, `/transactions`, `/dashboard` · `POST /api/bookings/:id/accept`, `/reject`, `/confirm-return` |
| Admin | `GET /api/admin/dashboard`, `/users`, `/assets`, `/bookings`, `/transactions`, `/logs`, `/categories` · `POST …/users/:id/deactivate`, `/activate` · `POST …/assets/:id/moderate`, `/restore` · `POST …/bookings/:id/cancel`, `/complete`, `/dismiss-cancel-request` · `POST/PUT/DELETE /api/admin/categories` |

## 6. Tampilan, foto, dan tes tampilan

- Panduan visual: `DESIGN.md`. Ilustrasi merek ada di `frontend/src/assets/illustrations/`.
- Foto demo realistis: lihat bagian "Ilustrasi dan foto" di `DESIGN.md` (`DEMO_PHOTOS_DIR`).
- Tes tampilan otomatis (browser sungguhan, 65 langkah): `tests/ui-e2e.py`. Butuh Python + `pip install playwright` + `playwright install chromium`. Jalankan setelah `npm run build`, dengan `SERVE_FRONTEND=true PORT=3100 npm start` di terminal lain dan data demo terisi:
  `python tests/ui-e2e.py PASSWORD_ADMIN`

## 7. Di luar MVP (sengaja tidak dibuat)

Paket mesin/*bundle*, *production capacity matching*, maintenance & technical support, payment gateway sungguhan.
