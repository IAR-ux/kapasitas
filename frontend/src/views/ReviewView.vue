<script setup>
import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { api, pesanError } from "../lib/api.js";
import { useLoad } from "../lib/use.js";

const route = useRoute();
const router = useRouter();
const id = route.params.id;
const d = useLoad(() => api(`/api/bookings/${id}`));
const rating = ref(0);
const comment = ref("");
const busy = ref(false);
const error = ref("");

async function kirim() {
  busy.value = true; error.value = "";
  try {
    await api(`/api/bookings/${id}/review`, { method: "POST", body: { rating: rating.value, comment: comment.value.trim() || undefined } });
    router.push(`/penyewa/booking/${id}`);
  } catch (e) { error.value = pesanError(e); } finally { busy.value = false; }
}
</script>
<template>
  <div class="stack-lg" style="max-width: 560px">
    <RouterLink :to="`/penyewa/booking/${id}`" class="small">← Kembali ke booking</RouterLink>
    <h2>Beri ulasan</h2>
    <p v-if="d.error.value" class="alert alert-error" role="alert">{{ d.error.value }}</p>
    <p v-else-if="d.data.value && !d.data.value.allowedActions.includes('review')" class="alert alert-info">Ulasan hanya dapat diberikan sekali, setelah booking berstatus Selesai.</p>
    <form v-else-if="d.data.value" class="card card-pad stack" @submit.prevent="kirim">
      <p>Bagaimana pengalaman Anda menyewa <b>{{ d.data.value.asset.title }}</b>?</p>
      <div class="rating" role="radiogroup" aria-label="Rating"><button v-for="n in 5" :key="n" type="button" :class="{ on: n <= rating }" :aria-label="`${n} bintang`" :aria-checked="n === rating" role="radio" @click="rating = n">★</button></div>
      <div class="field"><label for="k">Komentar (opsional)</label><textarea id="k" v-model="comment" class="input" maxlength="1000" /></div>
      <p v-if="error" class="alert alert-error" role="alert">{{ error }}</p>
      <button class="btn btn-primary" :disabled="busy || !rating">{{ busy ? "Mengirim..." : "Kirim ulasan" }}</button>
    </form>
  </div>
</template>
