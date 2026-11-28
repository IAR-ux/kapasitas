// Menjalankan backend (API) dan frontend sekaligus dalam satu terminal: npm run dev:all
import { spawn } from "node:child_process";

const win = process.platform === "win32";
const proses = [
  ["api", process.execPath, ["--env-file=.env", "--watch", "server.js"], false],
  ["web", win ? "npm.cmd" : "npm", ["--prefix", "frontend", "run", "dev"], win],
];
const anak = proses.map(([nama, cmd, args, shell]) => {
  const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], shell });
  const cetak = (aliran, tujuan) => aliran.on("data", (d) => String(d).split(/\r?\n/).filter(Boolean).forEach((l) => tujuan.write(`[${nama}] ${l}\n`)));
  cetak(p.stdout, process.stdout); cetak(p.stderr, process.stderr);
  p.on("exit", (kode) => { console.log(`[${nama}] berhenti (kode ${kode ?? "?"})`); berhenti(); });
  return p;
});
let selesai = false;
function berhenti() {
  if (selesai) return;
  selesai = true;
  for (const p of anak) { try { p.kill(); } catch { /* sudah berhenti */ } }
  setTimeout(() => process.exit(0), 300);
}
process.on("SIGINT", berhenti); process.on("SIGTERM", berhenti);
console.log("Menjalankan API (http://127.0.0.1:3000) dan web (http://127.0.0.1:5173). Tekan Ctrl+C untuk berhenti.");
