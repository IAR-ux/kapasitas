<script setup>
import StatusBar from "../components/StatusBar.vue";
import ImpactCards from "../components/ImpactCards.vue";
import { api } from "../lib/api.js";
import { useLoad } from "../lib/use.js";
import { rupiah, tanggal } from "../lib/format.js";

const URUTAN = [["Pending","Menunggu keputusan","amber"],["Accepted","Menunggu pembayaran","blue"],["Paid","Berjalan","indigo"],["Completed","Selesai","green"],["Rejected","Ditolak","red"],["Cancelled","Dibatalkan","gray"]];
const d = useLoad(() => api("/api/provider/dashboard"));
const n = (o, k) => o?.[k] ?? 0;
</script>
<template>
  <div class="stack-lg">
    <div class="page-head"><div><h2>Dashboard Pemilik Aset</h2><p class="muted">Pantau aset, permintaan sewa, dan pendapatan Anda.</p></div><RouterLink to="/pemilik/aset/baru" class="btn btn-primary">Tambah aset</RouterLink></div>
    <p v-if="d.error.value" class="alert alert-error" role="alert">{{ d.error.value }}</p>
    <div v-else-if="d.loading.value" class="kpis"><div v-for="x in 4" :key="x" class="kpi"><div class="skel" style="height: 48px" /></div></div>
    <template v-else>
      <div v-if="n(d.data.value.bookings, 'Pending')" class="todo"><div><b>{{ n(d.data.value.bookings, "Pending") }} permintaan sewa menunggu keputusan Anda</b><div class="small">Penyewa belum mendapat kepastian sampai Anda menerima atau menolak.</div></div><RouterLink to="/pemilik/booking?status=Pending" class="btn btn-soft">Tinjau permintaan</RouterLink></div>
      <div class="kpis">
        <div class="kpi"><div class="n">{{ n(d.data.value.assets, "active") }}</div><div class="l">Aset aktif ({{ n(d.data.value.assets, "inactive") + n(d.data.value.assets, "moderated") }} nonaktif)</div></div>
        <div class="kpi"><div class="n">{{ n(d.data.value.bookings, "Pending") }}</div><div class="l">Booking menunggu keputusan</div></div>
        <div class="kpi"><div class="n">{{ n(d.data.value.bookings, "Accepted") + n(d.data.value.bookings, "Paid") }}</div><div class="l">Booking berjalan</div></div>
        <div class="kpi"><div class="n">{{ n(d.data.value.bookings, "Completed") }}</div><div class="l">Penyewaan selesai</div></div>
        <div class="kpi"><div class="n">{{ rupiah(d.data.value.totalEarnings) }}</div><div class="l">Pendapatan bersih (simulasi), setelah komisi {{ d.data.value.commissionPercent }}%</div></div>
        <div class="kpi"><div class="n">{{ rupiah(d.data.value.commissionPaid) }}</div><div class="l">Komisi platform dibayar (simulasi)</div></div>
      </div>
      <ImpactCards scope="provider" />
      <StatusBar :judul="'Sebaran status booking pada aset Anda'" :urutan="URUTAN" :data="d.data.value.bookings" />
      <div class="card">
        <div class="card-pad row between"><h3>Booking masuk</h3><RouterLink to="/pemilik/booking" class="small strong">Semua →</RouterLink></div>
        <div v-if="!d.data.value.incoming.length" class="empty"><p>Tidak ada permintaan baru.</p></div>
        <div v-else class="table-wrap"><table v-rt class="rt"><thead><tr><th>Aset</th><th>Penyewa</th><th>Mulai</th><th>Unit</th><th>Total</th><th /></tr></thead>
          <tbody><tr v-for="b in d.data.value.incoming" :key="b.id"><td class="strong">{{ b.title }}</td><td>{{ b.renterName }}</td><td class="nowrap">{{ tanggal(b.startAt) }}</td><td>{{ b.quantity }}</td><td>{{ rupiah(b.totalPrice) }}</td><td><RouterLink :to="`/pemilik/booking/${b.id}`" class="btn btn-soft btn-sm">Tinjau</RouterLink></td></tr></tbody></table></div>
      </div>
      <div class="card card-pad stack"><h3>Ulasan terbaru</h3>
        <p v-if="!d.data.value.latestReviews.length" class="muted">Belum ada ulasan.</p>
        <div v-for="(r, i) in d.data.value.latestReviews" :key="i" style="border-top: 1px solid var(--line); padding-top: .7rem"><div class="row between"><span class="strong">{{ r.assetTitle }}</span><span class="stars">{{ "★".repeat(r.rating) }}</span></div><p v-if="r.comment">{{ r.comment }}</p><p class="muted small">{{ r.reviewer }} · {{ tanggal(r.createdAt) }}</p></div>
      </div>
    </template>
  </div>
</template>
