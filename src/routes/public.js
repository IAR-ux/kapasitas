import { Router } from "express";
import { invalid, kirim } from "../lib/http.js";
import { env } from "../config/env.js";
import * as v from "../lib/validate.js";
import { skemaBooking } from "../lib/schemas.js";
import * as categories from "../services/categories.js";
import * as assets from "../services/assets.js";
import * as bookings from "../services/bookings.js";

const r = Router();

// Aturan yang dipakai UI (mis. batas bayar) dibaca dari server, bukan ditulis ulang di frontend.
r.get("/config", (req, res) => kirim(res, { paymentWindowMinutes: env.paymentWindowMinutes }));

r.get("/categories", async (req, res) => kirim(res, await categories.daftarPublik()));

r.get("/assets", async (req, res) => {
  const q = req.query;
  const minPrice = v.qsAngka(q, "minPrice", 0, 100_000_000_000);
  const maxPrice = v.qsAngka(q, "maxPrice", 0, 100_000_000_000);
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) invalid("minPrice tidak boleh lebih besar dari maxPrice.");
  const unit = v.qs(q, "priceUnit", { maks: 5 });
  const filter = {
    q: v.qs(q, "q"),
    category: v.qs(q, "category", { maks: 80 }),
    location: v.qs(q, "location"),
    minPrice, maxPrice,
    priceUnit: unit && v.salahSatu(unit, "priceUnit", ["day", "hour"]),
    sort: v.salahSatu(v.qs(q, "sort", { maks: 12 }) || "newest", "sort", ["newest", "price_asc", "price_desc", "rating"]),
  };
  const p = v.halaman(q);
  const { items, total } = await assets.cariPublik(filter, p);
  kirim(res, items, v.metaHalaman(total, p));
});

r.get("/assets/:id", async (req, res) => kirim(res, await assets.detailPublik(v.id(req.params.id))));

r.get("/assets/:id/reviews", async (req, res) => {
  const p = v.halaman(req.query, { limitAwal: 10 });
  const { items, total } = await assets.ulasanAset(v.id(req.params.id), p);
  kirim(res, items, v.metaHalaman(total, p));
});

r.get("/assets/:id/photos/:photoId", async (req, res) => {
  const foto = await assets.ambilFoto(v.id(req.params.id), v.id(req.params.photoId, "photoId"));
  res.set({ "Content-Type": foto.mime_type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" });
  res.send(foto.data);
});

// Simulasi harga & ketersediaan (tanpa login, tidak membuat data).
r.post("/bookings/quote", async (req, res) => kirim(res, await bookings.hitungQuote(skemaBooking(req.body))));

export default r;
