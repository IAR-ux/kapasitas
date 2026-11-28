import { bacaToken } from "../lib/token.js";
import { gagal } from "../lib/http.js";
import { query } from "../db/tx.js";
import { keUser } from "../services/auth.js";

export async function wajibLogin(req, res, next) {
  res.set("WWW-Authenticate", "Bearer");
  const header = req.get("authorization") ?? "";
  if (!header) gagal(401, "AUTH_REQUIRED", "Silakan login terlebih dahulu.");
  const cocok = header.length <= 2048 && /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(header);
  if (!cocok) gagal(401, "TOKEN_INVALID", "Token tidak valid.");
  const { userId, versi } = bacaToken(cocok[1]);
  const { rows } = await query("SELECT * FROM users WHERE id = $1", [userId]);
  const row = rows[0];
  if (!row || row.token_version !== versi) gagal(401, "SESSION_REVOKED", "Sesi tidak berlaku. Silakan login lagi.");
  if (!row.is_active) gagal(403, "ACCOUNT_DEACTIVATED", "Akun Anda dinonaktifkan. Hubungi admin KAPASITAS.");
  req.user = keUser(row);
  res.removeHeader("WWW-Authenticate");
  next();
}

export function wajibAdmin(req, res, next) {
  if (req.user?.role !== "admin") gagal(403, "ROLE_FORBIDDEN", "Hanya Admin yang diizinkan.");
  next();
}

/** Admin mengawasi platform; tidak ikut menyewa/menyewakan aset. */
export function bukanAdmin(req, res, next) {
  if (req.user?.role === "admin") gagal(403, "ROLE_FORBIDDEN", "Akun Admin tidak dapat melakukan aksi ini.");
  next();
}
