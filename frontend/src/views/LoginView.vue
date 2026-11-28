<script setup>
import Logo from "../components/Logo.vue";
import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { api, pesanError } from "../lib/api.js";
import { isiSesi, session } from "../lib/session.js";

const route = useRoute();
const router = useRouter();
const email = ref("");
const password = ref("");
const busy = ref(false);
const error = ref("");

async function masuk() {
  busy.value = true; error.value = "";
  try {
    const { data } = await api("/api/auth/login", { method: "POST", body: { email: email.value, password: password.value }, auth: false });
    isiSesi(data);
    const lanjut = typeof route.query.lanjut === "string" && route.query.lanjut.startsWith("/") ? route.query.lanjut : null;
    router.push(lanjut ?? (data.user.role === "admin" ? "/admin" : "/penyewa"));
  } catch (e) { error.value = pesanError(e); } finally { busy.value = false; }
}
</script>
<template>
  <div class="auth-wrap">
    <form class="card auth-card stack" @submit.prevent="masuk">
      <div class="auth-logo"><Logo tone="biru" /></div>
      <div class="stack" style="gap: .3rem"><h2>Masuk</h2><p class="muted">Selamat datang kembali di KAPASITAS.</p></div>
      <p v-if="session.pesan" class="alert alert-info" role="status">{{ session.pesan }}</p>
      <p v-if="error" class="alert alert-error" role="alert">{{ error }}</p>
      <div class="field"><label for="email">Email</label><input id="email" v-model="email" type="email" class="input" autocomplete="email" required /></div>
      <div class="field"><label for="pw">Kata sandi</label><input id="pw" v-model="password" type="password" class="input" autocomplete="current-password" required /></div>
      <button class="btn btn-primary btn-block" :disabled="busy">{{ busy ? "Memproses..." : "Masuk" }}</button>
      <p class="center muted small">Belum punya akun? <RouterLink to="/daftar">Daftar gratis</RouterLink></p>
    </form>
  </div>
</template>
