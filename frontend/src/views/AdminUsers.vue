<script setup>
import { reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import Pager from "../components/Pager.vue";
import Badge from "../components/Badge.vue";
import ReasonDialog from "../components/ReasonDialog.vue";
import { api, pesanError } from "../lib/api.js";
import { useLoad } from "../lib/use.js";
import { JENIS_PENGGUNA, tanggal } from "../lib/format.js";

const route = useRoute(); const router = useRouter();
const f = reactive({ q: route.query.q ?? "", active: route.query.active ?? "" });
const d = useLoad(() => api("/api/admin/users", { query: { ...f, page: route.query.page ?? 1 } }), () => route.fullPath);
const target = ref(null); const busy = ref(false); const galat = ref("");
const cari = () => router.push({ path: route.path, query: Object.fromEntries(Object.entries(f).filter(([, v]) => v)) });
async function nonaktifkan(alasan) {
  busy.value = true; galat.value = "";
  try { await api(`/api/admin/users/${target.value.id}/deactivate`, { method: "POST", body: { reason: alasan } }); target.value = null; await d.muat(); }
  catch (e) { galat.value = pesanError(e); } finally { busy.value = false; }
}
async function aktifkan(u) {
  try { await api(`/api/admin/users/${u.id}/activate`, { method: "POST" }); await d.muat(); } catch (e) { galat.value = pesanError(e); }
}
</script>
<template>
  <div class="stack-lg">
    <h2>Manajemen Pengguna</h2>
    <form class="row" @submit.prevent="cari">
      <input v-model="f.q" class="input" style="width: 260px" placeholder="Cari nama atau email" maxlength="100" />
      <select v-model="f.active" class="input" style="width: 170px" aria-label="Status akun" @change="cari"><option value="">Semua status</option><option value="true">Aktif</option><option value="false">Nonaktif</option></select>
      <button class="btn btn-soft">Cari</button>
    </form>
    <p v-if="d.error.value || (galat && !target)" class="alert alert-error" role="alert">{{ d.error.value || galat }}</p>
    <div v-if="d.loading.value" class="skel" style="height: 220px" />
    <div v-else class="card"><div class="table-wrap"><table v-rt class="rt">
      <thead><tr><th>Pengguna</th><th>Telepon</th><th>Peran</th><th>Aset / Booking</th><th>Terdaftar</th><th>Status</th><th /></tr></thead>
      <tbody><tr v-for="u in d.data.value" :key="u.id">
        <td class="user-cell"><b>{{ u.fullName }}</b><span>{{ u.email }} · {{ JENIS_PENGGUNA[u.userType] }}</span></td><td class="nowrap">{{ u.phone }}</td><td>{{ u.role === "admin" ? "Admin" : "Pengguna" }}</td><td class="nowrap">{{ u.assetCount }} aset · {{ u.bookingCount }} booking</td><td class="nowrap">{{ tanggal(u.createdAt) }}</td>
        <td><Badge :info="u.isActive ? { label: 'Aktif', tone: 'green' } : { label: 'Nonaktif', tone: 'red' }" /><div v-if="!u.isActive" class="hint">{{ u.deactivationReason }}</div></td>
        <td><button v-if="u.role !== 'admin' && u.isActive" class="btn btn-danger btn-sm" @click="target = u; galat = ''">Nonaktifkan</button><button v-else-if="!u.isActive" class="btn btn-soft btn-sm" @click="aktifkan(u)">Aktifkan</button></td>
      </tr></tbody></table></div>
      <Pager :meta="d.meta.value" @ke="(p) => router.push({ path: route.path, query: { ...route.query, page: p } })" /></div>
    <ReasonDialog v-if="target" :title="`Nonaktifkan ${target.fullName}`" label="Alasan penonaktifan" confirm-label="Nonaktifkan akun" danger :busy="busy" :error="galat" @cancel="target = null" @confirm="nonaktifkan">
      <p class="muted small">Pengguna tidak dapat login atau melakukan tindakan baru. Riwayat transaksi tetap tersimpan.</p></ReasonDialog>
  </div>
</template>
