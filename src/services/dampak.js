import { query } from "../db/tx.js";

/**
 * Indikator dampak sosial KAPASITAS. SEMUA angka berasal dari data simulasi di database
 * (pembayaran simulasi, belum ada transaksi uang sungguhan), sehingga selalu diberi label "simulasi".
 *
 * Definisi (dipakai juga di laporan):
 *  (a) pendapatanTambahan  : jumlah pendapatan bersih pemilik (total sewa - komisi) dari booking yang pembayarannya 'paid'.
 *  (b) pemanfaatanAset     : unit-hari terpesan (booking Paid/Completed) / (stok x hari) pada jendela 60 hari
 *                            (30 hari lalu s.d. 30 hari ke depan), untuk aset yang tidak dihapus & tidak dimoderasi.
 *  (c) penghematanPenyewa  : (estimasi harga beli x unit) - total sewa, hanya booking Completed yang estimasi harga belinya
 *                            diisi pemilik; nilai negatif dihitung 0.
 *  (d) umkmTerlibat        : pengguna berjenis UMKM yang punya aset aktif atau pernah bertransaksi (Paid/Completed).
 * Jika providerId diberikan, hasil dibatasi pada aset/booking milik pemilik tersebut ((d) tidak disertakan).
 */
export async function ringkasanDampak(providerId = null) {
  const bp = providerId ? "AND b.provider_id = $1" : "";
  const ap = providerId ? "AND a.provider_id = $1" : "";
  const v = providerId ? [providerId] : [];

  const [pend, pakai, hemat, umkm] = await Promise.all([
    query(
      `SELECT COALESCE(sum(b.provider_net),0) AS n, count(*)::int AS booking
       FROM bookings b JOIN payments pay ON pay.booking_id=b.id WHERE pay.status='paid' ${bp}`, v,
    ),
    query(
      `WITH jendela AS (SELECT now() - interval '30 days' AS awal, now() + interval '30 days' AS akhir),
       terpakai AS (
         SELECT COALESCE(sum(b.quantity * GREATEST(0, EXTRACT(EPOCH FROM (LEAST(b.end_at, j.akhir) - GREATEST(b.start_at, j.awal)))) / 86400.0), 0) AS unit_hari
         FROM bookings b JOIN assets a ON a.id=b.asset_id, jendela j
         WHERE b.status IN ('Paid','Completed') AND a.deleted_at IS NULL ${bp.replace("b.provider_id", "a.provider_id")}
       ),
       kapasitas AS (
         SELECT COALESCE(sum(a.stock), 0) * 60.0 AS unit_hari
         FROM assets a WHERE a.deleted_at IS NULL AND a.status <> 'moderated' ${ap}
       )
       SELECT terpakai.unit_hari AS terpakai, kapasitas.unit_hari AS kapasitas FROM terpakai, kapasitas`, v,
    ),
    query(
      `SELECT COALESCE(sum(GREATEST(0, a.estimated_purchase_price * b.quantity - b.total_price)),0) AS n, count(*)::int AS booking
       FROM bookings b JOIN assets a ON a.id=b.asset_id
       WHERE b.status='Completed' AND a.estimated_purchase_price IS NOT NULL ${bp.replace("b.provider_id", "a.provider_id")}`, v,
    ),
    providerId ? Promise.resolve(null) : query(
      `SELECT count(*)::int AS terdaftar,
              count(*) FILTER (WHERE EXISTS (SELECT 1 FROM assets a WHERE a.provider_id=u.id AND a.deleted_at IS NULL AND a.status='active')
                                  OR EXISTS (SELECT 1 FROM bookings b WHERE (b.renter_id=u.id OR b.provider_id=u.id) AND b.status IN ('Paid','Completed')))::int AS terlibat
       FROM users u WHERE u.user_type='umkm' AND u.role='user' AND u.is_active`,
    ),
  ]);

  const kap = pakai.rows[0].kapasitas;
  const persen = kap > 0 ? Math.min(100, Math.round((pakai.rows[0].terpakai / kap) * 1000) / 10) : 0;
  return {
    simulated: true,
    additionalIncome: { amount: pend.rows[0].n, bookings: pend.rows[0].booking },
    assetUtilization: { percent: persen, windowDays: 60, usedUnitDays: Math.round(pakai.rows[0].terpakai * 10) / 10, capacityUnitDays: kap },
    renterSavings: { amount: hemat.rows[0].n, bookings: hemat.rows[0].booking },
    ...(umkm ? { umkmInvolved: { involved: umkm.rows[0].terlibat, registered: umkm.rows[0].terdaftar } } : {}),
  };
}
