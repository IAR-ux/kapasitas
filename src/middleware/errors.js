import { HttpError } from "../lib/http.js";

export function routeTidakDitemukan(req, res, next) {
  next(new HttpError(404, "ROUTE_NOT_FOUND", "Endpoint tidak ditemukan."));
}

export function tanganiError(error, req, res, next) {
  if (res.headersSent) return next(error);
  let status = 500;
  let code = "INTERNAL_SERVER_ERROR";
  let message = "Terjadi kesalahan pada server.";
  if (error instanceof HttpError) ({ status, code, message } = error);
  else if (error.type === "entity.parse.failed") [status, code, message] = [400, "INVALID_JSON", "JSON tidak valid."];
  else if (error.type === "entity.too.large") [status, code, message] = [413, "PAYLOAD_TOO_LARGE", "Ukuran data melebihi batas."];
  else if (error.code === "23505") [status, code, message] = [409, "DATA_CONFLICT", "Data unik sudah digunakan."];
  else if (error.code === "23503") [status, code, message] = [409, "REFERENCE_CONFLICT", "Relasi tidak valid atau data masih dipakai."];
  else if (["23514", "23502", "22001", "22003", "22007", "22008"].includes(error.code)) [status, code, message] = [400, "DATA_CONSTRAINT", "Data melanggar aturan database."];
  else if (["55P03", "40P01", "40001", "57014"].includes(error.code)) [status, code, message] = [409, "TRANSACTION_BUSY", "Transaksi sedang sibuk. Coba lagi sesaat lagi."];
  else if (["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "57P01", "53300"].includes(error.code)) [status, code, message] = [503, "DATABASE_UNAVAILABLE", "Database belum tersedia."];
  if (status >= 500) console.error("Server error:", error.code ?? error.name, error.message);
  res.status(status).json({ success: false, error: { code, message } });
}
