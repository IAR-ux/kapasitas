import sharp from "sharp";
import { invalid } from "./http.js";

export const MAKS_BYTE_MENTAH = 2.5 * 1024 * 1024;

/** Terima base64 (boleh data URL), validasi isi gambar sungguhan, kecilkan, simpan sebagai WebP. */
export async function olahFoto(input) {
  if (typeof input !== "string" || input.length < 100) invalid("data foto wajib berupa string base64.");
  const base64 = input.replace(/^data:image\/(png|jpe?g|webp);base64,/i, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) invalid("Format base64 foto tidak valid.");
  const mentah = Buffer.from(base64, "base64");
  if (mentah.length > MAKS_BYTE_MENTAH) invalid("Ukuran foto maksimal 2,5 MB.");
  try {
    const gambar = sharp(mentah, { limitInputPixels: 40_000_000 });
    const meta = await gambar.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format)) invalid("Foto harus berformat JPG, PNG, atau WebP.");
    const data = await gambar
      .rotate()
      .resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
    return { data, mime: "image/webp", size: data.length };
  } catch (e) {
    if (e.status) throw e;
    return invalid("File bukan gambar yang valid.");
  }
}
