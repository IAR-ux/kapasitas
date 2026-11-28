import { ref } from "vue";
import { api } from "./api.js";

// Daftar kategori bersama (navbar, footer, beranda). Cadangan statis dipakai bila API belum dapat dihubungi.
export const KATEGORI_CADANGAN = [
  { slug: "mesin-peralatan-produksi", name: "Mesin & Peralatan Produksi", short: "Mesin & Produksi", icon: "machine" },
  { slug: "peralatan-dapur-kuliner", name: "Peralatan Dapur & Kuliner", short: "Dapur & Kuliner", icon: "utensils" },
  { slug: "peralatan-kreatif-multimedia", name: "Peralatan Kreatif & Multimedia", short: "Kreatif & Multimedia", icon: "camera" },
  { slug: "ruang-fasilitas-usaha", name: "Ruang & Fasilitas Usaha", short: "Ruang & Fasilitas", icon: "building" },
];
export const IKON_KATEGORI = Object.fromEntries(KATEGORI_CADANGAN.map((k) => [k.slug, k.icon]));
export const daftarKategori = ref(KATEGORI_CADANGAN);
let diminta = false;
export async function muatKategori() {
  if (diminta) return;
  diminta = true;
  try {
    const { data } = await api("/api/categories", { auth: false });
    if (data?.length) daftarKategori.value = data.map((k) => ({ ...KATEGORI_CADANGAN.find((c) => c.slug === k.slug), ...k, short: KATEGORI_CADANGAN.find((c) => c.slug === k.slug)?.short ?? k.name }));
  } catch { diminta = false; }
}
