// Semua konfigurasi dibaca dari environment variable (lihat .env.example).
const produksi = process.env.NODE_ENV === "production";

function wajib(nama) {
  const nilai = process.env[nama];
  if (!nilai) throw new Error(`Konfigurasi ${nama} belum diisi.`);
  return nilai;
}
function angka(nama, awal, min, max) {
  const n = Number(process.env[nama] ?? awal);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${nama} wajib integer ${min}-${max}.`);
  }
  return n;
}

const jwtSecret = wajib("JWT_SECRET");
if (jwtSecret.length < 32) throw new Error("JWT_SECRET minimal 32 karakter.");

const hop = process.env.TRUST_PROXY_HOPS ?? "0";
if (!["0", "1"].includes(hop)) throw new Error("TRUST_PROXY_HOPS wajib 0 atau 1.");

export const env = Object.freeze({
  produksi,
  databaseUrl: wajib("DATABASE_URL"),
  jwtSecret,
  jwtTtl: angka("JWT_TTL_SECONDS", 8 * 3600, 300, 7 * 24 * 3600),
  bcryptCost: angka("BCRYPT_COST", 12, 4, 15),
  paymentWindowMinutes: angka("PAYMENT_WINDOW_MINUTES", 720, 1, 24 * 60),
  // Komisi platform (persen, bilangan bulat) yang dibebankan ke pemilik aset. Simulasi: tidak ada pemotongan uang sungguhan.
  commissionPercent: angka("PLATFORM_COMMISSION_PERCENT", 5, 0, 50),
  trustProxyHops: Number(hop),
  corsOrigins: (process.env.CORS_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  cronSecret: process.env.CRON_SECRET ?? "",
  serveFrontend: process.env.SERVE_FRONTEND === "true",
  rateLimitOff: !produksi && process.env.RATE_LIMIT_DISABLED === "true",
});
