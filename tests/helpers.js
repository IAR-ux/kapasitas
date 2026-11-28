import bcrypt from "bcryptjs";
import sharp from "sharp";

const url = new URL(process.env.DATABASE_URL ?? "postgresql://x@localhost/none");
if (!url.pathname.endsWith("_test") || !["localhost", "127.0.0.1"].includes(url.hostname)) {
  throw new Error("Tes hanya boleh berjalan pada database lokal berakhiran _test (lihat .env.test).");
}

const { default: app } = await import("../src/app.js");
const { pool } = await import("../src/db/pool.js");
export { pool };

let server;
let base;
export async function mulai() {
  await pool.query(`TRUNCATE users, assets, asset_photos, bookings, payments, reviews, activity_logs RESTART IDENTITY CASCADE`);
  await pool.query(`DELETE FROM categories WHERE id > 4`);
  await pool.query(`UPDATE categories SET is_active = TRUE`);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
}
export async function selesai() {
  await new Promise((r) => server.close(r));
  await pool.end();
}

export async function api(method, path, { token, body, raw } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (raw) return res;
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null };
}

export async function daftar(nama, email, role = "user") {
  const r = await api("POST", "/api/auth/register", { body: { fullName: nama, email, phone: "081234567890", password: "Rahasia123" } });
  if (role === "admin") await pool.query("UPDATE users SET role='admin' WHERE lower(email)=$1", [email]);
  const l = await api("POST", "/api/auth/login", { body: { email, password: "Rahasia123" } });
  return { id: r.json.data.user.id, token: l.json.data.accessToken, email };
}

export const WIB_MS = 7 * 3600_000;
export const tglWib = (hariLagi) => new Date(Date.now() + WIB_MS + hariLagi * 86400_000).toISOString().slice(0, 10);
export const jam = (hariLagi, jamLagi) => new Date(Math.ceil(Date.now() / 3600_000) * 3600_000 + hariLagi * 86400_000 + jamLagi * 3600_000).toISOString();

export async function pngBase64() {
  const buf = await sharp({ create: { width: 96, height: 96, channels: 3, background: { r: 36, g: 86, b: 199 } } })
    .composite([{ input: { create: { width: 40, height: 40, channels: 3, background: "#fff" } }, top: 10, left: 10 }])
    .png().toBuffer();
  return buf.toString("base64");
}

export const asetBaru = (categoryId, o = {}) => ({
  categoryId, title: "Oven Gas Komersial 3 Rak", description: "Oven gas kapasitas besar untuk usaha roti dan kue.",
  price: 150000, priceUnit: "day", stock: 2, location: "Padang", ...o,
});
