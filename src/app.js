import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { env } from "./config/env.js";
import { pool } from "./db/pool.js";
import { HttpError } from "./lib/http.js";
import authRouter from "./routes/auth.js";
import publicRouter from "./routes/public.js";
import bookingsRouter from "./routes/bookings.js";
import providerRouter from "./routes/provider.js";
import renterRouter from "./routes/renter.js";
import adminRouter from "./routes/admin.js";
import internalRouter from "./routes/internal.js";
import { routeTidakDitemukan, tanganiError } from "./middleware/errors.js";

const app = express();
app.set("trust proxy", env.trustProxyHops);
app.disable("x-powered-by");
app.set("query parser", "simple");
app.use(helmet({ strictTransportSecurity: env.produksi && env.trustProxyHops === 1 ? { maxAge: 15552000 } : false }));
if (env.corsOrigins.length) app.use("/api", cors({ origin: env.corsOrigins, methods: ["GET", "POST", "PUT", "PATCH", "DELETE"] }));

if (!env.rateLimitOff) {
  app.use("/api", rateLimit({
    windowMs: 60_000, limit: 600, standardHeaders: "draft-7", legacyHeaders: false,
    // foto aset (diminta tiap kartu) tidak ikut dihitung; hanya panggilan data yang dibatasi
    skip: (req) => req.method === "GET" && /\/photos\/\d+\/?$/.test(req.path),
    handler: (req, res) => res.status(429).json({ success: false, error: { code: "RATE_LIMITED", message: "Terlalu banyak permintaan." } }),
  }));
}

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  const adaBody = Number(req.get("content-length") ?? 0) > 0 || req.get("transfer-encoding");
  if (["POST", "PUT", "PATCH"].includes(req.method) && adaBody && !req.is("application/json")) {
    return next(new HttpError(415, "JSON_REQUIRED", "Gunakan Content-Type application/json."));
  }
  next();
});

// Unggah foto (base64) butuh batas lebih besar dari endpoint lain; batas Vercel sekitar 4,5 MB.
const jsonKecil = express.json({ limit: "20kb" });
const jsonFoto = express.json({ limit: "3.6mb" });
app.use((req, res, next) => (/^\/api\/provider\/assets\/\d+\/photos\/?$/.test(req.path) && req.method === "POST" ? jsonFoto : jsonKecil)(req, res, next));

app.get("/healthz", (req, res) => res.set("Cache-Control", "no-store").json({ success: true, data: { status: "ok" } }));
app.get("/api/health", async (req, res) => {
  await pool.query("SELECT 1");
  res.json({ success: true, data: { status: "ok", database: "connected", time: new Date().toISOString() } });
});

app.use("/api/auth", authRouter);
app.use("/api/internal", internalRouter);
app.use("/api", publicRouter); // kategori, katalog aset, foto, ulasan, simulasi harga (tanpa login)
app.use("/api/bookings", bookingsRouter);
app.use("/api/provider", providerRouter);
app.use("/api/renter", renterRouter);
app.use("/api/admin", adminRouter);
app.use("/api", routeTidakDitemukan);

// Hanya untuk menjalankan satu proses (npm start). Di Vercel frontend dilayani service terpisah.
if (env.serveFrontend) {
  const dist = fileURLToPath(new URL("../frontend/dist/", import.meta.url));
  if (!existsSync(join(dist, "index.html"))) throw new Error("Build frontend belum ada. Jalankan npm run build.");
  app.use("/assets", express.static(join(dist, "assets"), { immutable: true, maxAge: "1y" }));
  app.use(express.static(dist, { setHeaders: (res, p) => p.endsWith(".html") && res.set("Cache-Control", "no-cache") }));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(join(dist, "index.html")));
}
app.use(routeTidakDitemukan);
app.use(tanganiError);

export default app;
