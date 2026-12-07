import { query, tx } from "../db/tx.js";
import { env } from "../config/env.js";
import { dilarang, invalid, konflik, tidakAda } from "../lib/http.js";
import { hitungKomisi, hitungTotal, periode } from "../lib/waktu.js";
import { catatAdmin } from "./logs.js";

/** Booking yang "mengunci" stok: Paid, atau Accepted yang batas bayarnya belum lewat. Pending tidak mengunci. */
const MENGUNCI = `(x.status = 'Paid' OR (x.status = 'Accepted' AND x.payment_due_at > now()))`;

/** Batalkan otomatis booking Accepted yang melewati batas pembayaran (dijalankan "malas" saat ada request). */
export async function batalkanKedaluwarsa(db = { query }) {
  const r = await db.query(
    `UPDATE bookings SET status='Cancelled', cancelled_by='system', cancelled_at=now(),
            cancel_reason='Batas waktu pembayaran terlewati', updated_at=now()
     WHERE status='Accepted' AND payment_due_at <= now()`,
  );
  return r.rowCount;
}

async function terpesan(db, assetId, start, end, kecualiId = null) {
  const { rows } = await db.query(
    `SELECT COALESCE(sum(x.quantity), 0)::int AS n FROM bookings x
     WHERE x.asset_id = $1 AND x.start_at < $3 AND x.end_at > $2 AND ${MENGUNCI}
       AND ($4::bigint IS NULL OR x.id <> $4)`,
    [assetId, start, end, kecualiId],
  );
  return rows[0].n;
}

async function asetBisaDisewa(db, assetId) {
  const { rows } = await db.query(
    `SELECT a.*, c.is_active AS category_active, u.is_active AS provider_active
     FROM assets a JOIN categories c ON c.id=a.category_id JOIN users u ON u.id=a.provider_id WHERE a.id=$1`,
    [assetId],
  );
  const a = rows[0];
  if (!a || a.deleted_at || a.status !== "active" || !a.is_available || !a.category_active || !a.provider_active) {
    tidakAda("Aset tidak tersedia untuk disewa.");
  }
  return a;
}

/** Hitung harga + cek ketersediaan tanpa membuat booking. */
export async function hitungQuote(body) {
  await batalkanKedaluwarsa();
  const a = await asetBisaDisewa({ query }, body.assetId);
  const p = periode(body, a.price_unit);
  if (body.quantity > a.stock) invalid(`Jumlah unit melebihi stok aset (${a.stock}).`);
  const dipesan = await terpesan({ query }, a.id, p.start, p.end);
  const tersedia = Math.max(0, a.stock - dipesan);
  return {
    assetId: a.id,
    priceUnit: a.price_unit,
    unitPrice: a.price,
    duration: p.duration,
    quantity: body.quantity,
    totalPrice: hitungTotal(a.price, p.duration, body.quantity),
    startAt: p.start.toISOString(),
    endAt: p.end.toISOString(),
    availableUnits: tersedia,
    isAvailable: tersedia >= body.quantity,
  };
}

export async function buatBooking(renterId, body) {
  await batalkanKedaluwarsa();
  const a = await asetBisaDisewa({ query }, body.assetId);
  if (a.provider_id === renterId) dilarang("OWN_ASSET", "Anda tidak dapat menyewa aset milik sendiri.");
  const p = periode(body, a.price_unit);
  if (body.quantity > a.stock) invalid(`Jumlah unit melebihi stok aset (${a.stock}).`);
  // Pengecekan awal (belum mengunci). Kepastian stok diputuskan saat Provider menerima.
  const tersedia = a.stock - (await terpesan({ query }, a.id, p.start, p.end));
  if (tersedia < body.quantity) konflik("INSUFFICIENT_STOCK", `Stok pada periode ini tinggal ${Math.max(0, tersedia)} unit.`);
  const total = hitungTotal(a.price, p.duration, body.quantity);
  const k = hitungKomisi(total, env.commissionPercent); // komisi dihitung backend, disalin ke booking
  const { rows } = await query(
    `INSERT INTO bookings (asset_id, renter_id, provider_id, start_at, end_at, quantity, unit_price, price_unit, duration, total_price,
                           commission_rate, commission_amount, provider_net, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
    [a.id, renterId, a.provider_id, p.start, p.end, body.quantity, a.price, a.price_unit, p.duration,
      total, k.commissionRate, k.commissionAmount, k.providerNet, body.notes],
  );
  return rows[0].id;
}

/* ---------------- Baca ---------------- */

const DASAR = `
  SELECT b.*, a.title AS asset_title, a.location AS asset_location, a.address_detail AS asset_address,
         ru.full_name AS renter_name, ru.phone AS renter_phone,
         pu.full_name AS provider_name, pu.phone AS provider_phone,
         (SELECT p.id FROM asset_photos p WHERE p.asset_id = a.id ORDER BY p.position LIMIT 1) AS cover_photo_id,
         pay.status AS payment_status, pay.refund_status, pay.refund_note, pay.paid_at AS payment_paid_at,
         (rv.id IS NOT NULL) AS has_review
  FROM bookings b
  JOIN assets a ON a.id = b.asset_id
  JOIN users ru ON ru.id = b.renter_id
  JOIN users pu ON pu.id = b.provider_id
  LEFT JOIN payments pay ON pay.booking_id = b.id
  LEFT JOIN reviews rv ON rv.booking_id = b.id`;

function aksi(b, peran) {
  const daftar = [];
  const sekarang = Date.now();
  if (peran === "renter") {
    if (["Pending", "Accepted"].includes(b.status)) daftar.push("cancel");
    if (b.status === "Accepted" && new Date(b.payment_due_at) > sekarang) daftar.push("pay");
    if (b.status === "Paid" && !b.cancel_requested_at) daftar.push("request_cancel");
    if (b.status === "Paid" && b.provider_returned_at && !b.renter_confirmed_at) daftar.push("confirm_completion");
    if (b.status === "Completed" && !b.has_review) daftar.push("review");
  } else if (peran === "provider") {
    if (b.status === "Pending") daftar.push("accept", "reject");
    if (b.status === "Paid" && !b.provider_returned_at) daftar.push("confirm_return");
  } else if (peran === "admin") {
    if (["Pending", "Accepted", "Paid"].includes(b.status)) daftar.push("admin_cancel");
    if (b.status === "Paid") daftar.push("admin_complete");
    if (b.status === "Paid" && b.cancel_requested_at) daftar.push("dismiss_cancel_request");
  }
  return daftar;
}

export function petaBooking(r, peran) {
  const kontakTerbuka = peran === "admin" || ["Accepted", "Paid", "Completed"].includes(r.status);
  return {
    id: r.id,
    status: r.status,
    asset: { id: r.asset_id, title: r.asset_title, location: r.asset_location, coverUrl: r.cover_photo_id ? `/api/assets/${r.asset_id}/photos/${r.cover_photo_id}` : null,
      ...(["Paid", "Completed"].includes(r.status) || peran === "admin" || peran === "provider" ? { addressDetail: r.asset_address } : {}) },
    renter: { id: r.renter_id, name: r.renter_name, ...(kontakTerbuka && peran !== "renter" ? { phone: r.renter_phone } : {}) },
    provider: { id: r.provider_id, name: r.provider_name, ...(kontakTerbuka && peran !== "provider" ? { phone: r.provider_phone } : {}) },
    startAt: r.start_at, endAt: r.end_at, quantity: r.quantity,
    unitPrice: r.unit_price, priceUnit: r.price_unit, duration: r.duration, totalPrice: r.total_price,
    // Komisi dibebankan ke pemilik aset, jadi rinciannya tidak ditampilkan ke penyewa.
    ...(peran !== "renter" ? { commission: { rate: r.commission_rate, amount: r.commission_amount, providerNet: r.provider_net, simulated: true } } : {}),
    notes: r.notes, rejectReason: r.reject_reason,
    acceptedAt: r.accepted_at, paymentDueAt: r.payment_due_at, paidAt: r.paid_at,
    providerReturnedAt: r.provider_returned_at, renterConfirmedAt: r.renter_confirmed_at,
    completedAt: r.completed_at, completionNote: r.completion_note,
    cancelledAt: r.cancelled_at, cancelledBy: r.cancelled_by, cancelReason: r.cancel_reason,
    cancelRequestedAt: r.cancel_requested_at, cancelRequestReason: r.cancel_request_reason,
    payment: r.payment_status ? { status: r.payment_status, refundStatus: r.refund_status, refundNote: r.refund_note, paidAt: r.payment_paid_at } : null,
    hasReview: r.has_review,
    createdAt: r.created_at,
    allowedActions: aksi(r, peran),
  };
}

export async function daftar(peran, userId, { status, q }, p) {
  await batalkanKedaluwarsa();
  const w = ["TRUE"]; const v = [];
  if (peran === "renter") { v.push(userId); w.push(`b.renter_id = $${v.length}`); }
  if (peran === "provider") { v.push(userId); w.push(`b.provider_id = $${v.length}`); }
  if (status) { v.push(status); w.push(`b.status = $${v.length}`); }
  if (q) { v.push(`%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`); w.push(`(a.title ILIKE $${v.length} OR ru.full_name ILIKE $${v.length} OR pu.full_name ILIKE $${v.length})`); }
  const where = w.join(" AND ");
  const total = (await query(
    `SELECT count(*) AS n FROM bookings b JOIN assets a ON a.id=b.asset_id JOIN users ru ON ru.id=b.renter_id JOIN users pu ON pu.id=b.provider_id WHERE ${where}`, v,
  )).rows[0].n;
  const { rows } = await query(`${DASAR} WHERE ${where} ORDER BY b.created_at DESC, b.id DESC LIMIT ${p.limit} OFFSET ${p.offset}`, v);
  return { items: rows.map((r) => petaBooking(r, peran)), total };
}

export async function detail(user, bookingId) {
  await batalkanKedaluwarsa();
  const { rows } = await query(`${DASAR} WHERE b.id = $1`, [bookingId]);
  const r = rows[0];
  const peran = user.role === "admin" ? "admin" : r?.renter_id === user.id ? "renter" : r?.provider_id === user.id ? "provider" : null;
  if (!r || !peran) tidakAda("Booking tidak ditemukan.");
  return petaBooking(r, peran);
}

/* ---------------- Transisi status ---------------- */

/** Kunci aset dulu, baru booking (urutan konsisten -> tidak deadlock). */
async function kunciBooking(c, bookingId) {
  const awal = (await c.query("SELECT asset_id FROM bookings WHERE id=$1", [bookingId])).rows[0];
  if (!awal) tidakAda("Booking tidak ditemukan.");
  const aset = (await c.query("SELECT * FROM assets WHERE id=$1 FOR UPDATE", [awal.asset_id])).rows[0];
  const b = (await c.query("SELECT * FROM bookings WHERE id=$1 FOR UPDATE", [bookingId])).rows[0];
  return { b, aset };
}

const salahStatus = (b, kata) => konflik("INVALID_STATUS", `Booking berstatus ${b.status}; tidak dapat ${kata}.`);

export async function terima(providerId, bookingId) {
  return tx(async (c) => {
    await batalkanKedaluwarsa(c);
    const { b, aset } = await kunciBooking(c, bookingId);
    if (b.provider_id !== providerId) tidakAda("Booking tidak ditemukan.");
    if (b.status !== "Pending") salahStatus(b, "diterima");
    if (aset.status !== "active" || !aset.is_available) konflik("ASSET_UNAVAILABLE", "Aset sedang tidak tersedia. Aktifkan aset terlebih dahulu.");
    if (new Date(b.end_at) <= new Date()) konflik("PERIOD_PASSED", "Periode sewa sudah lewat.");
    // Cek ulang stok di bawah kunci aset => dua booking tidak bisa sama-sama lolos (anti overbooking).
    const dipesan = await terpesan(c, b.asset_id, b.start_at, b.end_at, b.id);
    if (aset.stock - dipesan < b.quantity) {
      konflik("INSUFFICIENT_STOCK", `Stok pada periode ini tinggal ${Math.max(0, aset.stock - dipesan)} unit; booking tidak dapat diterima.`);
    }
    await c.query(
      `UPDATE bookings SET status='Accepted', accepted_at=now(), payment_due_at=now() + make_interval(mins => $2), updated_at=now() WHERE id=$1`,
      [bookingId, env.paymentWindowMinutes],
    );
  });
}

export async function tolak(providerId, bookingId, reason) {
  return tx(async (c) => {
    const { b } = await kunciBooking(c, bookingId);
    if (b.provider_id !== providerId) tidakAda("Booking tidak ditemukan.");
    if (b.status !== "Pending") salahStatus(b, "ditolak");
    await c.query(`UPDATE bookings SET status='Rejected', reject_reason=$2, updated_at=now() WHERE id=$1`, [bookingId, reason]);
  });
}

export async function bayar(renterId, bookingId) {
  await batalkanKedaluwarsa(); // di luar transaksi agar pembatalan otomatis tetap tersimpan
  return tx(async (c) => {
    const { b } = await kunciBooking(c, bookingId);
    if (b.renter_id !== renterId) tidakAda("Booking tidak ditemukan.");
    if (b.status === "Cancelled" && b.cancelled_by === "system") {
      konflik("PAYMENT_EXPIRED", "Batas waktu pembayaran sudah terlewati. Booking dibatalkan otomatis.");
    }
    if (b.status !== "Accepted") salahStatus(b, "dibayar");
    await c.query(`INSERT INTO payments (booking_id, amount, method, status) VALUES ($1,$2,'simulated','paid')`, [bookingId, b.total_price]);
    await c.query(`UPDATE bookings SET status='Paid', paid_at=now(), updated_at=now() WHERE id=$1`, [bookingId]);
  });
}

export async function batalkanRenter(renterId, bookingId, reason) {
  return tx(async (c) => {
    const { b } = await kunciBooking(c, bookingId);
    if (b.renter_id !== renterId) tidakAda("Booking tidak ditemukan.");
    if (b.status === "Paid") dilarang("CANCEL_REQUIRES_ADMIN", "Booking yang sudah dibayar hanya dapat dibatalkan dengan persetujuan Admin. Ajukan permintaan pembatalan.");
    if (!["Pending", "Accepted"].includes(b.status)) salahStatus(b, "dibatalkan");
    await c.query(
      `UPDATE bookings SET status='Cancelled', cancelled_by='renter', cancelled_at=now(), cancel_reason=$2, updated_at=now() WHERE id=$1`,
      [bookingId, reason],
    );
  });
}

export async function ajukanPembatalan(renterId, bookingId, reason) {
  return tx(async (c) => {
    const { b } = await kunciBooking(c, bookingId);
    if (b.renter_id !== renterId) tidakAda("Booking tidak ditemukan.");
    if (b.status !== "Paid") salahStatus(b, "diajukan pembatalan (hanya untuk booking Paid)");
    if (b.cancel_requested_at) konflik("ALREADY_REQUESTED", "Permintaan pembatalan sudah diajukan dan menunggu Admin.");
    await c.query(`UPDATE bookings SET cancel_requested_at=now(), cancel_request_reason=$2, updated_at=now() WHERE id=$1`, [bookingId, reason]);
  });
}

export async function konfirmasiPengembalian(providerId, bookingId) {
  return tx(async (c) => {
    const { b } = await kunciBooking(c, bookingId);
    if (b.provider_id !== providerId) tidakAda("Booking tidak ditemukan.");
    if (b.status !== "Paid") salahStatus(b, "dikonfirmasi pengembaliannya");
    if (b.provider_returned_at) konflik("ALREADY_CONFIRMED", "Pengembalian sudah dikonfirmasi.");
    await c.query(`UPDATE bookings SET provider_returned_at=now(), updated_at=now() WHERE id=$1`, [bookingId]);
  });
}

export async function konfirmasiSelesai(renterId, bookingId) {
  return tx(async (c) => {
    const { b } = await kunciBooking(c, bookingId);
    if (b.renter_id !== renterId) tidakAda("Booking tidak ditemukan.");
    if (b.status !== "Paid") salahStatus(b, "diselesaikan");
    if (!b.provider_returned_at) konflik("RETURN_NOT_CONFIRMED", "Provider belum mengonfirmasi pengembalian aset.");
    await c.query(
      `UPDATE bookings SET renter_confirmed_at=now(), status='Completed', completed_at=now(), updated_at=now() WHERE id=$1`, [bookingId],
    );
  });
}

export async function beriUlasan(renterId, bookingId, { rating, comment }) {
  return tx(async (c) => {
    const { b } = await kunciBooking(c, bookingId);
    if (b.renter_id !== renterId) tidakAda("Booking tidak ditemukan.");
    if (b.status !== "Completed") konflik("REVIEW_NOT_ALLOWED", "Ulasan hanya dapat diberikan setelah booking Completed.");
    try {
      const { rows } = await c.query(
        `INSERT INTO reviews (booking_id, asset_id, renter_id, rating, comment) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [bookingId, b.asset_id, renterId, rating, comment],
      );
      return rows[0].id;
    } catch (e) {
      if (e.code === "23505") konflik("ALREADY_REVIEWED", "Booking ini sudah diulas.");
      throw e;
    }
  });
}

/* ---------------- Admin ---------------- */

export async function adminBatalkan(adminId, bookingId, { reason, refundStatus }) {
  return tx(async (c) => {
    const { b } = await kunciBooking(c, bookingId);
    if (!["Pending", "Accepted", "Paid"].includes(b.status)) salahStatus(b, "dibatalkan Admin");
    await c.query(
      `UPDATE bookings SET status='Cancelled', cancelled_by='admin', cancelled_at=now(), cancel_reason=$2, updated_at=now() WHERE id=$1`,
      [bookingId, reason],
    );
    if (b.status === "Paid") {
      await c.query(
        `UPDATE payments SET status=$2, refund_status=$2, refund_note=$3, refunded_at=CASE WHEN $2='refunded' THEN now() END WHERE booking_id=$1`,
        [bookingId, refundStatus, reason],
      );
    }
    await catatAdmin(c, adminId, "booking.cancel", "booking", bookingId, { reason, previousStatus: b.status, refundStatus: b.status === "Paid" ? refundStatus : null });
  });
}

export async function adminSelesaikan(adminId, bookingId, note) {
  return tx(async (c) => {
    const { b } = await kunciBooking(c, bookingId);
    if (b.status !== "Paid") salahStatus(b, "diselesaikan Admin");
    await c.query(
      `UPDATE bookings SET status='Completed', completed_at=now(), completion_note=$2,
              provider_returned_at=COALESCE(provider_returned_at, now()), renter_confirmed_at=COALESCE(renter_confirmed_at, now()), updated_at=now() WHERE id=$1`,
      [bookingId, note],
    );
    await catatAdmin(c, adminId, "booking.complete", "booking", bookingId, { note });
  });
}

export async function adminTolakPermintaanBatal(adminId, bookingId, note) {
  return tx(async (c) => {
    const { b } = await kunciBooking(c, bookingId);
    if (b.status !== "Paid" || !b.cancel_requested_at) konflik("NO_CANCEL_REQUEST", "Tidak ada permintaan pembatalan aktif.");
    await c.query(`UPDATE bookings SET cancel_requested_at=NULL, cancel_request_reason=NULL, updated_at=now() WHERE id=$1`, [bookingId]);
    await catatAdmin(c, adminId, "booking.cancel_request_dismissed", "booking", bookingId, { note });
  });
}
