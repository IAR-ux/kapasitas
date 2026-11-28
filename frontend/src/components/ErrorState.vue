<script setup>
import Icon from "./Icon.vue";
defineProps({ pesan: String, judul: { type: String, default: "Data belum dapat dimuat" } });
const emit = defineEmits(["ulang"]);
</script>
<template>
  <div class="empty error-state" role="alert">
    <span class="ico ico-red"><Icon name="x" :size="24" /></span>
    <h3>{{ judul }}</h3>
    <p>{{ pesan }}</p>
    <button class="btn btn-primary" style="margin-top: .6rem" @click="emit('ulang')">Coba lagi</button>
  </div>
</template>
