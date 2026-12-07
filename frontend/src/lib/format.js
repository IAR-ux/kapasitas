const ZONA = "Asia/Jakarta";
const rp = new Intl.NumberFormat("id-ID");
export const rupiah = (n) => `Rp${rp.format(n ?? 0)}`;
export const angka = (n) => rp.format(n ?? 0);

const fTgl = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: ZONA });
const fJam = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: ZONA });
const fTglJam = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: ZONA });
export const tanggal = (iso) => (iso ? fTgl.format(new Date(iso)) : "-");
export const tanggalJam = (iso) => (iso ? `${fTglJam.format(new Date(iso))} WIB` : "-");

/** Periode sewa ramah baca. end_at harian = tengah malam setelah hari terakhir. */
export function periode(b) {
  const mulai = new Date(b.startAt);
  const selesai = new Date(b.endAt);
  if (b.priceUnit === "day") {
    const akhir = new Date(selesai.getTime() - 1);
    return fTgl.format(mulai) === fTgl.format(akhir) ? fTgl.format(mulai) : `${fTgl.format(mulai)} - ${fTgl.format(akhir)}`;
  }
  return `${fTgl.format(mulai)}, ${fJam.format(mulai)}-${fJam.format(selesai)} WIB`;
}

export const satuan = (u) => (u === "hour" ? "jam" : "hari");
export const STATUS = {
  Pending: { label: "Menunggu Provider", tone: "amber" },
  Accepted: { label: "Menunggu Pembayaran", tone: "blue" },
  Paid: { label: "Dibayar", tone: "indigo" },
  Completed: { label: "Selesai", tone: "green" },
  Rejected: { label: "Ditolak", tone: "red" },
  Cancelled: { label: "Dibatalkan", tone: "gray" },
};
export const STATUS_ASET = { active: { label: "Aktif", tone: "green" }, inactive: { label: "Nonaktif", tone: "gray" }, moderated: { label: "Dimoderasi", tone: "red" } };
export const STATUS_BAYAR = { paid: { label: "Dibayar", tone: "indigo" }, refunded: { label: "Dana dikembalikan", tone: "amber" }, not_refunded: { label: "Tanpa pengembalian", tone: "gray" } };

/** Input datetime-local ("2026-12-01T09:00") diartikan sebagai WIB. */
export const keIsoWib = (lokal) => `${lokal}:00+07:00`;
export const hariIniWib = (tambah = 0) => new Date(Date.now() + 7 * 3600_000 + tambah * 86400_000).toISOString().slice(0, 10);

export const AKSI_LOG = {
  "user.deactivate": "Menonaktifkan pengguna", "user.activate": "Mengaktifkan pengguna",
  "category.create": "Membuat kategori", "category.update": "Mengubah kategori", "category.delete": "Menghapus kategori",
  "asset.moderate": "Memoderasi aset", "asset.restore": "Memulihkan aset",
  "booking.cancel": "Membatalkan booking", "booking.complete": "Menyelesaikan booking", "booking.cancel_request_dismissed": "Menolak permintaan pembatalan",
};

export const JENIS_PENGGUNA = { umkm: "UMKM", pelaku_usaha: "Pelaku usaha", individu: "Individu" };
