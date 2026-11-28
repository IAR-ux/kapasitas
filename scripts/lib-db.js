// Util kecil untuk skrip CLI (migrasi, seed, reset). Membaca DATABASE_URL dari environment.
import pg from "pg";

export function sambung() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diisi (lihat .env.example).");
  const host = new URL(url).hostname;
  const lokal = ["localhost", "127.0.0.1", "::1"].includes(host);
  return { client: new pg.Client({ connectionString: url, ssl: lokal ? false : { rejectUnauthorized: true } }), lokal, host, nama: new URL(url).pathname.slice(1) };
}
