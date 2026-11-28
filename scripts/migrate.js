// Menjalankan file database/migrations/*.sql yang belum pernah dijalankan, berurutan.
// Aman dijalankan berulang: riwayat dicatat di tabel schema_migrations.
import { readdir, readFile } from "node:fs/promises";
import { sambung } from "./lib-db.js";

const { client, host, nama } = sambung();
try {
  await client.connect();
  await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())");
  const dir = new URL("../database/migrations/", import.meta.url);
  const berkas = (await readdir(dir)).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
  let dijalankan = 0;
  for (const f of berkas) {
    await client.query("BEGIN");
    try {
      await client.query("SELECT pg_advisory_xact_lock(74091211)");
      const sudah = await client.query("SELECT 1 FROM schema_migrations WHERE name=$1", [f]);
      if (sudah.rowCount) { await client.query("ROLLBACK"); continue; }
      await client.query(await readFile(new URL(f, dir), "utf8"));
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [f]);
      await client.query("COMMIT");
      console.log(`+ ${f}`);
      dijalankan++;
    } catch (e) {
      await client.query("ROLLBACK");
      throw new Error(`Migrasi ${f} gagal: ${e.message}`);
    }
  }
  console.log(dijalankan ? `Selesai: ${dijalankan} migrasi dijalankan di ${nama}@${host}.` : `Database ${nama}@${host} sudah up to date.`);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
