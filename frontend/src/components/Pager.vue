<script setup>
const props = defineProps({ meta: Object });
const emit = defineEmits(["ke"]);
</script>
<template>
  <div v-if="meta && meta.totalPages > 1" class="pager">
    <button class="btn btn-ghost btn-sm" :disabled="meta.page <= 1" @click="emit('ke', meta.page - 1)">Sebelumnya</button>
    <span class="small muted">Halaman {{ meta.page }} dari {{ meta.totalPages }}</span>
    <button class="btn btn-ghost btn-sm" :disabled="meta.page >= meta.totalPages" @click="emit('ke', meta.page + 1)">Berikutnya</button>
  </div>
</template>
