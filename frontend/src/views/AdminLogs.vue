<script setup>
import { useRoute, useRouter } from "vue-router";
import Pager from "../components/Pager.vue";
import { api } from "../lib/api.js";
import { useLoad } from "../lib/use.js";
import { tanggalJam, AKSI_LOG } from "../lib/format.js";

const route = useRoute(); const router = useRouter();
const d = useLoad(() => api("/api/admin/logs", { query: { page: route.query.page ?? 1 } }), () => route.fullPath);
const ringkas = (o) => Object.entries(o ?? {}).filter(([, v]) => v !== null && v !== "").map(([k, v]) => `${k}: ${v}`).join(" · ");
</script>
<template>
  <div class="stack-lg">
    <div><h2>Log Aktivitas Admin</h2><p class="muted">Jejak tindakan penting yang dilakukan Admin.</p></div>
    <p v-if="d.error.value" class="alert alert-error" role="alert">{{ d.error.value }}</p>
    <div v-else-if="d.loading.value" class="skel" style="height: 220px" />
    <div v-else class="card">
      <div v-if="!d.data.value.length" class="empty"><p>Belum ada aktivitas tercatat.</p></div>
      <div v-else class="table-wrap"><table v-rt class="rt"><thead><tr><th>Waktu</th><th>Admin</th><th>Tindakan</th><th>Target</th><th>Detail</th></tr></thead>
        <tbody><tr v-for="l in d.data.value" :key="l.id"><td class="nowrap">{{ tanggalJam(l.createdAt) }}</td><td>{{ l.adminName }}</td><td class="strong">{{ AKSI_LOG[l.action] ?? l.action }}</td><td>{{ l.targetType }} #{{ l.targetId }}</td><td class="muted small">{{ ringkas(l.details) }}</td></tr></tbody></table></div>
      <Pager :meta="d.meta.value" @ke="(p) => router.push({ path: route.path, query: { page: p } })" />
    </div>
  </div>
</template>
