import { reactive, computed } from "vue";

// Aturan bisnis yang tampil di UI dibaca dari server (GET /api/config), jadi selalu sama dengan yang berlaku.
export const config = reactive({ paymentWindowMinutes: 720 });
let dimuat = false;

export async function muatConfig() {
  if (dimuat) return;
  dimuat = true;
  try {
    const r = await fetch("/api/config", { headers: { Accept: "application/json" } });
    const j = await r.json();
    if (r.ok && Number.isInteger(j?.data?.paymentWindowMinutes)) config.paymentWindowMinutes = j.data.paymentWindowMinutes;
  } catch { /* pakai nilai bawaan */ }
}

/** "12 jam", "90 menit", dst. */
export const bayarLabel = computed(() => {
  const m = config.paymentWindowMinutes;
  return m % 60 === 0 ? `${m / 60} jam` : `${m} menit`;
});
