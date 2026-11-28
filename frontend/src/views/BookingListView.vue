<script setup>
import { reactive, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import Badge from "../components/Badge.vue";
import Pager from "../components/Pager.vue";
import Icon from "../components/Icon.vue";
import { api } from "../lib/api.js";
import { useLoad } from "../lib/use.js";
import { STATUS, rupiah, periode } from "../lib/format.js";

const route = useRoute();
const router = useRouter();
const sisi = route.meta.sisi;
const dasar = { renter: "/penyewa", provider: "/pemilik", admin: "/admin" }[sisi];
const URL = { renter: "/api/bookings", provider: "/api/provider/bookings", admin: "/api/admin/bookings" }[sisi];
const f = reactive({ status: route.query.status ?? "", q: route.query.q ?? "" });
const d = useLoad(() => api(URL, { query: { status: f.status, q: sisi === "admin" ? f.q : "", page: route.query.page ?? 1 } }), () => route.fullPath);
const terapkan = () => router.push({ path: route.path, query: Object.fromEntries(Object.entries(f).filter(([, v]) => v)) });
const judul = { renter: "Booking Saya", provider: "Booking Masuk", admin: "Pemantauan Booking" }[sisi];
watch(() => route.query, (q) => { f.status = q.status ?? ""; f.q = q.q ?? ""; });
</script>
<template>
  <div class="stack-lg">
    <h2>{{ judul }}</h2>
    <form class="row" @submit.prevent="terapkan">
      <select v-model="f.status" class="input" style="width: 220px" aria-label="Filter status" @change="terapkan"><option value="">Semua status</option><option v-for="(s, k) in STATUS" :key="k" :value="k">{{ s.label }}</option></select>
      <input v-if="sisi === 'admin'" v-model="f.q" class="input" style="width: 260px" placeholder="Cari aset / nama pengguna" maxlength="100" />
      <button v-if="sisi === 'admin'" class="btn btn-soft">Cari</button>
    </form>
    <p v-if="d.error.value" class="alert alert-error" role="alert">{{ d.error.value }}</p>
    <div v-else-if="d.loading.value" class="skel" style="height: 220px" />
    <div v-else class="card">
      <div v-if="!d.data.value.length" class="empty"><span class="ico"><Icon name="calendar" :size="24" /></span><h3>Belum ada booking</h3><p v-if="sisi === 'renter'">Mulai dengan <RouterLink to="/aset">mencari aset</RouterLink>.</p><p v-else>Permintaan sewa akan muncul di sini.</p></div>
      <div v-else class="table-wrap"><table v-rt class="rt">
        <thead><tr><th>#</th><th>Aset</th><th v-if="sisi !== 'renter'">Penyewa</th><th v-if="sisi !== 'provider'">Pemilik</th><th>Periode</th><th>Unit</th><th>Total</th><th>Status</th><th /></tr></thead>
        <tbody><tr v-for="b in d.data.value" :key="b.id">
          <td>{{ b.id }}</td><td class="strong">{{ b.asset.title }}</td><td v-if="sisi !== 'renter'">{{ b.renter.name }}</td><td v-if="sisi !== 'provider'">{{ b.provider.name }}</td>
          <td class="nowrap">{{ periode(b) }}</td><td>{{ b.quantity }}</td><td class="nowrap">{{ rupiah(b.totalPrice) }}</td>
          <td><Badge :info="STATUS[b.status]" /><div v-if="b.cancelRequestedAt && b.status === 'Paid'" class="hint">Ada permintaan batal</div></td>
          <td><RouterLink :to="`${dasar}/booking/${b.id}`" class="btn btn-ghost btn-sm">Detail</RouterLink></td>
        </tr></tbody></table></div>
      <Pager :meta="d.meta.value" @ke="(p) => router.push({ path: route.path, query: { ...route.query, page: p } })" />
    </div>
  </div>
</template>
