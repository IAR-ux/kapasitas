import { Router } from "express";
import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { invalid, kirim } from "../lib/http.js";
import * as v from "../lib/validate.js";
import * as auth from "../services/auth.js";
import { wajibLogin } from "../middleware/auth.js";

const r = Router();
const batas = env.rateLimitOff
  ? (req, res, next) => next()
  : rateLimit({
      windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true, standardHeaders: "draft-7", legacyHeaders: false, // hanya percobaan GAGAL yang dihitung (aman untuk jaringan bersama)
      handler: (req, res) => res.status(429).json({ success: false, error: { code: "RATE_LIMITED", message: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." } }),
    });

r.post("/register", batas, async (req, res) => {
  v.objek(req.body, ["fullName", "email", "phone", "password", "userType"]);
  const hasil = await auth.register({
    fullName: v.teks(req.body.fullName, "fullName", 2, 100),
    email: v.email(req.body.email),
    phone: v.telepon(req.body.phone),
    password: v.kataSandi(req.body.password),
    userType: v.salahSatu(req.body.userType ?? "individu", "userType", ["umkm", "pelaku_usaha", "individu"]),
  });
  kirim(res, hasil, undefined, 201);
});

r.post("/login", batas, async (req, res) => {
  v.objek(req.body, ["email", "password"]);
  if (typeof req.body.password !== "string" || req.body.password.length > 72) invalid("password tidak valid.");
  kirim(res, await auth.login({ email: v.email(req.body.email), password: req.body.password }));
});

r.get("/me", wajibLogin, (req, res) => kirim(res, req.user));

r.put("/me", wajibLogin, async (req, res) => {
  v.objek(req.body, ["fullName", "phone", "address"]);
  kirim(res, await auth.updateProfile(req.user.id, {
    fullName: v.teks(req.body.fullName, "fullName", 2, 100),
    phone: v.telepon(req.body.phone),
    address: v.teks(req.body.address, "address", 0, 300, { opsional: true }),
  }));
});

r.put("/password", wajibLogin, batas, async (req, res) => {
  v.objek(req.body, ["currentPassword", "newPassword"]);
  if (typeof req.body.currentPassword !== "string" || req.body.currentPassword.length > 72) invalid("currentPassword tidak valid.");
  kirim(res, await auth.changePassword(req.user.id, {
    currentPassword: req.body.currentPassword,
    newPassword: v.kataSandi(req.body.newPassword),
  }));
});

r.post("/logout-all", wajibLogin, async (req, res) => {
  await auth.logoutSemuaSesi(req.user.id);
  res.status(204).end();
});

export default r;
