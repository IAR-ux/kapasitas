import { session, hapusSesi } from "./session.js";

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function qs(query) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v !== "" && v !== null && v !== undefined) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : "";
}

const SESI_BERAKHIR = ["TOKEN_EXPIRED", "TOKEN_INVALID", "SESSION_REVOKED", "ACCOUNT_DEACTIVATED"];

/** Semua panggilan ke backend lewat sini. Mengembalikan { data, meta }. */
export async function api(path, { method = "GET", body, query, auth = true } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth && session.token) headers.Authorization = `Bearer ${session.token}`;
  let res;
  try {
    res = await fetch(path + qs(query), { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
  }
  if (res.status === 204) return { data: null };
  let json = null;
  try { json = await res.json(); } catch { /* bukan JSON */ }
  if (!json && res.status >= 500) {
    // Respons non-JSON dari server (mis. proxy dev tanpa backend di belakangnya).
    throw new ApiError(res.status, "API_UNREACHABLE", "Server API tidak dapat dihubungi. Pastikan backend berjalan (npm run dev:all), lalu muat ulang.");
  }
  if (!res.ok || !json?.success) {
    const e = new ApiError(res.status, json?.error?.code ?? "HTTP_ERROR", json?.error?.message ?? "Permintaan tidak dapat diproses.");
    if (auth && session.token && SESI_BERAKHIR.includes(e.code)) {
      hapusSesi(e.message);
      window.dispatchEvent(new Event("kapasitas:logout"));
    }
    throw e;
  }
  return { data: json.data, meta: json.meta };
}

export const pesanError = (e) => (e instanceof ApiError ? e.message : "Terjadi kesalahan. Silakan coba lagi.");
