import { Router } from "express";
import { kirim } from "../lib/http.js";
import * as v from "../lib/validate.js";
import { bukanAdmin, wajibLogin } from "../middleware/auth.js";
import * as admin from "../services/admin.js";

const r = Router();
r.use(wajibLogin, bukanAdmin);

r.get("/dashboard", async (req, res) => kirim(res, await admin.dashboardRenter(req.user.id)));

r.get("/transactions", async (req, res) => {
  const p = v.halaman(req.query, { limitAwal: 10 });
  const { items, total } = await admin.daftarTransaksi({ side: "renter", userId: req.user.id }, p);
  kirim(res, items, v.metaHalaman(total, p));
});

export default r;
