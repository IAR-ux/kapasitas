import { Router } from "express";
import { kirim } from "../lib/http.js";
import * as v from "../lib/validate.js";
import { skemaAset } from "../lib/schemas.js";
import { bukanAdmin, wajibLogin } from "../middleware/auth.js";
import * as assets from "../services/assets.js";
import * as bookings from "../services/bookings.js";
import * as admin from "../services/admin.js";
import { ringkasanDampak } from "../services/dampak.js";

const r = Router();
r.use(wajibLogin, bukanAdmin);

r.get("/dashboard", async (req, res) => kirim(res, await admin.dashboardProvider(req.user.id)));
r.get("/impact", async (req, res) => kirim(res, await ringkasanDampak(req.user.id)));

r.get("/assets", async (req, res) => {
  const status = v.qs(req.query, "status", { maks: 10 });
  if (status) v.salahSatu(status, "status", ["active", "inactive", "moderated"]);
  kirim(res, await assets.asetSaya(req.user.id, { status }));
});
r.post("/assets", async (req, res) => {
  const id = await assets.buatAset(req.user.id, skemaAset(req.body));
  kirim(res, await assets.detailMilik(req.user.id, id), undefined, 201);
});
r.get("/assets/:id", async (req, res) => kirim(res, await assets.detailMilik(req.user.id, v.id(req.params.id))));
r.put("/assets/:id", async (req, res) => {
  const id = v.id(req.params.id);
  await assets.ubahAset(req.user.id, id, skemaAset(req.body));
  kirim(res, await assets.detailMilik(req.user.id, id));
});
r.patch("/assets/:id/status", async (req, res) => {
  const id = v.id(req.params.id);
  v.objek(req.body, ["status"]);
  await assets.setStatusMilik(req.user.id, id, v.salahSatu(req.body.status, "status", ["active", "inactive"]));
  kirim(res, await assets.detailMilik(req.user.id, id));
});
r.delete("/assets/:id", async (req, res) => {
  await assets.hapusAset(req.user.id, v.id(req.params.id));
  res.status(204).end();
});

r.post("/assets/:id/photos", async (req, res) => {
  v.objek(req.body, ["data"]);
  kirim(res, await assets.tambahFoto(req.user.id, v.id(req.params.id), req.body.data), undefined, 201);
});
r.delete("/assets/:id/photos/:photoId", async (req, res) => {
  await assets.hapusFoto(req.user.id, v.id(req.params.id), v.id(req.params.photoId, "photoId"));
  res.status(204).end();
});

r.get("/bookings", async (req, res) => {
  const status = v.qs(req.query, "status", { maks: 12 });
  if (status) v.salahSatu(status, "status", ["Pending", "Accepted", "Rejected", "Paid", "Cancelled", "Completed"]);
  const p = v.halaman(req.query, { limitAwal: 10 });
  const { items, total } = await bookings.daftar("provider", req.user.id, { status }, p);
  kirim(res, items, v.metaHalaman(total, p));
});

r.get("/transactions", async (req, res) => {
  const p = v.halaman(req.query, { limitAwal: 10 });
  const { items, total } = await admin.daftarTransaksi({ side: "provider", userId: req.user.id }, p);
  kirim(res, items, v.metaHalaman(total, p));
});

export default r;
