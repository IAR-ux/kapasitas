<script setup>
import jalur from "../assets/brand/logo-path.txt?raw";

// Logo KAPASITAS: huruf K dengan cincin orbit. Vektor, jadi tajam di ukuran apa pun.
// tone: "biru" (latar terang) atau "putih" (latar gelap).
defineProps({ tone: { type: String, default: "biru" }, tanpaTeks: Boolean });
</script>
<template>
  <RouterLink to="/" class="logo" :class="{ putih: tone === 'putih' }" aria-label="KAPASITAS - beranda">
    <svg viewBox="0 0 859 579" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" :d="jalur" /></svg>
    <span v-if="!tanpaTeks" class="logo-text">KAPASITAS</span>
  </RouterLink>
</template>
