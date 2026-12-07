import { query, tx } from "../db/tx.js";
import { env } from "../config/env.js";
import { dilarang, konflik, tidakAda } from "../lib/http.js";
import { likeAman } from "../lib/validate.js";
import { batalkanKedaluwarsa } from "./bookings.js";
import { catatAdmin } from "./logs.js";

const petaUser = (r) => ({
  id: r.id, fullName: r.full_name, email: r.email, phone: r.phone, role: r.role, userType: r.user_type, isActive: r.is_active,
  deactivationReason: r.deactivation_reason, deactivatedAt: r.deactivated_at, createdAt: r.created_at,
  assetCount: r.asset_count, bookingCount: r.booking_count,
});

export async function daftarUser({ q, active, role }, p) {
  const w = ["TRUE"]; const v = [];
  if (q) { v.push(`%${likeAman(q)}%`); w.push(`(u.full_name ILIKE $${v.length} OR u.email ILIKE $${v.length})`); }
  if (active !== "") { v.push(active === "true"); w.push(`u.is_active = $${v.length}`); }
  if (role) { v.push(role); w.push(`u.role = $${v.length}`); }
  const where = w.join(" AND ");
  const total = (await query(`SELECT count(*) AS n FROM users u WHERE ${where}`, v)).rows[0].n;
  const { rows } = await query(
    `SELECT u.*, (SELECT count(*) FROM assets a WHERE a.provider_id=u.id AND a.deleted_at IS NULL) AS asset_count,
            (SELECT count(*) FROM bookings b WHERE b.renter_id=u.id) AS booking_count
     FROM users u WHERE ${where} ORDER BY u.created_at DESC, u.id DESC LIMIT ${p.limit} OFFSET ${p.offset}`, v,
  );
  return { items: rows.map(petaUser), total };
}

export async function nonaktifkanUser(adminId, userId, reason) {
  return tx(async (c) => {
    const u = (await c.query("SELECT * FROM users WHERE id=$1 FOR UPDATE", [userId])).rows[0];
    if (!u) tidakAda("Pengguna tidak ditemukan.");
    if (u.role === "admin") dilarang("CANNOT_DEACTIVATE_ADMIN", "Akun Admin tidak dapat dinonaktifkan.");
    if (!u.is_active) konflik("ALREADY_INACTIVE", "Akun sudah nonaktif.");
    await c.query(
      `UPDATE users SET is_active=FALSE, deactivation_reason=$2, deactivated_at=now(), token_version=token_version+1, updated_at=now() WHERE id=$1`,
      [userId, reason],
    );
    await catatAdmin(c, adminId, "user.deactivate", "user", userId, { email: u.email, reason });
  });
}

export async function aktifkanUser(adminId, userId) {
  return tx(async (c) => {
    const u = (await c.query("SELECT * FROM users WHERE id=$1 FOR UPDATE", [userId])).rows[0];
    if (!u) tidakAda("Pengguna tidak ditemukan.");
    if (u.is_active) konflik("ALREADY_ACTIVE", "Akun sudah aktif.");
    await c.query(`UPDATE users SET is_active=TRUE, deactivation_reason=NULL, deactivated_at=NULL, updated_at=now() WHERE id=$1`, [userId]);
    await catatAdmin(c, adminId, "user.activate", "user", userId, { email: u.email });
  });
}

export async function daftarTransaksi({ side, userId, status }, p) {
  const w = ["TRUE"]; const v = [];
  if (side === "renter") { v.push(userId); w.push(`b.renter_id = $${v.length}`); }
  if (side === "provider") { v.push(userId); w.push(`b.provider_id = $${v.length}`); }
  if (status) { v.push(status); w.push(`pay.status = $${v.length}`); }
  const where = w.join(" AND ");
  const total = (await query(`SELECT count(*) AS n FROM payments pay JOIN bookings b ON b.id=pay.booking_id WHERE ${where}`, v)).rows[0].n;
  const { rows } = await query(
    `SELECT pay.*, b.id AS booking_id, b.status AS booking_status, b.total_price, b.duration, b.price_unit, b.quantity,
            b.commission_rate, b.commission_amount, b.provider_net,
            a.title AS asset_title, ru.full_name AS renter_name, pu.full_name AS provider_name
     FROM payments pay JOIN bookings b ON b.id=pay.booking_id JOIN assets a ON a.id=b.asset_id
     JOIN users ru ON ru.id=b.renter_id JOIN users pu ON pu.id=b.provider_id
     WHERE ${where} ORDER BY pay.paid_at DESC, pay.id DESC LIMIT ${p.limit} OFFSET ${p.offset}`, v,
  );
  return {
    items: rows.map((r) => ({
      id: r.id, bookingId: r.booking_id, bookingStatus: r.booking_status, amount: r.amount, method: r.method,
      status: r.status, refundStatus: r.refund_status, refundNote: r.refund_note, paidAt: r.paid_at, refundedAt: r.refunded_at,
      assetTitle: r.asset_title, renterName: r.renter_name, providerName: r.provider_name,
      duration: r.duration, priceUnit: r.price_unit, quantity: r.quantity,
      commissionRate: r.commission_rate, commissionAmount: r.commission_amount, providerNet: r.provider_net,
    })),
    total,
  };
}

export async function daftarLog(p) {
  const total = (await query("SELECT count(*) AS n FROM activity_logs")).rows[0].n;
  const { rows } = await query(
    `SELECT l.*, u.full_name AS admin_name FROM activity_logs l JOIN users u ON u.id=l.admin_id
     ORDER BY l.created_at DESC, l.id DESC LIMIT ${p.limit} OFFSET ${p.offset}`,
  );
  return {
    items: rows.map((r) => ({ id: r.id, adminName: r.admin_name, action: r.action, targetType: r.target_type, targetId: r.target_id, details: r.details, createdAt: r.created_at })),
    total,
  };
}

/* ---------------- Dashboard ---------------- */

const hitungStatus = (rows) => Object.fromEntries(rows.map((r) => [r.status, r.n]));

export async function dashboardAdmin() {
  await batalkanKedaluwarsa();
  const [u, a, b, t, log, kom] = await Promise.all([
    query(`SELECT count(*)::int AS total, count(*) FILTER (WHERE is_active)::int AS aktif, count(*) FILTER (WHERE role='admin')::int AS admin FROM users`),
    query(`SELECT status, count(*)::int AS n FROM assets WHERE deleted_at IS NULL GROUP BY status`),
    query(`SELECT status, count(*)::int AS n FROM bookings GROUP BY status`),
    query(`SELECT count(*)::int AS jumlah, COALESCE(sum(amount),0) AS nilai,
                  COALESCE(sum(amount) FILTER (WHERE status='refunded'),0) AS refund FROM payments`),
    query(`SELECT l.id, l.action, l.target_type, l.target_id, l.created_at, u.full_name AS admin_name
           FROM activity_logs l JOIN users u ON u.id=l.admin_id ORDER BY l.created_at DESC, l.id DESC LIMIT 8`),
    // Pendapatan platform (SIMULASI): komisi dari booking yang pembayarannya berstatus 'paid' (tidak dikembalikan).
    query(`SELECT COALESCE(sum(b.commission_amount),0) AS n FROM bookings b JOIN payments pay ON pay.booking_id=b.id WHERE pay.status='paid'`),
  ]);
  return {
    users: u.rows[0],
    assets: hitungStatus(a.rows),
    bookings: hitungStatus(b.rows),
    transactions: { count: t.rows[0].jumlah, totalAmount: t.rows[0].nilai, refundedAmount: t.rows[0].refund },
    platformRevenue: { amount: kom.rows[0].n, commissionPercent: env.commissionPercent, simulated: true },
    recentActivity: log.rows.map((r) => ({ id: r.id, adminName: r.admin_name, action: r.action, targetType: r.target_type, targetId: r.target_id, createdAt: r.created_at })),
  };
}

export async function dashboardRenter(userId) {
  await batalkanKedaluwarsa();
  const [s, aktif, belumUlas, belanja] = await Promise.all([
    query(`SELECT status, count(*)::int AS n FROM bookings WHERE renter_id=$1 GROUP BY status`, [userId]),
    query(`SELECT b.id, b.status, b.start_at, b.end_at, b.total_price, b.payment_due_at, a.title
           FROM bookings b JOIN assets a ON a.id=b.asset_id
           WHERE b.renter_id=$1 AND b.status IN ('Accepted','Paid') ORDER BY b.start_at LIMIT 5`, [userId]),
    query(`SELECT count(*)::int AS n FROM bookings b LEFT JOIN reviews r ON r.booking_id=b.id WHERE b.renter_id=$1 AND b.status='Completed' AND r.id IS NULL`, [userId]),
    query(`SELECT COALESCE(sum(pay.amount) FILTER (WHERE pay.status='paid'),0) AS n FROM payments pay JOIN bookings b ON b.id=pay.booking_id WHERE b.renter_id=$1`, [userId]),
  ]);
  return {
    bookings: hitungStatus(s.rows),
    activeBookings: aktif.rows.map((r) => ({ id: r.id, status: r.status, title: r.title, startAt: r.start_at, endAt: r.end_at, totalPrice: r.total_price, paymentDueAt: r.payment_due_at })),
    awaitingReview: belumUlas.rows[0].n,
    totalSpent: belanja.rows[0].n,
  };
}

export async function dashboardProvider(userId) {
  await batalkanKedaluwarsa();
  const [aset, s, masuk, pendapatan, ulasan] = await Promise.all([
    query(`SELECT status, count(*)::int AS n FROM assets WHERE provider_id=$1 AND deleted_at IS NULL GROUP BY status`, [userId]),
    query(`SELECT status, count(*)::int AS n FROM bookings WHERE provider_id=$1 GROUP BY status`, [userId]),
    query(`SELECT b.id, b.start_at, b.end_at, b.quantity, b.total_price, a.title, ru.full_name AS renter_name
           FROM bookings b JOIN assets a ON a.id=b.asset_id JOIN users ru ON ru.id=b.renter_id
           WHERE b.provider_id=$1 AND b.status='Pending' ORDER BY b.created_at LIMIT 5`, [userId]),
    query(`SELECT COALESCE(sum(b.total_price),0) AS bruto, COALESCE(sum(b.commission_amount),0) AS komisi, COALESCE(sum(b.provider_net),0) AS bersih
           FROM bookings b JOIN payments pay ON pay.booking_id=b.id WHERE b.provider_id=$1 AND pay.status='paid'`, [userId]),
    query(`SELECT r.rating, r.comment, r.created_at, a.title, split_part(u.full_name,' ',1) AS reviewer
           FROM reviews r JOIN assets a ON a.id=r.asset_id JOIN users u ON u.id=r.renter_id
           WHERE a.provider_id=$1 ORDER BY r.created_at DESC LIMIT 5`, [userId]),
  ]);
  return {
    assets: hitungStatus(aset.rows),
    bookings: hitungStatus(s.rows),
    incoming: masuk.rows.map((r) => ({ id: r.id, title: r.title, renterName: r.renter_name, startAt: r.start_at, endAt: r.end_at, quantity: r.quantity, totalPrice: r.total_price })),
    // Pendapatan bersih pemilik = total sewa dikurangi komisi platform (SIMULASI).
    totalEarnings: pendapatan.rows[0].bersih,
    grossRevenue: pendapatan.rows[0].bruto,
    commissionPaid: pendapatan.rows[0].komisi,
    commissionPercent: env.commissionPercent,
    latestReviews: ulasan.rows.map((r) => ({ rating: r.rating, comment: r.comment, assetTitle: r.title, reviewer: r.reviewer, createdAt: r.created_at })),
  };
}
