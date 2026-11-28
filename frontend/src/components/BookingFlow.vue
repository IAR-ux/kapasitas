<script setup>
import { computed } from "vue";
import Icon from "./Icon.vue";
import { tanggalJam } from "../lib/format.js";

const props = defineProps({ booking: { type: Object, required: true } });
const LANGKAH = [
  ["Pending", "Diajukan", "createdAt"], ["Accepted", "Disetujui pemilik", "acceptedAt"],
  ["Paid", "Dibayar", "paidAt"], ["Completed", "Selesai", "completedAt"],
];
const posisi = computed(() => LANGKAH.findIndex(([k]) => k === props.booking.status));
const berhenti = computed(() => ["Rejected", "Cancelled"].includes(props.booking.status));
const NAMA = { renter: "penyewa", admin: "Admin", system: "sistem" };
const langkah = computed(() => LANGKAH.map(([k, label, kolom], i) => ({
  label, waktu: props.booking[kolom], state: props.booking.status === "Completed" || i < posisi.value ? "done" : i === posisi.value ? "now" : "next",
})));
const petunjuk = computed(() => ({
  Pending: "Menunggu keputusan pemilik aset.",
  Accepted: "Menunggu pembayaran dari penyewa.",
  Paid: props.booking.providerReturnedAt ? "Aset sudah dikembalikan. Menunggu konfirmasi penyewa." : "Sewa berjalan. Menunggu aset dikembalikan.",
}[props.booking.status] ?? ""));
</script>
<template>
  <div v-if="berhenti" class="stopped" :class="{ red: booking.status === 'Rejected' }" role="status">
    <Icon name="x" :size="22" />
    <div>
      <b>{{ booking.status === "Rejected" ? "Booking ditolak pemilik" : `Booking dibatalkan oleh ${NAMA[booking.cancelledBy] ?? "pihak terkait"}` }}</b>
      <div class="small">{{ booking.status === "Rejected" ? booking.rejectReason : booking.cancelReason }}</div>
    </div>
  </div>
  <div v-else class="stack">
    <ol class="flow" aria-label="Tahap booking">
      <li v-for="(l, i) in langkah" :key="i" :class="l.state" :aria-current="l.state === 'now' ? 'step' : undefined">
        <span class="dot"><Icon v-if="l.state === 'done'" name="check" :size="16" /><template v-else>{{ i + 1 }}</template></span>
        <b>{{ l.label }}</b><span>{{ l.waktu ? tanggalJam(l.waktu) : "" }}</span>
      </li>
    </ol>
    <p v-if="petunjuk" class="small muted">{{ petunjuk }}</p>
  </div>
</template>
