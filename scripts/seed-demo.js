// Data contoh untuk demo/pengembangan: 3 akun, 8 aset (dengan foto ilustrasi), dan booking di berbagai status.
// Aman dijalankan SEKALI per database. Wajib DEMO_PASSWORD. Di production perlu ALLOW_DEMO_SEED=true.
import bcrypt from "bcryptjs";
import sharp from "sharp";
import { pool } from "../src/db/pool.js";
import { env } from "../src/config/env.js";
import * as bookings from "../src/services/bookings.js";

const password = process.env.DEMO_PASSWORD ?? "";
if (password.length < 10) { console.error("DEMO_PASSWORD wajib diisi (minimal 10 karakter, huruf + angka)."); process.exit(1); }
if (env.produksi && process.env.ALLOW_DEMO_SEED !== "true") { console.error("Seed demo ditolak di production. Set ALLOW_DEMO_SEED=true bila memang disengaja."); process.exit(1); }

// Foto contoh: (1) foto asli bila folder DEMO_PHOTOS_DIR berisi file bernama sesuai jenis aset
// (oven.jpg, mixer.jpg, camera.png, ...), (2) jika tidak ada, ilustrasi merek dari frontend.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sceneSvg, KATEGORI_PALET } from "../frontend/src/assets/illustrations/scenes.js";
const PALET_KAT = ["", "produksi", "dapur", "kreatif", "ruang"]; // indeks katIdx pada daftar ASET
async function foto(kunci, katIdx) {
  const dir = process.env.DEMO_PHOTOS_DIR;
  if (dir) {
    for (const ext of ["jpg", "jpeg", "png", "webp"]) {
      const f = join(dir, `${kunci}.${ext}`);
      if (existsSync(f)) return sharp(readFileSync(f)).rotate().resize({ width: 1280, height: 960, fit: "cover" }).webp({ quality: 82 }).toBuffer();
    }
  }
  return sharp(Buffer.from(sceneSvg(kunci, PALET_KAT[katIdx]))).webp({ quality: 85 }).toBuffer();
}

const tgl = (h) => new Date(Date.now() + 7 * 3600_000 + h * 86400_000).toISOString().slice(0, 10);
const ASET = [
  [0, 2, "Oven Gas Komersial 3 Rak", "Oven gas kapasitas besar, cocok untuk produksi roti, kue, dan pastry skala UMKM.", "Kapasitas 3 rak, suhu hingga 300°C, daya gas LPG", 150000, "day", 2, "Padang", "oven"],
  [0, 2, "Mixer Planetary 20 Liter", "Mixer planetary tugas berat untuk adonan roti dan krim. Termasuk 3 jenis pengaduk.", "20 liter, 3 kecepatan, 1100 watt", 120000, "day", 3, "Padang", "mixer"],
  [0, 1, "Mesin Pengemas Vakum Semi Otomatis", "Mesin vakum untuk kemasan makanan kering dan frozen food agar tahan lebih lama.", "Lebar sealing 40 cm, pompa 20 m3/jam", 90000, "day", 2, "Bukittinggi", "vacuum"],
  [1, 1, "Mesin Press Kaos Sablon 8 in 1", "Mesin heat press serbaguna untuk kaos, topi, dan mug. Cocok untuk usaha merchandise.", "Area press 38x38 cm, suhu hingga 250°C", 110000, "day", 1, "Padang", "press"],
  [1, 3, "Kamera Mirrorless Full Frame + Lensa 24-70", "Kamera mirrorless untuk foto produk dan konten video. Termasuk 2 baterai dan tas.", "Full frame 24MP, video 4K, lensa 24-70mm f/2.8", 300000, "day", 1, "Padang", "camera"],
  [1, 3, "Paket Lighting Studio 3 Titik", "Set lampu studio LED 3 titik dengan stand dan softbox untuk foto produk.", "3 lampu 150W, softbox 60x90, stand 2m", 100000, "day", 2, "Padang", "lights"],
  [1, 4, "Studio Foto Mini 20 m2", "Studio foto dengan backdrop putih/abu dan pencahayaan dasar. Nyaman untuk foto produk dan portrait.", "20 m2, AC, 3 backdrop, listrik 2200W", 50000, "hour", 1, "Bukittinggi", "studio"],
  [0, 4, "Ruang Kerja Bersama (Co-working) 10 Orang", "Ruang rapat dan kerja bersama dengan Wi-Fi cepat dan proyektor. Cocok untuk workshop kecil.", "Kapasitas 10 orang, Wi-Fi, proyektor, AC", 40000, "hour", 1, "Padang", "coworking"],
];
// Estimasi harga beli (SIMULASI, angka perkiraan untuk demo) per jenis aset; dipakai indikator penghematan penyewa.
const HARGA_BELI = { oven: 18_000_000, mixer: 12_000_000, vacuum: 9_500_000, press: 7_500_000, camera: 28_000_000, lights: 6_000_000 };
const KATEGORI_SLUG = ["mesin-peralatan-produksi", "peralatan-dapur-kuliner", "peralatan-kreatif-multimedia", "ruang-fasilitas-usaha"];

try {
  const sudah = await pool.query("SELECT 1 FROM users WHERE email LIKE '%@demo.kapasitas.id' LIMIT 1");
  if (sudah.rowCount) { console.log("Data demo sudah ada. Tidak ada yang diubah."); process.exit(0); }
  const hash = await bcrypt.hash(password, env.bcryptCost);
  const akun = {};
  for (const [kunci, nama, tel, jenis] of [["budi", "Budi Santoso", "081234560001", "umkm"], ["sari", "Sari Dewi", "081234560002", "pelaku_usaha"], ["rina", "Rina Putri", "081234560003", "umkm"]]) {
    akun[kunci] = (await pool.query(
      `INSERT INTO users (full_name,email,phone,password_hash,address,user_type) VALUES ($1,$2,$3,$4,'Padang, Sumatera Barat',$5) RETURNING id`,
      [nama, `${kunci}@demo.kapasitas.id`, tel, hash, jenis])).rows[0].id;
  }
  const kat = Object.fromEntries((await pool.query("SELECT slug,id FROM categories")).rows.map((r) => [r.slug, r.id]));
  const pemilik = [akun.budi, akun.sari];
  const idAset = [];
  for (const [i, [pm, katIdx, judul, desk, spek, harga, unit, stok, lokasi, glyph]] of ASET.entries()) {
    const slug = KATEGORI_SLUG[katIdx === 4 ? 3 : katIdx - 1];
    const a = await pool.query(
      `INSERT INTO assets (provider_id,category_id,title,description,specifications,price,price_unit,stock,location,estimated_purchase_price) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [pemilik[pm], kat[slug], judul, desk, spek, harga, unit, stok, lokasi, HARGA_BELI[glyph] ?? null]);
    idAset.push(a.rows[0].id);
    const data = await foto(glyph, katIdx);
    await pool.query(`INSERT INTO asset_photos (asset_id, position, data, size_bytes) VALUES ($1,0,$2,$3)`, [a.rows[0].id, data, data.length]);
  }
  // Booking contoh: Completed + review, Paid, Accepted (menunggu bayar), Pending.
  const buat = (aset, qty, d1, d2) => bookings.buatBooking(akun.rina, { assetId: idAset[aset], quantity: qty, startDate: tgl(d1), endDate: tgl(d2), notes: null });
  const selesai = await buat(0, 1, 3, 4);
  await bookings.terima(akun.budi, selesai); await bookings.bayar(akun.rina, selesai);
  await bookings.konfirmasiPengembalian(akun.budi, selesai); await bookings.konfirmasiSelesai(akun.rina, selesai);
  await bookings.beriUlasan(akun.rina, selesai, { rating: 5, comment: "Oven bersih dan panasnya merata. Pemilik responsif." });
  const dibayar = await buat(1, 2, 10, 12);
  await bookings.terima(akun.budi, dibayar); await bookings.bayar(akun.rina, dibayar);
  const menunggu = await buat(3, 1, 15, 16);
  await bookings.terima(akun.sari, menunggu);
  await buat(4, 1, 20, 21);
  console.log("Data demo dibuat. Login: budi@ / sari@ / rina@demo.kapasitas.id dengan DEMO_PASSWORD.");
} catch (e) {
  console.error("Seed gagal:", e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
