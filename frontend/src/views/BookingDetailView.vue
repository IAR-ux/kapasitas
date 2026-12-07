<script setup>
import { ref, computed, onBeforeUnmount } from "vue";
import { useRoute } from "vue-router";
import Badge from "../components/Badge.vue";
import BookingFlow from "../components/BookingFlow.vue";
import Icon from "../components/Icon.vue";
import ReasonDialog from "../components/ReasonDialog.vue";
import { api, pesanError } from "../lib/api.js";
import { useLoad } from "../lib/use.js";
import { STATUS, STATUS_BAYAR, rupiah, periode, tanggalJam, satuan } from "../lib/format.js";

const route = useRoute();
const peran = route.meta.role;
const dasar = { penyewa: "/penyewa", pemilik: "/pemilik", admin: "/admin" }[peran];
const id = route.params.id;
const d = useLoad(() => api(`/api/bookings/${id}`));
const b = computed(() => d.data.value);

const dialog = ref(null); // { kunci, judul, ... }
const busy = ref(false);
const galat = ref("");
const info = ref("");
const refund = ref("refunded");

const TANPA_ALASAN = {
  pay: ["pay", "Bayar sekarang (simulasi)"], accept: ["accept", "Terima booking"], confirm_return: ["confirm-return", "Konfirmasi aset dikembalikan"],
  confirm_completion: ["confirm-completion", "Konfirmasi sewa selesai"],
};
const DENGAN_ALASAN = {
  cancel: { judul: "Batalkan booking", url: "cancel", label: "Alasan pembatalan", tombol: "Batalkan booking", danger: true },
  request_cancel: { judul: "Ajukan pembatalan ke Admin", url: "request-cancel", label: "Alasan pembatalan", tombol: "Kirim permintaan", danger: true },
  reject: { judul: "Tolak booking", url: "reject", label: "Alasan penolakan", tombol: "Tolak booking", danger: true },
  admin_cancel: { judul: "Batalkan booking (Admin)", url: "admin:cancel", label: "Alasan pembatalan", tombol: "Batalkan booking", danger: true },
  admin_complete: { judul: "Selesaikan booking (Admin)", url: "admin:complete", label: "Catatan penyelesaian", tombol: "Tandai selesai" },
  dismiss_cancel_request: { judul: "Tolak permintaan pembatalan", url: "admin:dismiss-cancel-request", label: "Catatan untuk penyewa", tombol: "Tolak permintaan" },
};
const LABEL = { cancel: "Batalkan", request_cancel: "Ajukan pembatalan", reject: "Tolak", admin_cancel: "Batalkan (Admin)", admin_complete: "Selesaikan (Admin)", dismiss_cancel_request: "Tolak permintaan batal" };

async function jalankan(kunci, alasan) {
  busy.value = true; galat.value = ""; info.value = "";
  try {
    let url, body;
    if (TANPA_ALASAN[kunci]) url = `/api/bookings/${id}/${TANPA_ALASAN[kunci][0]}`;
    else {
      const c = DENGAN_ALASAN[kunci];
      const admin = c.url.startsWith("admin:");
      url = admin ? `/api/admin/bookings/${id}/${c.url.slice(6)}` : `/api/bookings/${id}/${c.url}`;
      body = kunci === "admin_complete" || kunci === "dismiss_cancel_request" ? { note: alasan } : { reason: alasan };
      if (kunci === "admin_cancel") body.refundStatus = refund.value;
    }
    const r = await api(url, { method: "POST", body });
    d.data.value = r.data; dialog.value = null; info.value = "Berhasil diperbarui.";
  } catch (e) { galat.value = pesanError(e); await d.muat(); } finally { busy.value = false; }
}

const sekarang = ref(Date.now());
const t = setInterval(() => (sekarang.value = Date.now()), 15000);
onBeforeUnmount(() => clearInterval(t));
const sisaMenit = computed(() => (b.value?.status === "Accepted" ? Math.max(0, Math.ceil((new Date(b.value.paymentDueAt) - sekarang.value) / 60000)) : null));
</script>
<template>
  <div class="stack-lg">
    <p v-if="d.error.value" class="alert alert-error" role="alert">{{ d.error.value }}</p>
    <div v-else-if="d.loading.value" class="skel" style="height: 300px" />
    <template v-else-if="b">
      <div class="page-head">
        <div><RouterLink :to="`${dasar}/booking`" class="small">← Daftar booking</RouterLink>
          <h2 style="margin-top: .4rem">Booking #{{ b.id }}</h2><p class="muted">{{ b.asset.title }}</p></div>
        <Badge :info="STATUS[b.status]" />
      </div>
      <p v-if="info" class="alert alert-ok" role="status">{{ info }}</p>
      <p v-if="galat" class="alert alert-error" role="alert">{{ galat }}</p>
      <p v-if="b.status === 'Accepted' && peran === 'penyewa'" class="todo"><span><b>Bayar sebelum {{ tanggalJam(b.paymentDueAt) }}</b><br /><span class="small">Sisa {{ sisaMenit }} menit. Lewat batas ini, booking dibatalkan otomatis.</span></span></p>
      <p v-if="b.cancelRequestedAt && b.status === 'Paid'" class="alert alert-info">Permintaan pembatalan diajukan {{ tanggalJam(b.cancelRequestedAt) }}: “{{ b.cancelRequestReason }}”. Menunggu keputusan Admin.</p>

      <div class="card card-pad"><BookingFlow :booking="b" /></div>

      <div class="book-grid">
        <div class="stack-lg">
          <div class="card card-pad stack"><h3>Rincian sewa</h3>
            <dl class="kv">
              <dt>Periode</dt><dd>{{ periode(b) }}</dd>
              <dt>Durasi</dt><dd>{{ b.duration }} {{ satuan(b.priceUnit) }}</dd>
              <dt>Jumlah unit</dt><dd>{{ b.quantity }}</dd>
              <dt>Lokasi</dt><dd>{{ b.asset.location }}<span v-if="b.asset.addressDetail" class="muted"> · {{ b.asset.addressDetail }}</span></dd>
              <dt v-if="b.notes">Catatan penyewa</dt><dd v-if="b.notes">{{ b.notes }}</dd>
            </dl>
          </div>
          <div class="card card-pad stack"><h3>Pihak terkait</h3>
            <dl class="kv">
              <dt>Penyewa</dt><dd>{{ b.renter.name }}<span v-if="b.renter.phone" class="muted"> · {{ b.renter.phone }}</span></dd>
              <dt>Pemilik aset</dt><dd>{{ b.provider.name }}<span v-if="b.provider.phone" class="muted"> · {{ b.provider.phone }}</span></dd>
            </dl>
            <p v-if="b.status === 'Pending'" class="hint">Nomor telepon terbuka setelah pemilik menyetujui booking.</p>
          </div>
          <div class="card card-pad stack"><h3>Catatan waktu</h3>
            <ul class="timeline">
              <li><b>Booking diajukan</b><div class="t">{{ tanggalJam(b.createdAt) }}</div></li>
              <li v-if="b.acceptedAt"><b>Disetujui pemilik</b><div class="t">{{ tanggalJam(b.acceptedAt) }}</div></li>
              <li v-if="b.paidAt"><b>Pembayaran simulasi diterima</b><div class="t">{{ tanggalJam(b.paidAt) }}</div></li>
              <li v-if="b.providerReturnedAt"><b>Pemilik mengonfirmasi aset kembali</b><div class="t">{{ tanggalJam(b.providerReturnedAt) }}</div></li>
              <li v-if="b.completedAt"><b>Sewa selesai</b><div class="t">{{ tanggalJam(b.completedAt) }}<span v-if="b.completionNote"> · {{ b.completionNote }}</span></div></li>
              <li v-if="b.cancelledAt"><b>Dibatalkan</b><div class="t">{{ tanggalJam(b.cancelledAt) }}</div></li>
            </ul>
          </div>
        </div>

        <aside class="card summary" aria-label="Ringkasan biaya">
          <div class="summary-img"><img v-if="b.asset.coverUrl" :src="b.asset.coverUrl" :alt="b.asset.title" /></div>
          <div class="card-pad stack">
            <RouterLink :to="`/aset/${b.asset.id}`" class="strong">{{ b.asset.title }}</RouterLink>
            <div class="stack" style="gap: .4rem">
              <div class="formula-row"><span>Harga satuan</span><span>{{ rupiah(b.unitPrice) }} / {{ satuan(b.priceUnit) }}</span></div>
              <div class="formula-row"><span>Durasi</span><span>× {{ b.duration }} {{ satuan(b.priceUnit) }}</span></div>
              <div class="formula-row"><span>Jumlah unit</span><span>× {{ b.quantity }}</span></div>
            </div>
            <div class="total-box"><div class="small muted">Total biaya</div><div class="quote-total">{{ rupiah(b.totalPrice) }}</div></div>
            <template v-if="b.commission">
              <div class="formula-row"><span>Komisi platform ({{ b.commission.rate }}%, simulasi)</span><span>− {{ rupiah(b.commission.amount) }}</span></div>
              <div class="formula-row"><span class="strong">Pendapatan bersih pemilik</span><span class="strong">{{ rupiah(b.commission.providerNet) }}</span></div>
            </template>
            <div class="formula-row"><span>Pembayaran</span><span><Badge v-if="b.payment" :info="STATUS_BAYAR[b.payment.status]" /><span v-else>Belum dibayar</span></span></div>
            <div v-if="b.payment && b.payment.refundStatus !== 'none'" class="formula-row"><span>Dana</span><span>{{ b.payment.refundStatus === "refunded" ? "Dikembalikan (simulasi)" : "Tidak dikembalikan" }}</span></div>
            <div v-if="b.allowedActions.length" class="stack" style="gap: .5rem; margin-top: .3rem">
              <template v-for="a in b.allowedActions" :key="a">
                <RouterLink v-if="a === 'review'" :to="`${dasar}/booking/${b.id}/ulasan`" class="btn btn-primary btn-block">Beri ulasan</RouterLink>
                <button v-else-if="TANPA_ALASAN[a]" class="btn btn-block" :class="a === 'pay' || a === 'accept' ? 'btn-primary' : 'btn-soft'" :disabled="busy" @click="jalankan(a)">{{ TANPA_ALASAN[a][1] }}</button>
                <button v-else class="btn btn-block" :class="DENGAN_ALASAN[a].danger ? 'btn-danger' : 'btn-soft'" :disabled="busy" @click="dialog = a">{{ LABEL[a] }}</button>
              </template>
            </div>
          </div>
        </aside>
      </div>
    </template>
    <ReasonDialog v-if="dialog" :title="DENGAN_ALASAN[dialog].judul" :label="DENGAN_ALASAN[dialog].label" :confirm-label="DENGAN_ALASAN[dialog].tombol" :danger="DENGAN_ALASAN[dialog].danger" :busy="busy" :error="galat" @cancel="dialog = null" @confirm="(t) => jalankan(dialog, t)">
      <div v-if="dialog === 'admin_cancel' && b.status === 'Paid'" class="field"><label for="rf">Pengembalian dana (simulasi)</label><select id="rf" v-model="refund" class="input"><option value="refunded">Dana dikembalikan</option><option value="not_refunded">Tanpa pengembalian</option></select></div>
    </ReasonDialog>
  </div>
</template>
