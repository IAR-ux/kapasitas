// Membuat (atau memperbarui password) akun Admin. Admin TIDAK dibuat lewat registrasi publik.
// Wajib: ADMIN_EMAIL dan ADMIN_PASSWORD di environment.
import bcrypt from "bcryptjs";
import { sambung } from "./lib-db.js";

const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? "";
const nama = process.env.ADMIN_NAME ?? "Admin KAPASITAS";
if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { console.error("ADMIN_EMAIL belum diisi/valid."); process.exit(1); }
if (password.length < 10 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) { console.error("ADMIN_PASSWORD minimal 10 karakter, kombinasi huruf dan angka."); process.exit(1); }

const { client } = sambung();
try {
  await client.connect();
  const hash = await bcrypt.hash(password, Number(process.env.BCRYPT_COST ?? 12));
  const r = await client.query(
    `INSERT INTO users (full_name, email, phone, password_hash, role) VALUES ($1,$2,'081200000000',$3,'admin')
     ON CONFLICT (lower(email)) DO UPDATE SET password_hash = EXCLUDED.password_hash, role='admin', is_active=TRUE,
       deactivation_reason=NULL, deactivated_at=NULL, token_version = users.token_version + 1, updated_at=now()
     RETURNING (xmax = 0) AS dibuat`,
    [nama, email, hash],
  );
  console.log(r.rows[0].dibuat ? `Admin dibuat: ${email}` : `Admin diperbarui: ${email}`);
} catch (e) {
  console.error("Gagal:", e.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
