<script setup>
import StatusBar from "../components/StatusBar.vue";
import ImpactCards from "../components/ImpactCards.vue";
import { api } from "../lib/api.js";
import { useLoad } from "../lib/use.js";
import { rupiah, tanggalJam, AKSI_LOG } from "../lib/format.js";

const URUTAN = [["Pending","Menunggu persetujuan","amber"],["Accepted","Menunggu pembayaran","blue"],["Paid","Berjalan","indigo"],["Completed","Selesai","green"],["Rejected","Ditolak","red"],["Cancelled","Dibatalkan","gray"]];
const d = useLoad(() => api("/api/admin/dashboard"));
const n = (o, k) => o?.[k] ?? 0;
</script>
<template>
  <div class="stack-lg">
    <div><h2>Dashboard Admin</h2><p class="muted">Statistik dan aktivitas platform KAPASITAS.</p></div>
    <p v-if="d.error.value" class="alert alert-error" role="alert">{{ d.error.value }}</p>
    <div v-else-if="d.loading.value" class="kpis"><div v-for="x in 6" :key="x" class="kpi"><div class="skel" style="height: 48px" /></div></div>
    <template v-else>
      <div class="kpis kpis-4">
        <div class="kpi"><div class="n">{{ d.data.value.users.total }}</div><div class="l">Pengguna ({{ d.data.value.users.aktif }} aktif)</div></div>
        <div class="kpi"><div class="n">{{ n(d.data.value.assets, "active") }}</div><div class="l">Aset aktif ({{ n(d.data.value.assets, "inactive") }} nonaktif, {{ n(d.data.value.assets, "moderated") }} dimoderasi)</div></div>
        <div class="kpi"><div class="n">{{ n(d.data.value.bookings, "Pending") + n(d.data.value.bookings, "Accepted") }}</div><div class="l">Booking menunggu</div></div>
        <div class="kpi"><div class="n">{{ n(d.data.value.bookings, "Paid") }}</div><div class="l">Booking berjalan (dibayar)</div></div>
        <div class="kpi"><div class="n">{{ n(d.data.value.bookings, "Completed") }}</div><div class="l">Booking selesai</div></div>
        <div class="kpi"><div class="n">{{ d.data.value.transactions.count }}</div><div class="l">Transaksi simulasi</div></div>
        <div class="kpi"><div class="n">{{ rupiah(d.data.value.transactions.totalAmount) }}</div><div class="l">Nilai transaksi</div></div>
        <div class="kpi"><div class="n">{{ rupiah(d.data.value.transactions.refundedAmount) }}</div><div class="l">Dana dikembalikan (simulasi)</div></div>
        <div class="kpi"><div class="n">{{ rupiah(d.data.value.platformRevenue.amount) }}</div><div class="l">Pendapatan platform (simulasi), komisi {{ d.data.value.platformRevenue.commissionPercent }}%</div></div>
      </div>
      <ImpactCards scope="admin" />
      <StatusBar :judul="'Sebaran status seluruh booking'" :urutan="URUTAN" :data="d.data.value.bookings" />
      <div class="card">
        <div class="card-pad row between"><h3>Aktivitas Admin terbaru</h3><RouterLink to="/admin/log" class="small strong">Semua log →</RouterLink></div>
        <div v-if="!d.data.value.recentActivity.length" class="empty"><p>Belum ada aktivitas.</p></div>
        <div v-else class="table-wrap"><table v-rt class="rt"><tbody><tr v-for="l in d.data.value.recentActivity" :key="l.id"><td class="nowrap muted">{{ tanggalJam(l.createdAt) }}</td><td>{{ l.adminName }}</td><td>{{ AKSI_LOG[l.action] ?? l.action }}</td><td class="muted">{{ l.targetType }} #{{ l.targetId }}</td></tr></tbody></table></div>
      </div>
    </template>
  </div>
</template>
