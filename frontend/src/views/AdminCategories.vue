<script setup>
import { reactive, ref } from "vue";
import Badge from "../components/Badge.vue";
import { api, pesanError } from "../lib/api.js";
import { useLoad } from "../lib/use.js";

const d = useLoad(() => api("/api/admin/categories"));
const kosong = () => ({ id: null, slug: "", name: "", description: "", allowsHourly: false, isActive: true, sortOrder: 0 });
const f = reactive(kosong());
const galat = ref(""); const pesan = ref(""); const busy = ref(false);
const edit = (k) => { Object.assign(f, { id: k.id, slug: k.slug, name: k.name, description: k.description ?? "", allowsHourly: k.allowsHourly, isActive: k.isActive, sortOrder: k.sortOrder }); galat.value = pesan.value = ""; };
const baru = () => { Object.assign(f, kosong()); galat.value = pesan.value = ""; };
const slugOtomatis = () => { if (!f.id) f.slug = f.name.toLowerCase().normalize("NFKD").replace(/&/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); };
async function simpan() {
  busy.value = true; galat.value = pesan.value = "";
  const body = { slug: f.slug, name: f.name, description: f.description.trim() || undefined, allowsHourly: f.allowsHourly, isActive: f.isActive, sortOrder: Number(f.sortOrder) };
  try { await api(f.id ? `/api/admin/categories/${f.id}` : "/api/admin/categories", { method: f.id ? "PUT" : "POST", body }); baru(); pesan.value = "Kategori disimpan."; await d.muat(); }
  catch (e) { galat.value = pesanError(e); } finally { busy.value = false; }
}
async function hapus(k) {
  if (!confirm(`Hapus kategori "${k.name}"?`)) return;
  galat.value = "";
  try { await api(`/api/admin/categories/${k.id}`, { method: "DELETE" }); await d.muat(); } catch (e) { galat.value = pesanError(e); }
}
</script>
<template>
  <div class="stack-lg">
    <h2>Manajemen Kategori</h2>
    <p v-if="d.error.value" class="alert alert-error" role="alert">{{ d.error.value }}</p>
    <div class="cat-layout">
      <div class="card"><div class="table-wrap"><table v-rt class="rt">
        <thead><tr><th>Kategori</th><th>Harga/jam</th><th>Aset</th><th>Status</th><th /></tr></thead>
        <tbody><tr v-for="k in d.data.value ?? []" :key="k.id">
          <td><div class="strong">{{ k.name }}</div><div class="muted small">{{ k.slug }}</div></td><td>{{ k.allowsHourly ? "Boleh" : "Tidak" }}</td><td>{{ k.assetCount }}</td>
          <td><Badge :info="k.isActive ? { label: 'Aktif', tone: 'green' } : { label: 'Nonaktif', tone: 'gray' }" /></td>
          <td><div class="row" style="flex-wrap: nowrap"><button class="btn btn-ghost btn-sm" @click="edit(k)">Ubah</button><button class="btn btn-danger btn-sm" @click="hapus(k)">Hapus</button></div></td>
        </tr></tbody></table></div></div>
      <form class="card card-pad stack" @submit.prevent="simpan">
        <h3>{{ f.id ? "Ubah kategori" : "Kategori baru" }}</h3>
        <p v-if="galat" class="alert alert-error" role="alert">{{ galat }}</p><p v-if="pesan" class="alert alert-ok" role="status">{{ pesan }}</p>
        <div class="field"><label for="kn">Nama</label><input id="kn" v-model="f.name" class="input" required minlength="3" maxlength="80" @input="slugOtomatis" /></div>
        <div class="field"><label for="ks">Slug</label><input id="ks" v-model="f.slug" class="input" required pattern="[a-z0-9]+(-[a-z0-9]+)*" /></div>
        <div class="field"><label for="kd">Deskripsi</label><textarea id="kd" v-model="f.description" class="input" style="min-height: 70px" maxlength="300" /></div>
        <div class="field"><label for="ko">Urutan tampil</label><input id="ko" v-model="f.sortOrder" type="number" min="0" max="1000" class="input" /></div>
        <label class="check"><input v-model="f.allowsHourly" type="checkbox" /> Boleh harga per jam</label>
        <label class="check"><input v-model="f.isActive" type="checkbox" /> Aktif</label>
        <div class="row"><button class="btn btn-primary" :disabled="busy">Simpan</button><button v-if="f.id" type="button" class="btn btn-ghost" @click="baru">Batal</button></div>
      </form>
    </div>
  </div>
</template>
