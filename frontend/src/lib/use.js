import { ref, onMounted, watch, isRef } from "vue";
import { pesanError } from "./api.js";

/** Muat data dari fungsi async; otomatis memuat ulang bila `sumber` (ref/getter) berubah. */
export function useLoad(ambil, sumber) {
  const data = ref(null);
  const meta = ref(null);
  const loading = ref(true);
  const error = ref("");
  let urutan = 0;
  async function muat() {
    const saya = ++urutan;
    loading.value = true;
    error.value = "";
    try {
      const r = await ambil();
      if (saya !== urutan) return;
      data.value = r.data;
      meta.value = r.meta ?? null;
    } catch (e) {
      if (saya === urutan) error.value = pesanError(e);
    } finally {
      if (saya === urutan) loading.value = false;
    }
  }
  onMounted(muat);
  if (sumber) watch(isRef(sumber) || typeof sumber === "function" ? sumber : () => sumber, muat);
  return { data, meta, loading, error, muat };
}
