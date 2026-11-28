import app from "./src/app.js";
import { pool } from "./src/db/pool.js";

const PORT = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(PORT) || PORT < 0 || PORT > 65535) throw new Error("PORT wajib integer 0-65535.");
const HOST = process.env.HOST ?? "127.0.0.1";

const server = app.listen(PORT, HOST, () => console.log(`KAPASITAS API berjalan di ${HOST}:${server.address().port}`));
server.on("error", (e) => {
  console.error("Server gagal:", e.code);
  process.exitCode = 1;
  void pool.end();
});
function tutup() {
  const batas = setTimeout(() => process.exit(1), 10000);
  batas.unref();
  server.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });
}
process.on("SIGINT", tutup);
process.on("SIGTERM", tutup);
