<script setup>
import { computed } from "vue";
import { scene, KATEGORI_PALET, KATEGORI_SCENE } from "../assets/illustrations/scenes.js";

// Ilustrasi merek. Pakai `name` langsung, atau `kategori` (slug) untuk memilih adegan + warna otomatis.
const props = defineProps({ name: String, kategori: String, palet: String });
const adegan = computed(() => props.name ?? KATEGORI_SCENE[props.kategori] ?? "press");
const warna = computed(() => props.palet ?? KATEGORI_PALET[props.kategori] ?? "produksi");
const isi = computed(() => scene(adegan.value, warna.value));
</script>
<template>
  <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="true" class="scene" v-html="isi" />
</template>
