<script setup>
import { useRoute, useRouter } from "vue-router";
import Badge from "../components/Badge.vue";
import Pager from "../components/Pager.vue";
import Icon from "../components/Icon.vue";
import { api } from "../lib/api.js";
import { useLoad } from "../lib/use.js";
import { STATUS_BAYAR, rupiah, tanggalJam } from "../lib/format.js";

const route = useRoute();
const router = useRouter();
const sisi = route.meta.sisi;
const dasar = { renter: "/penyewa", provider: "/pemilik", admin: "/admin" }[sisi];
const URL = { renter: "/api/renter/transactions", provider: "/api/provider/transactions", admin: "/api/admin/transactions" }[sisi];
const d = useLoad(() => api(URL, { query: { page: route.query.page ?? 1 } }), () => route.fullPath);
</script>
<template>
  <div class="stack-lg">
    <div><h2>{{ sisi === "admin" ? "Pemantauan Transaksi" : "Riwayat Transaksi" }}</h2><p class="muted">Seluruh pembayaran dan komisi bersifat simulasi di dalam aplikasi.</p></div>
    <p v-if="d.error.value" class="alert alert-error" role="alert">{{ d.error.value }}</p>
    <div v-else-if="d.loading.value" class="skel" style="height: 220px" />
    <div v-else class="card">
      <div v-if="!d.data.value.length" class="empty"><span class="ico"><Icon name="wallet" :size="24" /></span><h3>Belum ada transaksi</h3><p>Pembayaran simulasi akan tercatat di sini.</p></div>
      <div v-else class="table-wrap"><table v-rt class="rt">
        <thead><tr><th>Waktu bayar</th><th>Aset</th><th v-if="sisi !== 'renter'">Penyewa</th><th v-if="sisi !== 'provider'">Pemilik</th><th>Rincian</th><th>Jumlah</th><th v-if="sisi !== 'renter'">Komisi</th><th v-if="sisi !== 'renter'">Bersih pemilik</th><th>Status</th><th /></tr></thead>
        <tbody><tr v-for="t in d.data.value" :key="t.id">
          <td class="nowrap">{{ tanggalJam(t.paidAt) }}</td><td class="strong">{{ t.assetTitle }}</td><td v-if="sisi !== 'renter'">{{ t.renterName }}</td><td v-if="sisi !== 'provider'">{{ t.providerName }}</td>
          <td class="muted small">{{ t.duration }} {{ t.priceUnit === "hour" ? "jam" : "hari" }} × {{ t.quantity }} unit</td><td class="nowrap strong">{{ rupiah(t.amount) }}</td><td v-if="sisi !== 'renter'" class="nowrap muted">{{ rupiah(t.commissionAmount) }} <small>({{ t.commissionRate }}%)</small></td><td v-if="sisi !== 'renter'" class="nowrap">{{ rupiah(t.providerNet) }}</td>
          <td><Badge :info="STATUS_BAYAR[t.status]" /></td><td><RouterLink :to="`${dasar}/booking/${t.bookingId}`" class="small">Booking #{{ t.bookingId }}</RouterLink></td>
        </tr></tbody></table></div>
      <Pager :meta="d.meta.value" @ke="(p) => router.push({ path: route.path, query: { page: p } })" />
    </div>
  </div>
</template>
