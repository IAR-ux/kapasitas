import { Router } from "express";
import { kirim } from "../lib/http.js";
import * as v from "../lib/validate.js";
import { alasan, skemaKategori } from "../lib/schemas.js";
import { wajibAdmin, wajibLogin } from "../middleware/auth.js";
import * as admin from "../services/admin.js";
import * as assets from "../services/assets.js";
import * as bookings from "../services/bookings.js";
import * as categories from "../services/categories.js";
import { ringkasanDampak } from "../services/dampak.js";

const r = Router();
r.use(wajibLogin, wajibAdmin);
const BOOKING_STATUS = ["Pending", "Accepted", "Rejected", "Paid", "Cancelled", "Completed"];

r.get("/dashboard", async (req, res) => kirim(res, await admin.dashboardAdmin()));
r.get("/impact", async (req, res) => kirim(res, await ringkasanDampak()));

// Pengguna
r.get("/users", async (req, res) => {
  const active = v.qs(req.query, "active", { maks: 5 });
  if (active) v.salahSatu(active, "active", ["true", "false"]);
  const role = v.qs(req.query, "role", { maks: 5 });
  if (role) v.salahSatu(role, "role", ["user", "admin"]);
  const p = v.halaman(req.query, { limitAwal: 15 });
  const { items, total } = await admin.daftarUser({ q: v.qs(req.query, "q"), active, role }, p);
  kirim(res, items, v.metaHalaman(total, p));
});
r.post("/users/:id/deactivate", async (req, res) => {
  await admin.nonaktifkanUser(req.user.id, v.id(req.params.id), alasan(req.body));
  res.status(204).end();
});
r.post("/users/:id/activate", async (req, res) => {
  await admin.aktifkanUser(req.user.id, v.id(req.params.id));
  res.status(204).end();
});

// Kategori
r.get("/categories", async (req, res) => kirim(res, await categories.daftarAdmin()));
r.post("/categories", async (req, res) => kirim(res, await categories.buat(req.user.id, skemaKategori(req.body)), undefined, 201));
r.put("/categories/:id", async (req, res) => kirim(res, await categories.ubah(req.user.id, v.id(req.params.id), skemaKategori(req.body))));
r.delete("/categories/:id", async (req, res) => {
  await categories.hapus(req.user.id, v.id(req.params.id));
  res.status(204).end();
});

// Aset
r.get("/assets", async (req, res) => {
  const status = v.qs(req.query, "status", { maks: 10 });
  if (status) v.salahSatu(status, "status", ["active", "inactive", "moderated"]);
  const p = v.halaman(req.query, { limitAwal: 15 });
  const { items, total } = await assets.daftarAdmin({ q: v.qs(req.query, "q"), status }, p);
  kirim(res, items, v.metaHalaman(total, p));
});
r.post("/assets/:id/moderate", async (req, res) => {
  await assets.moderasi(req.user.id, v.id(req.params.id), alasan(req.body));
  res.status(204).end();
});
r.post("/assets/:id/restore", async (req, res) => {
  await assets.pulihkan(req.user.id, v.id(req.params.id));
  res.status(204).end();
});

// Booking & transaksi
r.get("/bookings", async (req, res) => {
  const status = v.qs(req.query, "status", { maks: 12 });
  if (status) v.salahSatu(status, "status", BOOKING_STATUS);
  const p = v.halaman(req.query, { limitAwal: 15 });
  const { items, total } = await bookings.daftar("admin", req.user.id, { status, q: v.qs(req.query, "q") }, p);
  kirim(res, items, v.metaHalaman(total, p));
});
r.post("/bookings/:id/cancel", async (req, res) => {
  v.objek(req.body, ["reason", "refundStatus"]);
  const id = v.id(req.params.id);
  await bookings.adminBatalkan(req.user.id, id, {
    reason: v.teks(req.body.reason, "reason", 3, 300),
    refundStatus: v.salahSatu(req.body.refundStatus ?? "refunded", "refundStatus", ["refunded", "not_refunded"]),
  });
  kirim(res, await bookings.detail(req.user, id));
});
r.post("/bookings/:id/complete", async (req, res) => {
  const id = v.id(req.params.id);
  await bookings.adminSelesaikan(req.user.id, id, alasan(req.body, "note"));
  kirim(res, await bookings.detail(req.user, id));
});
r.post("/bookings/:id/dismiss-cancel-request", async (req, res) => {
  const id = v.id(req.params.id);
  await bookings.adminTolakPermintaanBatal(req.user.id, id, alasan(req.body, "note"));
  kirim(res, await bookings.detail(req.user, id));
});
r.get("/transactions", async (req, res) => {
  const status = v.qs(req.query, "status", { maks: 12 });
  if (status) v.salahSatu(status, "status", ["paid", "refunded", "not_refunded"]);
  const p = v.halaman(req.query, { limitAwal: 15 });
  const { items, total } = await admin.daftarTransaksi({ side: "admin", status }, p);
  kirim(res, items, v.metaHalaman(total, p));
});
r.get("/logs", async (req, res) => {
  const p = v.halaman(req.query, { limitAwal: 20 });
  const { items, total } = await admin.daftarLog(p);
  kirim(res, items, v.metaHalaman(total, p));
});

export default r;
