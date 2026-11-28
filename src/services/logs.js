/** Catat tindakan penting Admin. Dipanggil di dalam transaksi yang sama dengan tindakannya. */
export async function catatAdmin(client, adminId, action, targetType, targetId, details = {}) {
  await client.query(
    `INSERT INTO activity_logs (admin_id, action, target_type, target_id, details) VALUES ($1,$2,$3,$4,$5)`,
    [adminId, action, targetType, targetId, JSON.stringify(details)],
  );
}
