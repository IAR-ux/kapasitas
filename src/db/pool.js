import pg from "pg";
import { env } from "../config/env.js";

// BIGINT (OID 20) dan NUMERIC (1700) dikembalikan sebagai Number (aman: harga maks Rp100 miliar).
pg.types.setTypeParser(20, (v) => Number(v));
pg.types.setTypeParser(1700, (v) => Number(v));

const url = new URL(env.databaseUrl);
const lokal = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
if (env.produksi && !lokal && url.searchParams.get("sslmode") === "disable") {
  throw new Error("Database jarak jauh pada production wajib memakai SSL.");
}

export const pool = new pg.Pool({
  connectionString: env.databaseUrl,
  ssl: lokal ? false : { rejectUnauthorized: true },
  // Serverless: jaga koneksi per instance tetap kecil (gunakan host Neon "-pooler").
  max: env.produksi ? 3 : 8,
  connectionTimeoutMillis: 15000,
  idleTimeoutMillis: 10000,
  statement_timeout: 15000,
});
pool.on("error", (e) => console.error("Koneksi idle bermasalah:", e.code ?? "DB_ERROR"));
