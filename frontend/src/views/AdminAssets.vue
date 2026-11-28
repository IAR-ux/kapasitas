<script setup>
import { reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import Pager from "../components/Pager.vue";
import Badge from "../components/Badge.vue";
import ReasonDialog from "../components/ReasonDialog.vue";
import { api, pesanError } from "../lib/api.js";
import { useLoad } from "../lib/use.js";
import { STATUS_ASET, rupiah, satuan } from "../lib/format.js";

const route = useRoute(); const router = useRouter();
const f = reactive({ q: route.query.q ?? "", status: route.query.status ?? "" });
const d = useLoad(() => api("/api/admin/assets", { query: { ...f, page: route.query.page ?? 1 } }), () => route.fullPath);
const target = ref(null); const busy = ref(false); const galat = ref("");
const cari = () => router.push({ path: route.path, query: Object.fromEntries(Object.entries(f).filter(([, v]) => v)) });
async function moderasi(alasan) {
  busy.value = true; galat.value = "";
  try { await api(`/api/admin/assets/${target.value.id}/moderate`, { method: "POST", body: { reason: alasan } }); target.value = null; await d.muat(); }
  catch (e) { galat.value = pesanError(e); } finally { busy.value = false; }
}
async function pulihkan(a) {
  try { await api(`/api/admin/assets/${a.id}/restore`, { method: "POST" }); await d.muat(); } catch (e) { galat.value = pesanError(e); }
}
</script>
<template>
  <div class="stack-lg">
    <h2>Manajemen Aset</h2>
    <form class="row" @submit.prevent="cari">
      <input v-model="f.q" class="input" style="width: 260px" placeholder="Cari aset atau pemilik" maxlength="100" />
      <select v-model="f.status" class="input" style="width: 170px" aria-label="Status aset" @change="cari"><option value="">Semua status</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option><option value="moderated">Dimoderasi</option></select>
      <button class="btn btn-soft">Cari</button>
    </form>
    <p v-if="d.error.value || (galat && !target)" class="alert alert-error" role="alert">{{ d.error.value || galat }}</p>
    <div v-if="d.loading.value" class="skel" style="height: 220px" />
    <div v-else class="card"><div class="table-wrap"><table v-rt class="rt">
      <thead><tr><th>Aset</th><th>Pemilik</th><th>Kategori</th><th>Harga</th><th>Stok</th><th>Status</th><th /></tr></thead>
      <tbody><tr v-for="a in d.data.value" :key="a.id">
        <td><RouterLink :to="`/aset/${a.id}`" class="strong">{{ a.title }}</RouterLink><div class="muted small">{{ a.location }}</div></td><td>{{ a.provider.name }}</td><td>{{ a.category.name }}</td>
        <td class="nowrap">{{ rupiah(a.price) }} / {{ satuan(a.priceUnit) }}</td><td>{{ a.stock }}</td>
        <td><Badge :info="STATUS_ASET[a.status]" /><div v-if="a.moderationReason" class="hint">{{ a.moderationReason }}</div></td>
        <td><button v-if="a.status !== 'moderated'" class="btn btn-danger btn-sm" @click="target = a; galat = ''">Moderasi</button><button v-else class="btn btn-soft btn-sm" @click="pulihkan(a)">Pulihkan</button></td>
      </tr></tbody></table></div>
      <Pager :meta="d.meta.value" @ke="(p) => router.push({ path: route.path, query: { ...route.query, page: p } })" /></div>
    <ReasonDialog v-if="target" :title="`Moderasi: ${target.title}`" label="Alasan moderasi" confirm-label="Nonaktifkan aset" danger :busy="busy" :error="galat" @cancel="target = null" @confirm="moderasi">
      <p class="muted small">Aset hilang dari marketplace dan pemilik tidak dapat mengaktifkannya kembali. Booking yang sudah berjalan tidak terpengaruh.</p></ReasonDialog>
  </div>
</template>
