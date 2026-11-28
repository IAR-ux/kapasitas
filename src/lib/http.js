export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export const gagal = (status, code, message) => {
  throw new HttpError(status, code, message);
};
export const invalid = (message) => gagal(400, "VALIDATION_ERROR", message);
export const tidakAda = (message = "Data tidak ditemukan.") => gagal(404, "NOT_FOUND", message);
export const konflik = (code, message) => gagal(409, code, message);
export const dilarang = (code, message) => gagal(403, code, message);

export function kirim(res, data, meta, status = 200) {
  return res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });
}
