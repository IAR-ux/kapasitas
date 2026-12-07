import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { env } from "../config/env.js";
import { query } from "../db/tx.js";
import { buatToken } from "../lib/token.js";
import { gagal, konflik } from "../lib/http.js";

const hashDummy = await bcrypt.hash(randomBytes(16).toString("hex"), env.bcryptCost);

export const keUser = (r) => ({
  id: r.id,
  fullName: r.full_name,
  email: r.email,
  phone: r.phone,
  address: r.address,
  role: r.role,
  userType: r.user_type,
  isActive: r.is_active,
  createdAt: r.created_at,
});

const sesi = (row) => ({ accessToken: buatToken(row), tokenType: "Bearer", expiresIn: env.jwtTtl, user: keUser(row) });

export async function register({ fullName, email, phone, password, userType }) {
  const hash = await bcrypt.hash(password, env.bcryptCost);
  try {
    const { rows } = await query(
      `INSERT INTO users (full_name, email, phone, password_hash, user_type) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [fullName, email, phone, hash, userType],
    );
    return sesi(rows[0]);
  } catch (e) {
    if (e.code === "23505") konflik("EMAIL_TAKEN", "Email sudah terdaftar.");
    throw e;
  }
}

export async function login({ email, password }) {
  const { rows } = await query("SELECT * FROM users WHERE lower(email) = $1", [email]);
  const row = rows[0];
  const cocok = await bcrypt.compare(password, row?.password_hash ?? hashDummy);
  if (!row || !cocok) gagal(401, "LOGIN_FAILED", "Email atau kata sandi tidak valid.");
  if (!row.is_active) {
    gagal(403, "ACCOUNT_DEACTIVATED", `Akun Anda dinonaktifkan. Alasan: ${row.deactivation_reason}`);
  }
  return sesi(row);
}

export async function updateProfile(userId, { fullName, phone, address }) {
  const { rows } = await query(
    `UPDATE users SET full_name=$2, phone=$3, address=$4, updated_at=now() WHERE id=$1 RETURNING *`,
    [userId, fullName, phone, address],
  );
  return keUser(rows[0]);
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const { rows } = await query("SELECT * FROM users WHERE id = $1", [userId]);
  if (!(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
    gagal(400, "PASSWORD_MISMATCH", "Kata sandi saat ini salah.");
  }
  const hash = await bcrypt.hash(newPassword, env.bcryptCost);
  const baru = await query(
    `UPDATE users SET password_hash=$2, token_version=token_version+1, updated_at=now() WHERE id=$1 RETURNING *`,
    [userId, hash],
  );
  return sesi(baru.rows[0]); // token lama otomatis tidak berlaku
}

export async function logoutSemuaSesi(userId) {
  await query("UPDATE users SET token_version = token_version + 1 WHERE id = $1", [userId]);
}
