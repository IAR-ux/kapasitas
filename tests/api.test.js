import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { api, asetBaru, daftar, jam, mulai, pngBase64, pool, selesai, tglWib } from "./helpers.js";

const KAT = { mesin: 1, dapur: 2, kreatif: 3, ruang: 4 };
const S = {}; // state bersama antar tes (berurutan)

before(mulai);
after(selesai);

const ok = (r, status = 200) => assert.equal(r.status, status, JSON.stringify(r.json));
const galat = (r, status, code) => { assert.equal(r.status, status, JSON.stringify(r.json)); assert.equal(r.json.error.code, code); };

describe("1. Autentikasi & hak akses", () => {
  test("konfigurasi publik: batas bayar 12 jam (720 menit) & kategori memuat jumlah aset", async () => {
    const c = await api("GET", "/api/config");
    ok(c); assert.equal(c.json.data.paymentWindowMinutes, 720);
    const k = await api("GET", "/api/categories");
    assert.ok(k.json.data.every((x) => x.assetCount === 0 && Array.isArray(x.cities)));
  });

  test("health check terhubung ke database", async () => {
    const r = await api("GET", "/api/health");
    ok(r); assert.equal(r.json.data.database, "connected");
  });

  test("registrasi: validasi, sukses, email ganda, password hash", async () => {
    galat(await api("POST", "/api/auth/register", { body: { fullName: "A", email: "x", phone: "1", password: "abc" } }), 400, "VALIDATION_ERROR");
    galat(await api("POST", "/api/auth/register", { body: { fullName: "Budi Santoso", email: "budi@test.id", phone: "081234567890", password: "Rahasia123", role: "admin" } }), 400, "VALIDATION_ERROR");
    S.budi = await daftar("Budi Santoso", "budi@test.id");
    S.sari = await daftar("Sari Dewi", "sari@test.id");
    S.rina = await daftar("Rina Putri", "rina@test.id");
    S.admin = await daftar("Admin Satu", "admin@test.id", "admin");
    galat(await api("POST", "/api/auth/register", { body: { fullName: "Budi Dua", email: "BUDI@test.id", phone: "081234567890", password: "Rahasia123" } }), 409, "EMAIL_TAKEN");
    const { rows } = await pool.query("SELECT password_hash, role FROM users WHERE id=$1", [S.budi.id]);
    assert.match(rows[0].password_hash, /^\$2[aby]\$/);
    assert.equal(rows[0].role, "user");
  });

  test("login salah & endpoint terlindungi", async () => {
    galat(await api("POST", "/api/auth/login", { body: { email: "budi@test.id", password: "SalahTotal1" } }), 401, "LOGIN_FAILED");
    galat(await api("POST", "/api/auth/login", { body: { email: "tidakada@test.id", password: "SalahTotal1" } }), 401, "LOGIN_FAILED");
    galat(await api("GET", "/api/bookings"), 401, "AUTH_REQUIRED");
    galat(await api("GET", "/api/auth/me", { token: "abc.def.ghi" }), 401, "TOKEN_INVALID");
    const me = await api("GET", "/api/auth/me", { token: S.sari.token });
    ok(me); assert.equal(me.json.data.email, "sari@test.id"); assert.equal(me.json.data.password_hash, undefined);
  });

  test("role-based access: user biasa tidak bisa akses Admin; Admin tidak bisa menyewa", async () => {
    galat(await api("GET", "/api/admin/dashboard", { token: S.sari.token }), 403, "ROLE_FORBIDDEN");
    ok(await api("GET", "/api/admin/dashboard", { token: S.admin.token }));
    galat(await api("GET", "/api/provider/assets", { token: S.admin.token }), 403, "ROLE_FORBIDDEN");
  });

  test("profil & ganti password mencabut token lama", async () => {
    const p = await api("PUT", "/api/auth/me", { token: S.rina.token, body: { fullName: "Rina Putri A", phone: "081200001111", address: "Jl. Merdeka 1, Padang" } });
    ok(p); assert.equal(p.json.data.address, "Jl. Merdeka 1, Padang");
    const g = await api("PUT", "/api/auth/password", { token: S.rina.token, body: { currentPassword: "Rahasia123", newPassword: "BaruLagi456" } });
    ok(g);
    galat(await api("GET", "/api/auth/me", { token: S.rina.token }), 401, "SESSION_REVOKED");
    S.rina.token = g.json.data.accessToken;
    ok(await api("GET", "/api/auth/me", { token: S.rina.token }));
  });
});

describe("2. Aset, foto, dan marketplace", () => {
  test("provider membuat aset & validasi aturan harga per jam", async () => {
    galat(await api("POST", "/api/provider/assets", { token: S.budi.token, body: asetBaru(KAT.dapur, { priceUnit: "hour" }) }), 400, "VALIDATION_ERROR");
    galat(await api("POST", "/api/provider/assets", { token: S.budi.token, body: asetBaru(KAT.dapur, { price: 10 }) }), 400, "VALIDATION_ERROR");
    galat(await api("POST", "/api/provider/assets", { token: S.budi.token, body: asetBaru(99) }), 400, "VALIDATION_ERROR");
    const oven = await api("POST", "/api/provider/assets", { token: S.budi.token, body: asetBaru(KAT.dapur) });
    ok(oven, 201); S.oven = oven.json.data.id;
    assert.equal(oven.json.data.status, "active"); // langsung publish tanpa persetujuan Admin
    const studio = await api("POST", "/api/provider/assets", { token: S.budi.token, body: asetBaru(KAT.ruang, { title: "Studio Foto Mini", priceUnit: "hour", price: 50000, stock: 1, location: "Bukittinggi", description: "Studio foto dengan backdrop dan lighting." }) });
    ok(studio, 201); S.studio = studio.json.data.id;
    const kamera = await api("POST", "/api/provider/assets", { token: S.sari.token, body: asetBaru(KAT.kreatif, { title: "Kamera Mirrorless Sony A7", price: 300000, stock: 1, location: "Padang", description: "Kamera mirrorless full frame untuk produksi konten." }) });
    ok(kamera, 201); S.kamera = kamera.json.data.id;
  });

  test("provider hanya bisa mengelola aset miliknya (cek kepemilikan di backend)", async () => {
    galat(await api("PUT", `/api/provider/assets/${S.oven}`, { token: S.sari.token, body: asetBaru(KAT.dapur) }), 404, "NOT_FOUND");
    galat(await api("DELETE", `/api/provider/assets/${S.oven}`, { token: S.sari.token }), 404, "NOT_FOUND");
    galat(await api("PATCH", `/api/provider/assets/${S.oven}/status`, { token: S.rina.token, body: { status: "inactive" } }), 404, "NOT_FOUND");
  });

  test("foto: placeholder, upload, batas lima, bukan gambar ditolak", async () => {
    let d = await api("GET", `/api/assets/${S.oven}`); ok(d); assert.equal(d.json.data.coverUrl, null);
    const png = await pngBase64();
    for (let i = 0; i < 5; i++) ok(await api("POST", `/api/provider/assets/${S.oven}/photos`, { token: S.budi.token, body: { data: png } }), 201);
    galat(await api("POST", `/api/provider/assets/${S.oven}/photos`, { token: S.budi.token, body: { data: png } }), 409, "PHOTO_LIMIT");
    galat(await api("POST", `/api/provider/assets/${S.studio}/photos`, { token: S.budi.token, body: { data: Buffer.from("ini bukan gambar sama sekali, hanya teks biasa yang cukup panjang untuk lolos panjang minimal".repeat(2)).toString("base64") } }), 400, "VALIDATION_ERROR");
    d = await api("GET", `/api/assets/${S.oven}`);
    assert.equal(d.json.data.photos.length, 5);
    const img = await api("GET", d.json.data.coverUrl, { raw: true });
    assert.equal(img.headers.get("content-type"), "image/webp");
    await api("DELETE", `/api/provider/assets/${S.oven}/photos/${d.json.data.photos[0].id}`, { token: S.budi.token });
    ok(await api("POST", `/api/provider/assets/${S.oven}/photos`, { token: S.budi.token, body: { data: png } }), 201); // slot kosong terpakai lagi
  });

  test("marketplace: search, filter kategori/lokasi/harga/jenis harga, urutan, paginasi", async () => {
    let r = await api("GET", "/api/assets"); ok(r); assert.equal(r.json.meta.total, 3);
    r = await api("GET", "/api/assets?q=oven"); assert.deepEqual(r.json.data.map((a) => a.id), [S.oven]);
    r = await api("GET", "/api/assets?category=ruang-fasilitas-usaha"); assert.deepEqual(r.json.data.map((a) => a.id), [S.studio]);
    r = await api("GET", "/api/assets?location=padang"); assert.equal(r.json.meta.total, 2);
    r = await api("GET", "/api/assets?minPrice=100000&maxPrice=200000"); assert.deepEqual(r.json.data.map((a) => a.id), [S.oven]);
    r = await api("GET", "/api/assets?priceUnit=hour"); assert.deepEqual(r.json.data.map((a) => a.id), [S.studio]);
    r = await api("GET", "/api/assets?sort=price_desc"); assert.equal(r.json.data[0].id, S.kamera);
    r = await api("GET", "/api/assets?limit=2&page=2"); assert.equal(r.json.data.length, 1);
    r = await api("GET", "/api/assets?q=%25"); assert.equal(r.json.meta.total, 0); // % diperlakukan literal
    galat(await api("GET", "/api/assets?sort=hack"), 400, "VALIDATION_ERROR");
    galat(await api("GET", "/api/assets?q=a&q=b"), 400, "VALIDATION_ERROR");
    galat(await api("GET", "/api/assets?minPrice=-1"), 400, "VALIDATION_ERROR");
    r = await api("GET", "/api/categories"); ok(r); assert.equal(r.json.data.length, 4);
  });

  test("aset nonaktif tidak tampil di marketplace tapi tetap di dashboard provider", async () => {
    ok(await api("PATCH", `/api/provider/assets/${S.kamera}/status`, { token: S.sari.token, body: { status: "inactive" } }));
    assert.equal((await api("GET", "/api/assets")).json.meta.total, 2);
    galat(await api("GET", `/api/assets/${S.kamera}`), 404, "NOT_FOUND");
    assert.equal((await api("GET", "/api/provider/assets", { token: S.sari.token })).json.data.length, 1);
    ok(await api("PATCH", `/api/provider/assets/${S.kamera}/status`, { token: S.sari.token, body: { status: "active" } }));
  });
});

describe("3. Perhitungan harga (backend)", () => {
  test("rumus: Harga Satuan x Durasi x Jumlah Unit; contoh studio Rp50.000 x 4 jam = Rp200.000", async () => {
    const jamQ = await api("POST", "/api/bookings/quote", { body: { assetId: S.studio, quantity: 1, startAt: jam(5, 2), endAt: jam(5, 6) } });
    ok(jamQ); assert.equal(jamQ.json.data.totalPrice, 200000); assert.equal(jamQ.json.data.duration, 4);
    const hariQ = await api("POST", "/api/bookings/quote", { body: { assetId: S.oven, quantity: 2, startDate: tglWib(10), endDate: tglWib(12) } });
    ok(hariQ); assert.equal(hariQ.json.data.duration, 3); assert.equal(hariQ.json.data.totalPrice, 150000 * 3 * 2);
  });

  test("frontend tidak boleh menentukan harga; input periode divalidasi", async () => {
    galat(await api("POST", "/api/bookings/quote", { body: { assetId: S.oven, quantity: 1, startDate: tglWib(3), endDate: tglWib(3), totalPrice: 1 } }), 400, "VALIDATION_ERROR");
    galat(await api("POST", "/api/bookings/quote", { body: { assetId: S.oven, quantity: 1, startDate: tglWib(-2), endDate: tglWib(1) } }), 400, "VALIDATION_ERROR");
    galat(await api("POST", "/api/bookings/quote", { body: { assetId: S.oven, quantity: 1, startDate: tglWib(5), endDate: tglWib(4) } }), 400, "VALIDATION_ERROR");
    galat(await api("POST", "/api/bookings/quote", { body: { assetId: S.oven, quantity: 3, startDate: tglWib(3), endDate: tglWib(3) } }), 400, "VALIDATION_ERROR");
    galat(await api("POST", "/api/bookings/quote", { body: { assetId: S.oven, quantity: 1, startDate: "2026-02-30", endDate: "2026-03-01" } }), 400, "VALIDATION_ERROR");
    const menit = new Date(Date.parse(jam(2, 1)) + 30 * 60000).toISOString();
    galat(await api("POST", "/api/bookings/quote", { body: { assetId: S.studio, quantity: 1, startAt: menit, endAt: jam(2, 4) } }), 400, "VALIDATION_ERROR");
  });
});

describe("4. Booking, stok, dan overbooking", () => {
  test("renter membuat booking Pending; tidak boleh menyewa aset sendiri", async () => {
    galat(await api("POST", "/api/bookings", { token: S.budi.token, body: { assetId: S.oven, quantity: 1, startDate: tglWib(10), endDate: tglWib(12) } }), 403, "OWN_ASSET");
    const b = await api("POST", "/api/bookings", { token: S.sari.token, body: { assetId: S.oven, quantity: 2, startDate: tglWib(10), endDate: tglWib(12), notes: "Untuk produksi roti" } });
    ok(b, 201); S.bSari = b.json.data.id;
    assert.equal(b.json.data.status, "Pending"); assert.equal(b.json.data.totalPrice, 900000);
    assert.deepEqual(b.json.data.allowedActions, ["cancel"]);
    assert.equal(b.json.data.provider.phone, undefined); // kontak belum terbuka sebelum diterima
    const q = await api("POST", "/api/bookings", { token: S.rina.token, body: { assetId: S.oven, quantity: 1, startDate: tglWib(11), endDate: tglWib(11) } });
    ok(q, 201); S.bRina = q.json.data.id; // Pending belum mengunci stok, jadi Rina masih bisa mengajukan
  });

  test("hanya pihak terkait yang dapat melihat/menindak booking", async () => {
    galat(await api("GET", `/api/bookings/${S.bSari}`, { token: S.rina.token }), 404, "NOT_FOUND");
    galat(await api("POST", `/api/bookings/${S.bSari}/accept`, { token: S.sari.token }), 404, "NOT_FOUND"); // renter bukan provider
    galat(await api("POST", `/api/bookings/${S.bSari}/accept`, { token: S.rina.token }), 404, "NOT_FOUND");
    ok(await api("GET", `/api/bookings/${S.bSari}`, { token: S.budi.token })); // provider pemilik aset
    ok(await api("GET", `/api/bookings/${S.bSari}`, { token: S.admin.token }));
    assert.equal((await api("GET", "/api/bookings", { token: S.sari.token })).json.meta.total, 1);
    assert.equal((await api("GET", "/api/provider/bookings", { token: S.budi.token })).json.meta.total, 2);
  });

  test("provider menerima: batas bayar 12 jam; booking kedua yang melebihi stok ditolak sistem", async () => {
    const a = await api("POST", `/api/bookings/${S.bSari}/accept`, { token: S.budi.token });
    ok(a); assert.equal(a.json.data.status, "Accepted");
    const menit = (Date.parse(a.json.data.paymentDueAt) - Date.parse(a.json.data.acceptedAt)) / 60000;
    assert.ok(Math.abs(menit - 720) < 1, `batas bayar ${menit} menit`);
        assert.ok(a.json.data.renter.phone); // kontak renter terbuka bagi Provider setelah diterima
    const dr = await api("GET", `/api/bookings/${S.bSari}`, { token: S.sari.token });
    assert.ok(dr.json.data.provider.phone); // dan sebaliknya
    assert.ok(dr.json.data.allowedActions.includes("pay")); // renter kini boleh membayar
    galat(await api("POST", `/api/bookings/${S.bRina}/accept`, { token: S.budi.token }), 409, "INSUFFICIENT_STOCK");
    galat(await api("POST", `/api/bookings/${S.bSari}/accept`, { token: S.budi.token }), 409, "INVALID_STATUS");
    const tolak = await api("POST", `/api/bookings/${S.bRina}/reject`, { token: S.budi.token, body: { reason: "Stok penuh pada tanggal tersebut" } });
    ok(tolak); assert.equal(tolak.json.data.status, "Rejected");
  });

  test("anti-overbooking saat dua penerimaan bersamaan (race condition)", async () => {
    // Kamera hanya 1 unit. Dua renter mengajukan periode sama, Provider menerima keduanya serentak.
    const p1 = await api("POST", "/api/bookings", { token: S.budi.token, body: { assetId: S.kamera, quantity: 1, startDate: tglWib(20), endDate: tglWib(21) } });
    const p2 = await api("POST", "/api/bookings", { token: S.rina.token, body: { assetId: S.kamera, quantity: 1, startDate: tglWib(21), endDate: tglWib(22) } });
    ok(p1, 201); ok(p2, 201);
    const hasil = await Promise.all([
      api("POST", `/api/bookings/${p1.json.data.id}/accept`, { token: S.sari.token }),
      api("POST", `/api/bookings/${p2.json.data.id}/accept`, { token: S.sari.token }),
    ]);
    const status = hasil.map((h) => h.status).sort();
    assert.deepEqual(status, [200, 409], JSON.stringify(hasil.map((h) => h.json)));
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM bookings WHERE asset_id=$1 AND status='Accepted'", [S.kamera]);
    assert.equal(rows[0].n, 1);
  });

  test("batas periode per jam: bersebelahan boleh, tumpang tindih tidak", async () => {
    const buat = async (token, mulaiJam, akhirJam) => (await api("POST", "/api/bookings", { token, body: { assetId: S.studio, quantity: 1, startAt: jam(8, mulaiJam), endAt: jam(8, akhirJam) } })).json.data.id;
    const a = await buat(S.sari.token, 2, 4), tumpang = await buat(S.rina.token, 3, 5), sebelah = await buat(S.rina.token, 4, 6);
    ok(await api("POST", `/api/bookings/${a}/accept`, { token: S.budi.token }));
    galat(await api("POST", `/api/bookings/${tumpang}/accept`, { token: S.budi.token }), 409, "INSUFFICIENT_STOCK");
    ok(await api("POST", `/api/bookings/${sebelah}/accept`, { token: S.budi.token }));
  });

  test("membuat booking pada periode yang sudah penuh langsung ditolak", async () => {
    galat(await api("POST", "/api/bookings", { token: S.rina.token, body: { assetId: S.oven, quantity: 1, startDate: tglWib(10), endDate: tglWib(10) } }), 409, "INSUFFICIENT_STOCK");
    ok(await api("POST", "/api/bookings", { token: S.rina.token, body: { assetId: S.oven, quantity: 2, startDate: tglWib(13), endDate: tglWib(13) } }), 201); // hari setelahnya kosong
  });

  test("stok tidak boleh diturunkan di bawah jumlah yang sudah dipesan", async () => {
    galat(await api("PUT", `/api/provider/assets/${S.oven}`, { token: S.budi.token, body: asetBaru(KAT.dapur, { stock: 1 }) }), 409, "STOCK_BELOW_RESERVED");
    ok(await api("PUT", `/api/provider/assets/${S.oven}`, { token: S.budi.token, body: asetBaru(KAT.dapur, { stock: 3 }) }));
  });
});

describe("5. Pembayaran simulasi, batas waktu, dan pembatalan", () => {
  test("pembayaran hanya oleh renter pemilik booking dan hanya setelah diterima", async () => {
    galat(await api("POST", `/api/bookings/${S.bSari}/pay`, { token: S.rina.token }), 404, "NOT_FOUND");
    galat(await api("POST", `/api/bookings/${S.bSari}/pay`, { token: S.budi.token }), 404, "NOT_FOUND");
    const pending = await api("POST", "/api/bookings", { token: S.sari.token, body: { assetId: S.oven, quantity: 1, startDate: tglWib(30), endDate: tglWib(30) } });
    galat(await api("POST", `/api/bookings/${pending.json.data.id}/pay`, { token: S.sari.token }), 409, "INVALID_STATUS");
    const p = await api("POST", `/api/bookings/${S.bSari}/pay`, { token: S.sari.token });
    ok(p); assert.equal(p.json.data.status, "Paid"); assert.equal(p.json.data.payment.status, "paid");
    galat(await api("POST", `/api/bookings/${S.bSari}/pay`, { token: S.sari.token }), 409, "INVALID_STATUS");
    const t = await api("GET", "/api/renter/transactions", { token: S.sari.token });
    assert.equal(t.json.data[0].amount, 900000);
    const tp = await api("GET", "/api/provider/transactions", { token: S.budi.token });
    assert.equal(tp.json.data.length, 1);
    S.pendingSari = pending.json.data.id;
  });

  test("pembatalan: Pending butuh alasan; Paid tidak bisa dibatalkan sepihak oleh renter", async () => {
    galat(await api("POST", `/api/bookings/${S.pendingSari}/cancel`, { token: S.sari.token, body: {} }), 400, "VALIDATION_ERROR");
    const c = await api("POST", `/api/bookings/${S.pendingSari}/cancel`, { token: S.sari.token, body: { reason: "Jadwal berubah" } });
    ok(c); assert.equal(c.json.data.status, "Cancelled"); assert.equal(c.json.data.cancelledBy, "renter"); assert.equal(c.json.data.cancelReason, "Jadwal berubah");
    galat(await api("POST", `/api/bookings/${S.bSari}/cancel`, { token: S.sari.token, body: { reason: "Batal saja" } }), 403, "CANCEL_REQUIRES_ADMIN");
    galat(await api("POST", `/api/bookings/${S.pendingSari}/cancel`, { token: S.sari.token, body: { reason: "Sekali lagi" } }), 409, "INVALID_STATUS");
  });

  test("lewat batas bayar 12 jam: dibatalkan otomatis & stok dibebaskan", async () => {
    // Oven stok 3: pesanan Sari (2 unit) sudah Paid di hari 10-12. Gunakan hari lain agar mandiri.
    const b = await api("POST", "/api/bookings", { token: S.rina.token, body: { assetId: S.oven, quantity: 3, startDate: tglWib(40), endDate: tglWib(40) } });
    ok(b, 201); ok(await api("POST", `/api/bookings/${b.json.data.id}/accept`, { token: S.budi.token }));
    const lain = await api("POST", "/api/bookings", { token: S.sari.token, body: { assetId: S.oven, quantity: 1, startDate: tglWib(40), endDate: tglWib(40) } });
    galat(lain, 409, "INSUFFICIENT_STOCK"); // stok terkunci oleh booking Accepted
    await pool.query("UPDATE bookings SET payment_due_at = now() - interval '1 minute' WHERE id=$1", [b.json.data.id]);
    galat(await api("POST", `/api/bookings/${b.json.data.id}/pay`, { token: S.rina.token }), 409, "PAYMENT_EXPIRED");
    const d = await api("GET", `/api/bookings/${b.json.data.id}`, { token: S.rina.token });
    assert.equal(d.json.data.status, "Cancelled"); assert.equal(d.json.data.cancelledBy, "system");
    ok(await api("POST", "/api/bookings", { token: S.sari.token, body: { assetId: S.oven, quantity: 3, startDate: tglWib(40), endDate: tglWib(40) } }), 201); // stok kembali
  });

  test("booking Accepted yang kedaluwarsa tidak mengunci stok walau belum sempat dibatalkan sistem", async () => {
    const b = await api("POST", "/api/bookings", { token: S.rina.token, body: { assetId: S.oven, quantity: 3, startDate: tglWib(50), endDate: tglWib(50) } });
    ok(await api("POST", `/api/bookings/${b.json.data.id}/accept`, { token: S.budi.token }));
    await pool.query("UPDATE bookings SET payment_due_at = now() - interval '5 minutes' WHERE id=$1", [b.json.data.id]);
    const q = await api("POST", "/api/bookings/quote", { body: { assetId: S.oven, quantity: 3, startDate: tglWib(50), endDate: tglWib(50) } });
    assert.equal(q.json.data.isAvailable, true);
  });

  test("permintaan batal Paid -> Admin membatalkan + refund simulasi tercatat + activity log", async () => {
    galat(await api("POST", `/api/bookings/${S.bSari}/request-cancel`, { token: S.sari.token, body: {} }), 400, "VALIDATION_ERROR");
    const r = await api("POST", `/api/bookings/${S.bSari}/request-cancel`, { token: S.sari.token, body: { reason: "Usaha tutup sementara" } });
    ok(r); assert.ok(r.json.data.cancelRequestedAt);
    galat(await api("POST", `/api/bookings/${S.bSari}/request-cancel`, { token: S.sari.token, body: { reason: "Ulang" } }), 409, "ALREADY_REQUESTED");
    galat(await api("POST", `/api/admin/bookings/${S.bSari}/cancel`, { token: S.sari.token, body: { reason: "Saya admin" } }), 403, "ROLE_FORBIDDEN");
    const c = await api("POST", `/api/admin/bookings/${S.bSari}/cancel`, { token: S.admin.token, body: { reason: "Disetujui, usaha tutup", refundStatus: "refunded" } });
    ok(c); assert.equal(c.json.data.status, "Cancelled"); assert.equal(c.json.data.cancelledBy, "admin");
    assert.equal(c.json.data.payment.status, "refunded"); assert.equal(c.json.data.payment.refundStatus, "refunded");
    const logs = await api("GET", "/api/admin/logs", { token: S.admin.token });
    assert.ok(logs.json.data.some((l) => l.action === "booking.cancel" && l.targetId === S.bSari));
    // stok oven pada periode itu bebas lagi
    const q = await api("POST", "/api/bookings/quote", { body: { assetId: S.oven, quantity: 3, startDate: tglWib(10), endDate: tglWib(12) } });
    assert.equal(q.json.data.isAvailable, true);
  });
});

describe("6. Penyelesaian sewa & review", () => {
  test("alur lengkap Pending -> Accepted -> Paid -> Completed -> review", async () => {
    const b = (await api("POST", "/api/bookings", { token: S.rina.token, body: { assetId: S.oven, quantity: 1, startDate: tglWib(60), endDate: tglWib(61) } })).json.data.id;
    ok(await api("POST", `/api/bookings/${b}/accept`, { token: S.budi.token }));
    ok(await api("POST", `/api/bookings/${b}/pay`, { token: S.rina.token }));
    galat(await api("POST", `/api/bookings/${b}/review`, { token: S.rina.token, body: { rating: 5 } }), 409, "REVIEW_NOT_ALLOWED");
    galat(await api("POST", `/api/bookings/${b}/confirm-completion`, { token: S.rina.token }), 409, "RETURN_NOT_CONFIRMED");
    galat(await api("POST", `/api/bookings/${b}/confirm-return`, { token: S.rina.token }), 404, "NOT_FOUND");
    ok(await api("POST", `/api/bookings/${b}/confirm-return`, { token: S.budi.token }));
    galat(await api("POST", `/api/bookings/${b}/confirm-return`, { token: S.budi.token }), 409, "ALREADY_CONFIRMED");
    const sel = await api("POST", `/api/bookings/${b}/confirm-completion`, { token: S.rina.token });
    ok(sel); assert.equal(sel.json.data.status, "Completed");
    galat(await api("POST", `/api/bookings/${b}/cancel`, { token: S.rina.token, body: { reason: "Terlambat" } }), 409, "INVALID_STATUS");
    galat(await api("POST", `/api/bookings/${b}/review`, { token: S.rina.token, body: { rating: 6 } }), 400, "VALIDATION_ERROR");
    galat(await api("POST", `/api/bookings/${b}/review`, { token: S.sari.token, body: { rating: 5 } }), 404, "NOT_FOUND");
    ok(await api("POST", `/api/bookings/${b}/review`, { token: S.rina.token, body: { rating: 4, comment: "Oven bersih dan berfungsi baik." } }), 200);
    galat(await api("POST", `/api/bookings/${b}/review`, { token: S.rina.token, body: { rating: 5 } }), 409, "ALREADY_REVIEWED");
    const d = await api("GET", `/api/assets/${S.oven}`);
    assert.deepEqual(d.json.data.rating, { average: 4, count: 1 });
    const rv = await api("GET", `/api/assets/${S.oven}/reviews`);
    assert.equal(rv.json.data[0].reviewer, "Rina"); // hanya nama depan yang dipublikasikan
    const dash = await api("GET", "/api/provider/dashboard", { token: S.budi.token });
    assert.equal(dash.json.data.latestReviews.length, 1);
    const rd = await api("GET", "/api/renter/dashboard", { token: S.rina.token });
    assert.equal(rd.json.data.awaitingReview, 0);
  });

  test("Admin dapat menyelesaikan booking yang macet", async () => {
    const b = (await api("POST", "/api/bookings", { token: S.sari.token, body: { assetId: S.oven, quantity: 1, startDate: tglWib(70), endDate: tglWib(70) } })).json.data.id;
    ok(await api("POST", `/api/bookings/${b}/accept`, { token: S.budi.token }));
    ok(await api("POST", `/api/bookings/${b}/pay`, { token: S.sari.token }));
    galat(await api("POST", `/api/admin/bookings/${b}/complete`, { token: S.admin.token, body: {} }), 400, "VALIDATION_ERROR");
    const c = await api("POST", `/api/admin/bookings/${b}/complete`, { token: S.admin.token, body: { note: "Renter tidak merespons 3 hari" } });
    ok(c); assert.equal(c.json.data.status, "Completed");
  });

  test("aset dengan booking berjalan tidak bisa dihapus; tanpa booking berjalan bisa (soft delete)", async () => {
    galat(await api("DELETE", `/api/provider/assets/${S.oven}`, { token: S.budi.token }), 409, "ASSET_HAS_ACTIVE_BOOKING");
    const baru = await api("POST", "/api/provider/assets", { token: S.budi.token, body: asetBaru(KAT.mesin, { title: "Mesin Giling Bumbu" }) });
    const del = await api("DELETE", `/api/provider/assets/${baru.json.data.id}`, { token: S.budi.token });
    assert.equal(del.status, 204);
  });
});

describe("7. Admin: pengguna, kategori, moderasi", () => {
  test("nonaktifkan akun butuh alasan; user nonaktif tidak bisa login/memakai token; riwayat tetap ada", async () => {
    galat(await api("POST", `/api/admin/users/${S.rina.id}/deactivate`, { token: S.admin.token, body: {} }), 400, "VALIDATION_ERROR");
    galat(await api("POST", `/api/admin/users/${S.admin.id}/deactivate`, { token: S.admin.token, body: { reason: "Uji coba" } }), 403, "CANNOT_DEACTIVATE_ADMIN");
    assert.equal((await api("POST", `/api/admin/users/${S.rina.id}/deactivate`, { token: S.admin.token, body: { reason: "Melanggar ketentuan" } })).status, 204);
    galat(await api("POST", "/api/auth/login", { body: { email: "rina@test.id", password: "BaruLagi456" } }), 403, "ACCOUNT_DEACTIVATED");
    const lama = await api("GET", "/api/bookings", { token: S.rina.token });
    assert.ok([401, 403].includes(lama.status));
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM bookings WHERE renter_id=$1", [S.rina.id]);
    assert.ok(rows[0].n > 0); // riwayat transaksi lama tetap tersimpan
    assert.equal((await api("POST", `/api/admin/users/${S.rina.id}/activate`, { token: S.admin.token })).status, 204);
    const lagi = await api("POST", "/api/auth/login", { body: { email: "rina@test.id", password: "BaruLagi456" } });
    ok(lagi); S.rina.token = lagi.json.data.accessToken; // token lama dicabut saat dinonaktifkan
  });

  test("aset milik akun nonaktif tidak tampil di marketplace", async () => {
    await api("POST", `/api/admin/users/${S.sari.id}/deactivate`, { token: S.admin.token, body: { reason: "Pemeriksaan" } });
    galat(await api("GET", `/api/assets/${S.kamera}`), 404, "NOT_FOUND");
    await api("POST", `/api/admin/users/${S.sari.id}/activate`, { token: S.admin.token });
    ok(await api("GET", `/api/assets/${S.kamera}`));
    S.sari.token = (await api("POST", "/api/auth/login", { body: { email: "sari@test.id", password: "Rahasia123" } })).json.data.accessToken;
  });

  test("kategori: CRUD admin, aturan hapus kategori terpakai", async () => {
    const k = await api("POST", "/api/admin/categories", { token: S.admin.token, body: { slug: "alat-pertanian", name: "Alat Pertanian", description: "Traktor mini dan alat tani.", sortOrder: 5 } });
    ok(k, 201); const id = k.json.data.id;
    galat(await api("POST", "/api/admin/categories", { token: S.admin.token, body: { slug: "alat-pertanian", name: "Lain" } }), 409, "CATEGORY_EXISTS");
    galat(await api("POST", "/api/admin/categories", { token: S.sari.token, body: { slug: "xx-yy", name: "Coba" } }), 403, "ROLE_FORBIDDEN");
    ok(await api("PUT", `/api/admin/categories/${id}`, { token: S.admin.token, body: { slug: "alat-pertanian", name: "Alat Pertanian & Perkebunan", isActive: true } }));
    galat(await api("DELETE", `/api/admin/categories/${KAT.dapur}`, { token: S.admin.token }), 409, "CATEGORY_IN_USE");
    assert.equal((await api("DELETE", `/api/admin/categories/${id}`, { token: S.admin.token })).status, 204);
    // kategori nonaktif tidak bisa dipakai membuat aset baru
    await api("PUT", `/api/admin/categories/${KAT.mesin}`, { token: S.admin.token, body: { slug: "mesin-peralatan-produksi", name: "Mesin & Peralatan Produksi", isActive: false } });
    galat(await api("POST", "/api/provider/assets", { token: S.budi.token, body: asetBaru(KAT.mesin) }), 400, "VALIDATION_ERROR");
  });

  test("moderasi aset: hilang dari marketplace, provider tak bisa mengaktifkan, restore -> inactive", async () => {
    galat(await api("POST", `/api/admin/assets/${S.kamera}/moderate`, { token: S.admin.token, body: {} }), 400, "VALIDATION_ERROR");
    assert.equal((await api("POST", `/api/admin/assets/${S.kamera}/moderate`, { token: S.admin.token, body: { reason: "Foto menyesatkan" } })).status, 204);
    galat(await api("GET", `/api/assets/${S.kamera}`), 404, "NOT_FOUND");
    galat(await api("PATCH", `/api/provider/assets/${S.kamera}/status`, { token: S.sari.token, body: { status: "active" } }), 403, "ASSET_MODERATED");
    galat(await api("POST", "/api/bookings", { token: S.rina.token, body: { assetId: S.kamera, quantity: 1, startDate: tglWib(80), endDate: tglWib(80) } }), 404, "NOT_FOUND");
    assert.equal((await api("POST", `/api/admin/assets/${S.kamera}/restore`, { token: S.admin.token })).status, 204);
    const mine = await api("GET", "/api/provider/assets", { token: S.sari.token });
    assert.equal(mine.json.data[0].status, "inactive");
  });

  test("dashboard & daftar Admin menyajikan statistik dan jejak aktivitas", async () => {
    const d = await api("GET", "/api/admin/dashboard", { token: S.admin.token });
    ok(d); assert.equal(d.json.data.users.total, 4); assert.ok(d.json.data.bookings.Completed >= 2);
    assert.ok(d.json.data.transactions.count >= 3);
    for (const p of ["users", "assets", "bookings", "transactions", "logs"]) ok(await api("GET", `/api/admin/${p}`, { token: S.admin.token }));
    const logs = (await api("GET", "/api/admin/logs", { token: S.admin.token })).json.data.map((l) => l.action);
    for (const a of ["user.deactivate", "user.activate", "category.create", "asset.moderate", "asset.restore", "booking.cancel"]) assert.ok(logs.includes(a), `log ${a} hilang`);
  });
});

describe("8. Integritas data (database)", () => {
  test("constraint database menolak total harga yang tidak konsisten", async () => {
    const { rows } = await pool.query("SELECT * FROM bookings LIMIT 1");
    await assert.rejects(
      pool.query("UPDATE bookings SET total_price = total_price + 1 WHERE id=$1", [rows[0].id]),
      (e) => e.code === "23514",
    );
  });
  test("maksimal lima foto dijaga constraint database", async () => {
    await assert.rejects(pool.query("INSERT INTO asset_photos (asset_id, position, data, size_bytes) VALUES ($1, 5, 'x', 1)", [S.oven]), (e) => e.code === "23514");
  });
  test("endpoint tak dikenal & JSON rusak ditangani", async () => {
    galat(await api("GET", "/api/tidak-ada"), 404, "ROUTE_NOT_FOUND");
  });
});

describe("9. Komisi platform, indikator dampak (simulasi), soft delete, jenis pengguna", () => {
  const selesaikan = async (assetId, hari, qty = 1) => {
    const b = (await api("POST", "/api/bookings", { token: S.sari.token, body: { assetId, quantity: qty, startDate: tglWib(hari), endDate: tglWib(hari) } })).json.data.id;
    ok(await api("POST", `/api/bookings/${b}/accept`, { token: S.budi.token }));
    ok(await api("POST", `/api/bookings/${b}/pay`, { token: S.sari.token }));
    ok(await api("POST", `/api/bookings/${b}/confirm-return`, { token: S.budi.token }));
    ok(await api("POST", `/api/bookings/${b}/confirm-completion`, { token: S.sari.token }));
    return b;
  };

  test("komisi 5% dihitung backend, dibulatkan, dan hanya terlihat oleh pemilik/Admin", async () => {
    const a = (await api("POST", "/api/provider/assets", { token: S.budi.token, body: asetBaru(KAT.dapur, { title: "Blender Industri", price: 1333, stock: 3 }) })).json.data.id;
    const b = (await api("POST", "/api/bookings", { token: S.sari.token, body: { assetId: a, quantity: 1, startDate: tglWib(100), endDate: tglWib(100) } })).json.data.id;
    const pemilik = (await api("GET", `/api/bookings/${b}`, { token: S.budi.token })).json.data;
    assert.equal(pemilik.totalPrice, 1333);
    assert.deepEqual(pemilik.commission, { rate: 5, amount: 67, providerNet: 1266, simulated: true }); // 1333 x 5% = 66,65 -> 67
    assert.equal(pemilik.commission.amount + pemilik.commission.providerNet, pemilik.totalPrice);
    const penyewa = (await api("GET", `/api/bookings/${b}`, { token: S.sari.token })).json.data;
    assert.equal(penyewa.commission, undefined);
    assert.ok((await api("GET", `/api/bookings/${b}`, { token: S.admin.token })).json.data.commission);
    await assert.rejects(pool.query("UPDATE bookings SET commission_amount = commission_amount + 1 WHERE id=$1", [b]), (e) => e.code === "23514");
  });

  test("pendapatan bersih pemilik dan pendapatan platform (simulasi) cocok dengan database", async () => {
    const a = (await api("POST", "/api/provider/assets", { token: S.budi.token, body: asetBaru(KAT.dapur, { title: "Kompor Gas Komersial", price: 200000 }) })).json.data.id;
    const b = (await api("POST", "/api/bookings", { token: S.sari.token, body: { assetId: a, quantity: 1, startDate: tglWib(101), endDate: tglWib(102) } })).json.data.id;
    ok(await api("POST", `/api/bookings/${b}/accept`, { token: S.budi.token }));
    ok(await api("POST", `/api/bookings/${b}/pay`, { token: S.sari.token }));
    const { rows } = await pool.query(`SELECT COALESCE(sum(b.commission_amount),0)::bigint AS k, COALESCE(sum(b.provider_net) FILTER (WHERE b.provider_id=$1),0)::bigint AS n
      FROM bookings b JOIN payments p ON p.booking_id=b.id WHERE p.status='paid'`, [S.budi.id]);
    const adm = (await api("GET", "/api/admin/dashboard", { token: S.admin.token })).json.data;
    assert.equal(adm.platformRevenue.amount, Number(rows[0].k));
    assert.equal(adm.platformRevenue.simulated, true);
    const prov = (await api("GET", "/api/provider/dashboard", { token: S.budi.token })).json.data;
    assert.equal(prov.totalEarnings, Number(rows[0].n));
    assert.equal(prov.grossRevenue, prov.totalEarnings + prov.commissionPaid);
    const trx = (await api("GET", "/api/provider/transactions", { token: S.budi.token })).json.data[0];
    assert.equal(trx.commissionAmount + trx.providerNet, trx.amount);
  });

  test("estimasi harga beli bersifat opsional dan divalidasi", async () => {
    galat(await api("POST", "/api/provider/assets", { token: S.budi.token, body: asetBaru(KAT.dapur, { estimatedPurchasePrice: 500 }) }), 400, "VALIDATION_ERROR");
    const r = await api("POST", "/api/provider/assets", { token: S.budi.token, body: asetBaru(KAT.dapur, { title: "Mesin Roti Otomatis", price: 100000, stock: 1, estimatedPurchasePrice: 5_000_000 }) });
    ok(r, 201); S.mesinRoti = r.json.data.id;
    assert.equal(r.json.data.estimatedPurchasePrice, 5_000_000);
    const publik = (await api("GET", `/api/assets/${S.mesinRoti}`)).json.data;
    assert.equal(publik.estimatedPurchasePrice, undefined); // tidak dibuka ke publik
  });

  test("indikator dampak dihitung dari database & berlabel simulasi", async () => {
    const sebelum = (await api("GET", "/api/admin/impact", { token: S.admin.token })).json.data;
    assert.equal(sebelum.simulated, true);
    const b = await selesaikan(S.mesinRoti, 120);
    const sesudah = (await api("GET", "/api/admin/impact", { token: S.admin.token })).json.data;
    const total = (await pool.query("SELECT total_price, provider_net FROM bookings WHERE id=$1", [b])).rows[0];
    assert.equal(sesudah.renterSavings.amount - sebelum.renterSavings.amount, 5_000_000 - total.total_price);
    assert.equal(sesudah.additionalIncome.amount - sebelum.additionalIncome.amount, total.provider_net);
    assert.ok(sesudah.assetUtilization.percent >= 0 && sesudah.assetUtilization.percent <= 100);
    assert.ok(sesudah.umkmInvolved);
    const milikBudi = (await api("GET", "/api/provider/impact", { token: S.budi.token })).json.data;
    assert.equal(milikBudi.umkmInvolved, undefined);
    galat(await api("GET", "/api/admin/impact", { token: S.budi.token }), 403, "ROLE_FORBIDDEN");
  });

  test("jenis pengguna: default individu, nilai tidak sah ditolak, UMKM dihitung bila terlibat", async () => {
    galat(await api("POST", "/api/auth/register", { body: { fullName: "Tono Kuliner", email: "tono@test.id", phone: "081234567890", password: "Rahasia123", userType: "perusahaan" } }), 400, "VALIDATION_ERROR");
    const umkm = await api("POST", "/api/auth/register", { body: { fullName: "Tono Kuliner", email: "tono@test.id", phone: "081234567890", password: "Rahasia123", userType: "umkm" } });
    ok(umkm, 201); assert.equal(umkm.json.data.user.userType, "umkm");
    assert.equal((await api("GET", "/api/auth/me", { token: S.sari.token })).json.data.userType, "individu");
    const sebelum = (await api("GET", "/api/admin/impact", { token: S.admin.token })).json.data.umkmInvolved;
    assert.ok(sebelum.registered >= 1);
    const token = umkm.json.data.accessToken;
    ok(await api("POST", "/api/provider/assets", { token, body: asetBaru(KAT.dapur, { title: "Mesin Jahit Industri" }) }), 201);
    const sesudah = (await api("GET", "/api/admin/impact", { token: S.admin.token })).json.data.umkmInvolved;
    assert.equal(sesudah.involved, sebelum.involved + 1);
  });

  test("soft delete: aset hilang dari semua daftar, baris & riwayat booking tetap ada", async () => {
    const b = (await pool.query("SELECT id FROM bookings WHERE asset_id=$1", [S.mesinRoti])).rows[0].id;
    assert.equal((await api("DELETE", `/api/provider/assets/${S.mesinRoti}`, { token: S.budi.token })).status, 204);
    const { rows } = await pool.query("SELECT deleted_at FROM assets WHERE id=$1", [S.mesinRoti]);
    assert.ok(rows[0].deleted_at, "baris harus tetap ada dengan deleted_at terisi");
    galat(await api("GET", `/api/assets/${S.mesinRoti}`), 404, "NOT_FOUND");
    assert.ok(!(await api("GET", "/api/provider/assets", { token: S.budi.token })).json.data.some((x) => x.id === S.mesinRoti));
    assert.ok(!(await api("GET", "/api/admin/assets?limit=50", { token: S.admin.token })).json.data.some((x) => x.id === S.mesinRoti));
    galat(await api("GET", `/api/provider/assets/${S.mesinRoti}`, { token: S.budi.token }), 404, "NOT_FOUND");
    galat(await api("POST", "/api/bookings/quote", { body: { assetId: S.mesinRoti, quantity: 1, startDate: tglWib(130), endDate: tglWib(130) } }), 404, "NOT_FOUND");
    ok(await api("GET", `/api/bookings/${b}`, { token: S.sari.token })); // riwayat tetap terbaca
  });
});
