<script setup>
defineProps({ info: { type: Object, required: true } });
</script>
<template><span class="badge" :class="`tone-${info.tone}`">{{ info.label }}</span></template>
