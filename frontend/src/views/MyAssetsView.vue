<script setup>
import { ref } from "vue";
import Badge from "../components/Badge.vue";
import Icon from "../components/Icon.vue";
import { api, pesanError } from "../lib/api.js";
import { useLoad } from "../lib/use.js";
import { STATUS_ASET, rupiah, satuan } from "../lib/format.js";

const d = useLoad(() => api("/api/provider/assets"));
const galat = ref("");
async function ubahStatus(a) {
  galat.value = "";
  try { await api(`/api/provider/assets/${a.id}/status`, { method: "PATCH", body: { status: a.status === "active" ? "inactive" : "active" } }); await d.muat(); }
  catch (e) { galat.value = pesanError(e); }
}
async function hapus(a) {
  if (!confirm(`Hapus aset "${a.title}"? Aset akan disembunyikan dari semua daftar, sedangkan riwayat booking tetap tersimpan.`)) return;
  galat.value = "";
  try { await api(`/api/provider/assets/${a.id}`, { method: "DELETE" }); await d.muat(); }
  catch (e) { galat.value = pesanError(e); }
}
</script>
<template>
  <div class="stack-lg">
    <div class="row between"><div><h2>Aset Saya</h2><p class="muted">Aset yang Anda tambahkan langsung tayang di marketplace.</p></div><RouterLink to="/pemilik/aset/baru" class="btn btn-primary"><Icon name="plus" :size="18" /> Tambah aset</RouterLink></div>
    <p v-if="galat || d.error.value" class="alert alert-error" role="alert">{{ galat || d.error.value }}</p>
    <div v-if="d.loading.value" class="skel" style="height: 200px" />
    <div v-else-if="!d.data.value?.length" class="empty"><span class="ico"><Icon name="box" :size="24" /></span><h3>Belum ada aset</h3><p>Tambahkan mesin, peralatan, atau ruang yang ingin Anda sewakan.</p><RouterLink to="/pemilik/aset/baru" class="btn btn-primary" style="margin-top: .6rem">Tambah aset pertama</RouterLink></div>
    <div v-else class="card"><div class="table-wrap"><table v-rt class="rt">
      <thead><tr><th>Aset</th><th>Kategori</th><th>Harga</th><th>Stok</th><th>Status</th><th /></tr></thead>
      <tbody><tr v-for="a in d.data.value" :key="a.id">
        <td><div class="row" style="flex-wrap: nowrap"><div style="width: 56px; aspect-ratio: 4/3; border-radius: 10px; overflow: hidden; background: var(--light); flex: none"><img v-if="a.coverUrl" :src="a.coverUrl" alt="" style="width: 100%; height: 100%; object-fit: cover" /></div>
          <div><RouterLink :to="`/aset/${a.id}`" class="strong">{{ a.title }}</RouterLink><div class="muted small">{{ a.location }}</div></div></div></td>
        <td>{{ a.category.name }}</td><td class="nowrap">{{ rupiah(a.price) }} / {{ satuan(a.priceUnit) }}</td><td>{{ a.stock }}</td>
        <td><Badge :info="STATUS_ASET[a.status]" /><div v-if="a.status === 'moderated'" class="hint">{{ a.moderationReason }}</div><div v-else-if="!a.isAvailable" class="hint">Ditandai tidak tersedia</div></td>
        <td><div class="row" style="flex-wrap: nowrap">
          <RouterLink :to="`/pemilik/aset/${a.id}/ubah`" class="btn btn-ghost btn-sm">Ubah</RouterLink>
          <button v-if="a.status !== 'moderated'" class="btn btn-soft btn-sm" @click="ubahStatus(a)">{{ a.status === "active" ? "Nonaktifkan" : "Aktifkan" }}</button>
          <button class="btn btn-danger btn-sm" @click="hapus(a)">Hapus</button></div></td>
      </tr></tbody></table></div></div>
  </div>
</template>
