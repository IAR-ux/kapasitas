import { Router } from "express";
import { kirim } from "../lib/http.js";
import * as v from "../lib/validate.js";
import { alasan, skemaBooking } from "../lib/schemas.js";
import { bukanAdmin, wajibLogin } from "../middleware/auth.js";
import * as b from "../services/bookings.js";

const r = Router();
const STATUS = ["Pending", "Accepted", "Rejected", "Paid", "Cancelled", "Completed"];
r.use(wajibLogin);

// Detail dapat dibuka Renter, Provider pemilik aset, atau Admin.
r.get("/:id", async (req, res) => kirim(res, await b.detail(req.user, v.id(req.params.id))));

// Renter
r.use(bukanAdmin);

r.get("/", async (req, res) => {
  const status = v.qs(req.query, "status", { maks: 12 });
  if (status) v.salahSatu(status, "status", STATUS);
  const p = v.halaman(req.query, { limitAwal: 10 });
  const { items, total } = await b.daftar("renter", req.user.id, { status }, p);
  kirim(res, items, v.metaHalaman(total, p));
});

r.post("/", async (req, res) => {
  const id = await b.buatBooking(req.user.id, skemaBooking(req.body));
  kirim(res, await b.detail(req.user, id), undefined, 201);
});

const aksiRenter = (fn, ambilBody) => async (req, res) => {
  const id = v.id(req.params.id);
  await fn(req.user.id, id, ...(ambilBody ? [ambilBody(req.body)] : []));
  kirim(res, await b.detail(req.user, id));
};

r.post("/:id/cancel", aksiRenter(b.batalkanRenter, (body) => alasan(body)));
r.post("/:id/request-cancel", aksiRenter(b.ajukanPembatalan, (body) => alasan(body)));
r.post("/:id/pay", aksiRenter(b.bayar));
r.post("/:id/confirm-completion", aksiRenter(b.konfirmasiSelesai));
r.post("/:id/review", aksiRenter(b.beriUlasan, (body) => {
  v.objek(body, ["rating", "comment"]);
  return { rating: v.bulat(body.rating, "rating", 1, 5), comment: v.teks(body.comment, "comment", 0, 1000, { opsional: true }) };
}));

// Provider (pemilik aset) menindaklanjuti booking masuk
const aksiProvider = (fn, ambilBody) => async (req, res) => {
  const id = v.id(req.params.id);
  await fn(req.user.id, id, ...(ambilBody ? [ambilBody(req.body)] : []));
  kirim(res, await b.detail(req.user, id));
};
r.post("/:id/accept", aksiProvider(b.terima));
r.post("/:id/reject", aksiProvider(b.tolak, (body) => alasan(body)));
r.post("/:id/confirm-return", aksiProvider(b.konfirmasiPengembalian));

export default r;
