<script setup>
import Logo from "../components/Logo.vue";
import { reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { api, pesanError } from "../lib/api.js";
import { isiSesi } from "../lib/session.js";

const router = useRouter();
const f = reactive({ fullName: "", email: "", phone: "", userType: "individu", password: "", ulang: "" });
const busy = ref(false);
const error = ref("");

async function daftar() {
  error.value = "";
  if (f.password !== f.ulang) { error.value = "Konfirmasi kata sandi tidak sama."; return; }
  busy.value = true;
  try {
    const { data } = await api("/api/auth/register", { method: "POST", auth: false, body: { fullName: f.fullName, email: f.email, phone: f.phone, userType: f.userType, password: f.password } });
    isiSesi(data);
    router.push("/penyewa");
  } catch (e) { error.value = pesanError(e); } finally { busy.value = false; }
}
</script>
<template>
  <div class="auth-wrap">
    <form class="card auth-card stack" @submit.prevent="daftar">
      <div class="auth-logo"><Logo tone="biru" /></div>
      <div class="stack" style="gap: .3rem"><h2>Buat akun</h2><p class="muted">Satu akun untuk menyewa sekaligus menyewakan aset.</p></div>
      <p v-if="error" class="alert alert-error" role="alert">{{ error }}</p>
      <div class="field"><label for="n">Nama lengkap</label><input id="n" v-model="f.fullName" class="input" autocomplete="name" required minlength="2" maxlength="100" /></div>
      <div class="field"><label for="e">Email</label><input id="e" v-model="f.email" type="email" class="input" autocomplete="email" required /></div>
      <div class="field"><label for="t">Nomor telepon</label><input id="t" v-model="f.phone" type="tel" class="input" autocomplete="tel" placeholder="08xxxxxxxxxx" required /></div>
      <div class="field"><label for="jp">Saya mendaftar sebagai</label><select id="jp" v-model="f.userType" class="input"><option value="individu">Individu</option><option value="umkm">Pemilik UMKM</option><option value="pelaku_usaha">Pelaku usaha</option></select><span class="hint">Dipakai untuk statistik dampak platform (simulasi), tidak memengaruhi hak akses.</span></div>
      <div class="field"><label for="p">Kata sandi</label><input id="p" v-model="f.password" type="password" class="input" autocomplete="new-password" required minlength="8" maxlength="72" /><span class="hint">Minimal 8 karakter, kombinasi huruf dan angka.</span></div>
      <div class="field"><label for="u">Ulangi kata sandi</label><input id="u" v-model="f.ulang" type="password" class="input" autocomplete="new-password" required /></div>
      <button class="btn btn-primary btn-block" :disabled="busy">{{ busy ? "Memproses..." : "Daftar" }}</button>
      <p class="center muted small">Sudah punya akun? <RouterLink to="/masuk">Masuk</RouterLink></p>
    </form>
  </div>
</template>
