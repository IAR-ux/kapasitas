<script setup>
import { api } from "../lib/api.js";
import { useLoad } from "../lib/use.js";
import { rupiah } from "../lib/format.js";

const props = defineProps({ scope: { type: String, default: "admin" } }); // "admin" | "provider"
const d = useLoad(() => api(props.scope === "admin" ? "/api/admin/impact" : "/api/provider/impact"));
</script>
<template>
  <section class="card card-pad stack" aria-labelledby="judul-dampak">
    <div class="row between">
      <h3 id="judul-dampak">Indikator dampak sosial</h3>
      <span class="badge tone-amber">Simulasi</span>
    </div>
    <p v-if="d.error.value" class="alert alert-error" role="alert">{{ d.error.value }}</p>
    <div v-else-if="d.loading.value" class="skel" style="height: 90px" />
    <template v-else>
      <div class="kpis kpis-4">
        <div class="kpi"><div class="n">{{ rupiah(d.data.value.additionalIncome.amount) }}</div><div class="l">Pendapatan tambahan pemilik aset ({{ d.data.value.additionalIncome.bookings }} transaksi)</div></div>
        <div class="kpi"><div class="n">{{ d.data.value.assetUtilization.percent }}%</div><div class="l">Tingkat pemanfaatan aset (60 hari: 30 hari lalu s.d. 30 hari ke depan)</div></div>
        <div class="kpi"><div class="n">{{ rupiah(d.data.value.renterSavings.amount) }}</div><div class="l">Penghematan penyewa dibanding membeli ({{ d.data.value.renterSavings.bookings }} sewa selesai)</div></div>
        <div v-if="d.data.value.umkmInvolved" class="kpi"><div class="n">{{ d.data.value.umkmInvolved.involved }}<small class="muted"> / {{ d.data.value.umkmInvolved.registered }}</small></div><div class="l">UMKM terlibat dari yang terdaftar</div></div>
      </div>
      <details class="small muted">
        <summary>Cara menghitung dan keterbatasan data</summary>
        <ul style="margin: .5rem 0 0; padding-left: 1.1rem; display: grid; gap: .3rem">
          <li>Semua angka dihitung dari database dan berasal dari pembayaran simulasi, bukan transaksi uang sungguhan.</li>
          <li>Pendapatan tambahan = total sewa dikurangi komisi platform, pada booking yang pembayarannya tercatat dibayar.</li>
          <li>Pemanfaatan = unit-hari yang terpesan (dibayar/selesai) dibagi stok dikali hari pada jendela 60 hari.</li>
          <li>Penghematan = perkiraan harga beli dikurangi total sewa, hanya untuk sewa selesai pada aset yang harga belinya diisi pemilik.</li>
          <li>UMKM terlibat = pengguna berjenis UMKM yang memiliki aset aktif atau pernah bertransaksi.</li>
        </ul>
      </details>
    </template>
  </section>
</template>
