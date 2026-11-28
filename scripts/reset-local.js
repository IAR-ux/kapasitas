// HANYA untuk database lokal: hapus semua isi schema public. Menolak host selain localhost.
import { sambung } from "./lib-db.js";

const { client, lokal, nama } = sambung();
if (!lokal) { console.error("Ditolak: db:reset:local hanya boleh untuk database localhost."); process.exit(1); }
try {
  await client.connect();
  await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  console.log(`Schema public di database lokal '${nama}' dikosongkan. Jalankan npm run db:migrate.`);
} catch (e) {
  console.error("Gagal:", e.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
