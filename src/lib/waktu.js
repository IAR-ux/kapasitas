import { invalid } from "./http.js";

// Platform ini untuk Indonesia: tanggal sewa harian dihitung dalam WIB (UTC+7).
export const WIB = "+07:00";
export const JAM_MS = 3600_000;
export const HARI_MS = 24 * JAM_MS;
export const MAKS_HARI = 90;
export const MAKS_JAM = 72;

export function tanggalWib(teks, nama) {
  if (typeof teks !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(teks)) invalid(`${nama} wajib format YYYY-MM-DD.`);
  const d = new Date(`${teks}T00:00:00${WIB}`);
  if (!Number.isFinite(d.getTime()) || new Date(d.getTime() + 7 * JAM_MS).toISOString().slice(0, 10) !== teks) {
    invalid(`${nama} bukan tanggal kalender yang valid.`);
  }
  return d;
}

export function awalHariIniWib(sekarang = new Date()) {
  const wib = new Date(sekarang.getTime() + 7 * JAM_MS).toISOString().slice(0, 10);
  return new Date(`${wib}T00:00:00${WIB}`);
}

function waktuIso(teks, nama) {
  if (typeof teks !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(teks)) {
    invalid(`${nama} wajib format ISO 8601 dengan zona waktu.`);
  }
  const d = new Date(teks);
  if (!Number.isFinite(d.getTime())) invalid(`${nama} tidak valid.`);
  return d;
}

/**
 * Ubah input periode menjadi { start, end, duration } sesuai jenis harga aset.
 * - day : startDate & endDate (YYYY-MM-DD, endDate ikut dihitung) -> durasi dalam hari.
 * - hour: startAt & endAt (ISO, harus tepat di jam bulat) -> durasi dalam jam.
 */
export function periode(body, priceUnit, sekarang = new Date()) {
  if (priceUnit === "day") {
    const awal = tanggalWib(body.startDate, "startDate");
    const akhirIkut = tanggalWib(body.endDate, "endDate");
    if (akhirIkut < awal) invalid("endDate tidak boleh sebelum startDate.");
    if (awal < awalHariIniWib(sekarang)) invalid("Tanggal mulai tidak boleh di masa lalu.");
    const end = new Date(akhirIkut.getTime() + HARI_MS);
    const duration = Math.round((end - awal) / HARI_MS);
    if (duration > MAKS_HARI) invalid(`Durasi sewa harian maksimal ${MAKS_HARI} hari.`);
    return { start: awal, end, duration };
  }
  const start = waktuIso(body.startAt, "startAt");
  const end = waktuIso(body.endAt, "endAt");
  if (start.getTime() % JAM_MS !== 0 || end.getTime() % JAM_MS !== 0) invalid("Waktu sewa per jam harus tepat di jam bulat.");
  if (end <= start) invalid("endAt harus setelah startAt.");
  if (start <= sekarang) invalid("Waktu mulai harus di masa depan.");
  const duration = (end - start) / JAM_MS;
  if (duration > MAKS_JAM) invalid(`Durasi sewa per jam maksimal ${MAKS_JAM} jam.`);
  return { start, end, duration };
}

/** Total harga = Harga Satuan x Durasi x Jumlah Unit (dihitung HANYA di backend). */
export const hitungTotal = (hargaSatuan, durasi, jumlahUnit) => hargaSatuan * durasi * jumlahUnit;

/**
 * Komisi platform = total x persen / 100, dibulatkan ke Rupiah terdekat (dihitung HANYA di backend).
 * Memakai BigInt agar tetap eksak untuk nilai besar. Selalu berlaku: total = komisi + bersih pemilik.
 */
export function hitungKomisi(total, persen) {
  const komisi = Number((BigInt(total) * BigInt(persen) + 50n) / 100n);
  return { commissionRate: persen, commissionAmount: komisi, providerNet: total - komisi };
}
