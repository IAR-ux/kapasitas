<script setup>
import StatusBar from "../components/StatusBar.vue";
import { bayarLabel } from "../lib/config.js";
import { api } from "../lib/api.js";
import { useLoad } from "../lib/use.js";
import { session } from "../lib/session.js";
import Badge from "../components/Badge.vue";
import { STATUS, rupiah, tanggal, tanggalJam } from "../lib/format.js";

const URUTAN = [["Pending","Menunggu persetujuan","amber"],["Accepted","Menunggu pembayaran","blue"],["Paid","Berjalan","indigo"],["Completed","Selesai","green"],["Rejected","Ditolak","red"],["Cancelled","Dibatalkan","gray"]];
const d = useLoad(() => api("/api/renter/dashboard"));
const jumlah = (s) => d.data.value?.bookings[s] ?? 0;
</script>
<template>
  <div class="stack-lg">
    <div class="page-head"><div><h2>Halo, {{ session.user?.fullName?.split(" ")[0] }}</h2><p class="muted">Ringkasan aktivitas penyewaan Anda.</p></div><RouterLink to="/aset" class="btn btn-primary">Cari aset</RouterLink></div>
    <p v-if="d.error.value" class="alert alert-error" role="alert">{{ d.error.value }}</p>
    <div v-else-if="d.loading.value" class="kpis"><div v-for="n in 4" :key="n" class="kpi"><div class="skel" style="height: 48px" /></div></div>
    <template v-else>
      <div v-if="jumlah('Accepted')" class="todo"><div><b>{{ jumlah("Accepted") }} booking menunggu pembayaran Anda</b><div class="small">Bayar dalam {{ bayarLabel }} setelah disetujui, atau booking dibatalkan otomatis.</div></div><RouterLink to="/penyewa/booking?status=Accepted" class="btn btn-soft">Bayar sekarang</RouterLink></div>
      <div class="kpis">
        <div class="kpi"><div class="n">{{ jumlah("Pending") }}</div><div class="l">Menunggu persetujuan</div></div>
        <div class="kpi"><div class="n">{{ jumlah("Accepted") }}</div><div class="l">Menunggu pembayaran</div></div>
        <div class="kpi"><div class="n">{{ jumlah("Paid") }}</div><div class="l">Sedang berjalan</div></div>
        <div class="kpi"><div class="n">{{ jumlah("Completed") }}</div><div class="l">Selesai</div></div>
        <div class="kpi"><div class="n">{{ rupiah(d.data.value.totalSpent) }}</div><div class="l">Total pembayaran simulasi</div></div>
      </div>
      <p v-if="d.data.value.awaitingReview" class="alert alert-info">Ada {{ d.data.value.awaitingReview }} penyewaan selesai yang belum Anda ulas. <RouterLink to="/penyewa/booking?status=Completed">Lihat</RouterLink></p>
      <StatusBar :judul="'Sebaran status booking Anda'" :urutan="URUTAN" :data="d.data.value.bookings" />
      <div class="card">
        <div class="card-pad row between"><h3>Booking aktif</h3><RouterLink to="/penyewa/booking" class="small strong">Semua booking →</RouterLink></div>
        <div v-if="!d.data.value.activeBookings.length" class="empty"><p>Belum ada booking aktif.</p></div>
        <div v-else class="table-wrap"><table v-rt class="rt">
          <thead><tr><th>Aset</th><th>Periode</th><th>Total</th><th>Status</th></tr></thead>
          <tbody><tr v-for="b in d.data.value.activeBookings" :key="b.id">
            <td><RouterLink :to="`/penyewa/booking/${b.id}`" class="strong">{{ b.title }}</RouterLink></td>
            <td class="nowrap">{{ tanggal(b.startAt) }}</td><td>{{ rupiah(b.totalPrice) }}</td>
            <td><Badge :info="STATUS[b.status]" /><div v-if="b.status === 'Accepted'" class="hint">Bayar sebelum {{ tanggalJam(b.paymentDueAt) }}</div></td>
          </tr></tbody></table></div>
      </div>
    </template>
  </div>
</template>
