<script setup>
import { reactive, ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { api, pesanError } from "../lib/api.js";
import { useLoad } from "../lib/use.js";

const route = useRoute();
const router = useRouter();
const id = route.params.id;
const ubah = !!id;
const f = reactive({ categoryId: "", title: "", description: "", specifications: "", price: "", priceUnit: "day", stock: 1, location: "", addressDetail: "", isAvailable: true, estimatedPurchasePrice: "" });
const kategori = useLoad(() => api("/api/categories", { auth: false }));
const foto = ref([]);
const busy = ref(false); const galat = ref(""); const galatFoto = ref(""); const memuat = ref(ubah);
const kat = computed(() => kategori.data.value?.find((k) => k.id === Number(f.categoryId)));
const bolehJam = computed(() => !!kat.value?.allowsHourly);

onMounted(async () => {
  if (!ubah) {
    const k = Number(route.query.kategori);
    if (Number.isInteger(k) && k > 0) f.categoryId = k;
    return;
  }
  try {
    const a = (await api(`/api/provider/assets/${id}`)).data;
    Object.assign(f, { categoryId: a.category.id, title: a.title, description: a.description, specifications: a.specifications ?? "", price: a.price, priceUnit: a.priceUnit, stock: a.stock, location: a.location, addressDetail: a.addressDetail ?? "", isAvailable: a.isAvailable, estimatedPurchasePrice: a.estimatedPurchasePrice ?? "" });
    foto.value = a.photos;
  } catch (e) { galat.value = pesanError(e); } finally { memuat.value = false; }
});

function pilihKategori() { if (!bolehJam.value) f.priceUnit = "day"; }
function badan() {
  return { categoryId: Number(f.categoryId), title: f.title, description: f.description, specifications: f.specifications.trim() || undefined, price: Number(f.price), priceUnit: f.priceUnit, stock: Number(f.stock), location: f.location, addressDetail: f.addressDetail.trim() || undefined, isAvailable: f.isAvailable, estimatedPurchasePrice: f.estimatedPurchasePrice === "" ? undefined : Number(f.estimatedPurchasePrice) };
}
async function simpan() {
  busy.value = true; galat.value = "";
  try {
    if (ubah) { await api(`/api/provider/assets/${id}`, { method: "PUT", body: badan() }); router.push("/pemilik/aset"); }
    else { const r = await api("/api/provider/assets", { method: "POST", body: badan() }); router.replace(`/pemilik/aset/${r.data.id}/ubah`); }
  } catch (e) { galat.value = pesanError(e); } finally { busy.value = false; }
}

/** Perkecil foto di browser (maks 1600px, JPEG) agar unggahan ringan. */
function kecilkan(file) {
  return new Promise((res, rej) => {
    const baca = new FileReader();
    baca.onerror = () => rej(new Error("File tidak dapat dibaca."));
    baca.onload = () => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => rej(new Error("File bukan gambar yang valid."));
    img.src = baca.result;
    };
    baca.readAsDataURL(file);
  });
}
async function unggah(e) {
  galatFoto.value = "";
  for (const file of e.target.files) {
    if (foto.value.length >= 5) { galatFoto.value = "Maksimal 5 foto per aset."; break; }
    try { foto.value.push((await api(`/api/provider/assets/${id}/photos`, { method: "POST", body: { data: await kecilkan(file) } })).data); }
    catch (err) { galatFoto.value = pesanError(err) || err.message; break; }
  }
  e.target.value = "";
}
async function hapusFoto(p) {
  galatFoto.value = "";
  try { await api(`/api/provider/assets/${id}/photos/${p.id}`, { method: "DELETE" }); foto.value = foto.value.filter((x) => x.id !== p.id); }
  catch (err) { galatFoto.value = pesanError(err); }
}
</script>
<template>
  <div class="stack-lg" style="max-width: 820px">
    <RouterLink to="/pemilik/aset" class="small">← Kembali ke aset saya</RouterLink>
    <h2>{{ ubah ? "Ubah aset" : "Tambah aset" }}</h2>
    <div v-if="memuat" class="skel" style="height: 300px" />
    <template v-else>
      <form class="card card-pad stack" @submit.prevent="simpan">
        <p v-if="galat" class="alert alert-error" role="alert">{{ galat }}</p>
        <div class="form-grid">
          <div class="field span2"><label for="ti">Nama aset</label><input id="ti" v-model="f.title" class="input" required minlength="3" maxlength="120" /></div>
          <div class="field"><label for="ka">Kategori</label><select id="ka" v-model="f.categoryId" class="input" required @change="pilihKategori"><option value="" disabled>Pilih kategori</option><option v-for="k in kategori.data.value ?? []" :key="k.id" :value="k.id">{{ k.name }}</option></select></div>
          <div class="field"><label for="lo">Lokasi (kota)</label><input id="lo" v-model="f.location" class="input" required minlength="2" maxlength="100" /></div>
          <div class="field"><label for="hu">Jenis harga</label><select id="hu" v-model="f.priceUnit" class="input"><option value="day">Per hari</option><option value="hour" :disabled="!bolehJam">Per jam (khusus Ruang & Fasilitas)</option></select></div>
          <div class="field"><label for="hg">Harga sewa (Rp)</label><input id="hg" v-model="f.price" type="number" min="1000" step="500" class="input" required /></div>
          <div class="field"><label for="st">Jumlah stok (unit)</label><input id="st" v-model="f.stock" type="number" min="1" max="1000" class="input" required /></div>
          <div class="field"><label for="ad">Alamat lengkap (opsional)</label><input id="ad" v-model="f.addressDetail" class="input" maxlength="300" /><span class="hint">Hanya ditampilkan ke penyewa setelah pembayaran.</span></div>
          <div class="field span2"><label for="eh">Perkiraan harga beli aset baru (Rp, opsional)</label><input id="eh" v-model="f.estimatedPurchasePrice" type="number" min="1000" step="1000" class="input" /><span class="hint">Tidak ditampilkan ke publik. Dipakai menghitung indikator penghematan penyewa dibanding membeli (simulasi).</span></div>
          <div class="field span2"><label for="de">Deskripsi</label><textarea id="de" v-model="f.description" class="input" required minlength="10" maxlength="3000" /></div>
          <div class="field span2"><label for="sp">Spesifikasi (opsional)</label><textarea id="sp" v-model="f.specifications" class="input" style="min-height: 80px" maxlength="3000" /></div>
          <label class="check span2"><input v-model="f.isAvailable" type="checkbox" /> Tersedia untuk disewa</label>
        </div>
        <div class="row"><button class="btn btn-primary" :disabled="busy">{{ busy ? "Menyimpan..." : ubah ? "Simpan perubahan" : "Simpan & lanjut unggah foto" }}</button><RouterLink to="/pemilik/aset" class="btn btn-ghost">Batal</RouterLink></div>
      </form>
      <div v-if="ubah" class="card card-pad stack">
        <div class="row between"><h3>Foto aset ({{ foto.length }}/5)</h3><label class="btn btn-soft btn-sm" :style="{ opacity: foto.length >= 5 ? .5 : 1 }">Unggah foto<input type="file" accept="image/png,image/jpeg,image/webp" multiple class="sr" :disabled="foto.length >= 5" @change="unggah" /></label></div>
        <p class="hint">Opsional, maksimal 5 foto. Tanpa foto, sistem menampilkan placeholder.</p>
        <p v-if="galatFoto" class="alert alert-error" role="alert">{{ galatFoto }}</p>
        <div v-if="foto.length" class="photo-grid"><div v-for="p in foto" :key="p.id" class="ph"><img :src="p.url" alt="Foto aset" /><button class="btn btn-danger btn-sm" type="button" aria-label="Hapus foto" @click="hapusFoto(p)">✕</button></div></div>
      </div>
    </template>
  </div>
</template>
