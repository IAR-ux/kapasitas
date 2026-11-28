import { invalid } from "./http.js";

export function objek(body, kolomBoleh) {
  if (!body || typeof body !== "object" || Array.isArray(body)) invalid("Body wajib berupa object JSON.");
  const asing = Object.keys(body).filter((k) => !kolomBoleh.includes(k));
  if (asing.length) invalid(`Kolom tidak didukung: ${asing.join(", ")}.`);
  return body;
}

export function teks(nilai, nama, min, max, { opsional = false } = {}) {
  if (opsional && (nilai === undefined || nilai === null || nilai === "")) return null;
  if (typeof nilai !== "string") invalid(`${nama} wajib berupa teks.`);
  const t = nilai.trim();
  if (t.length < min || t.length > max) invalid(`${nama} harus ${min}-${max} karakter.`);
  return t;
}

export function bulat(nilai, nama, min, max) {
  if (!Number.isSafeInteger(nilai) || nilai < min || nilai > max) {
    invalid(`${nama} wajib berupa bilangan bulat ${min}-${max}.`);
  }
  return nilai;
}

export function id(nilai, nama = "id") {
  const teksId = typeof nilai === "number" ? String(nilai) : nilai;
  if (typeof teksId !== "string" || !/^[1-9][0-9]{0,14}$/.test(teksId)) invalid(`${nama} tidak valid.`);
  return Number(teksId);
}

export function salahSatu(nilai, nama, daftar) {
  if (!daftar.includes(nilai)) invalid(`${nama} harus salah satu dari: ${daftar.join(", ")}.`);
  return nilai;
}

export function email(nilai) {
  const e = teks(nilai, "email", 5, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) invalid("Format email tidak valid.");
  return e;
}

export function telepon(nilai) {
  const t = teks(nilai, "phone", 8, 20).replace(/[\s-]/g, "");
  if (!/^\+?[0-9]{8,15}$/.test(t)) invalid("Nomor telepon harus 8-15 digit (boleh diawali +).");
  return t;
}

export function kataSandi(nilai) {
  if (typeof nilai !== "string" || nilai.length < 8 || nilai.length > 72) {
    invalid("Kata sandi harus 8-72 karakter.");
  }
  if (!/[A-Za-z]/.test(nilai) || !/[0-9]/.test(nilai)) invalid("Kata sandi harus mengandung huruf dan angka.");
  return nilai;
}

/** Query string: hanya nilai string tunggal (hindari array dari parameter berulang). */
export function qs(query, nama, { maks = 100 } = {}) {
  const v = query[nama];
  if (v === undefined || v === "") return "";
  if (typeof v !== "string") invalid(`${nama} tidak boleh dikirim berulang.`);
  if (v.length > maks) invalid(`${nama} terlalu panjang.`);
  return v.trim();
}

export function qsAngka(query, nama, min, max) {
  const v = qs(query, nama, { maks: 15 });
  if (v === "") return null;
  if (!/^[0-9]+$/.test(v)) invalid(`${nama} harus angka bulat.`);
  return bulat(Number(v), nama, min, max);
}

export function halaman(query, { limitMaks = 50, limitAwal = 12 } = {}) {
  const page = qsAngka(query, "page", 1, 100000) ?? 1;
  const limit = qsAngka(query, "limit", 1, limitMaks) ?? limitAwal;
  return { page, limit, offset: (page - 1) * limit };
}

export const metaHalaman = (jumlah, p) => ({
  total: jumlah,
  page: p.page,
  limit: p.limit,
  totalPages: Math.max(1, Math.ceil(jumlah / p.limit)),
});

/** Escape karakter khusus LIKE agar input pencarian diperlakukan literal. */
export const likeAman = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
