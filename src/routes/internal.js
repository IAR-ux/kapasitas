import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";
import { gagal, kirim } from "../lib/http.js";
import { batalkanKedaluwarsa } from "../services/bookings.js";

const r = Router();

// Opsional: dipanggil Vercel Cron / layanan cron lain. Pembatalan juga berjalan "malas" di setiap request booking.
r.post("/expire-bookings", async (req, res) => {
  const header = req.get("authorization") ?? "";
  const harapan = `Bearer ${env.cronSecret}`;
  const sama = env.cronSecret && header.length === harapan.length && timingSafeEqual(Buffer.from(header), Buffer.from(harapan));
  if (!sama) gagal(401, "AUTH_REQUIRED", "Tidak diizinkan.");
  kirim(res, { cancelled: await batalkanKedaluwarsa() });
});

export default r;
