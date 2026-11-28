<script setup>
import { computed } from "vue";
const props = defineProps({ judul: String, urutan: Array, data: Object });
const baris = computed(() => props.urutan.map(([k, label, tone]) => ({ k, label, tone, n: props.data?.[k] ?? 0 })));
const total = computed(() => baris.value.reduce((a, b) => a + b.n, 0));
</script>
<template>
  <div class="card card-pad stack">
    <div class="row between"><h3>{{ judul }}</h3><span class="muted small">{{ total }} booking</span></div>
    <div v-if="total" class="statbar" role="img" :aria-label="baris.map((b) => `${b.label}: ${b.n}`).join(', ')">
      <span v-for="b in baris.filter((x) => x.n)" :key="b.k" :class="`seg seg-${b.tone}`" :style="{ flexGrow: b.n }" :title="`${b.label}: ${b.n}`" />
    </div>
    <p v-else class="muted small">Belum ada booking.</p>
    <ul class="legend"><li v-for="b in baris" :key="b.k"><i :class="`seg-${b.tone}`" /> {{ b.label }} <b>{{ b.n }}</b></li></ul>
  </div>
</template>
