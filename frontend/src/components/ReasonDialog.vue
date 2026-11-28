<script setup>
import { ref } from "vue";
const props = defineProps({
  title: String, label: { type: String, default: "Alasan" }, confirmLabel: { type: String, default: "Konfirmasi" },
  danger: Boolean, minLength: { type: Number, default: 3 }, busy: Boolean, error: String, children: Boolean,
});
const emit = defineEmits(["confirm", "cancel"]);
const teks = ref("");
</script>
<template>
  <div class="modal-bg" @keydown.esc="emit('cancel')" @click.self="emit('cancel')">
    <div class="modal stack" role="dialog" aria-modal="true" :aria-label="title">
      <h3>{{ title }}</h3>
      <slot />
      <div class="field">
        <label for="alasan">{{ label }}</label>
        <textarea id="alasan" v-model="teks" class="input" maxlength="300" autofocus />
        <span class="hint">{{ teks.trim().length }}/300 karakter (minimal {{ minLength }})</span>
      </div>
      <p v-if="error" class="alert alert-error" role="alert">{{ error }}</p>
      <div class="row" style="justify-content: flex-end">
        <button class="btn btn-ghost" @click="emit('cancel')">Batal</button>
        <button class="btn" :class="danger ? 'btn-danger' : 'btn-primary'" :disabled="busy || teks.trim().length < minLength" @click="emit('confirm', teks.trim())">{{ busy ? "Memproses..." : confirmLabel }}</button>
      </div>
    </div>
  </div>
</template>
