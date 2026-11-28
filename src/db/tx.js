import { pool } from "./pool.js";

/** Jalankan `kerja(client)` di dalam satu transaksi; rollback otomatis bila gagal. */
export async function tx(kerja) {
  const client = await pool.connect();
  let rusak;
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '5s'");
    const hasil = await kerja(client);
    await client.query("COMMIT");
    return hasil;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (gagal) {
      rusak = gagal;
    }
    throw error;
  } finally {
    client.release(rusak);
  }
}

export const query = (text, params) => pool.query(text, params);
