<script setup>
import { reactive, ref } from "vue";
import { api, pesanError } from "../lib/api.js";
import { session, perbaruiUser, isiSesi } from "../lib/session.js";

const f = reactive({ fullName: session.user?.fullName ?? "", phone: session.user?.phone ?? "", address: session.user?.address ?? "" });
const pw = reactive({ currentPassword: "", newPassword: "" });
const pesan = ref(""); const galat = ref(""); const pesanPw = ref(""); const galatPw = ref(""); const busy = ref(false);

async function simpan() {
  busy.value = true; pesan.value = ""; galat.value = "";
  try { perbaruiUser((await api("/api/auth/me", { method: "PUT", body: { fullName: f.fullName, phone: f.phone, address: f.address.trim() || undefined } })).data); pesan.value = "Profil disimpan."; }
  catch (e) { galat.value = pesanError(e); } finally { busy.value = false; }
}
async function gantiPw() {
  busy.value = true; pesanPw.value = ""; galatPw.value = "";
  try { isiSesi((await api("/api/auth/password", { method: "PUT", body: { ...pw } })).data); pw.currentPassword = pw.newPassword = ""; pesanPw.value = "Kata sandi diganti. Sesi di perangkat lain telah dikeluarkan."; }
  catch (e) { galatPw.value = pesanError(e); } finally { busy.value = false; }
}
</script>
<template>
  <div class="stack-lg" style="max-width: 640px">
    <h2>Profil</h2>
    <form class="card card-pad stack" @submit.prevent="simpan">
      <div class="field"><label for="em">Email</label><input id="em" class="input" :value="session.user?.email" disabled /><span class="hint">Email tidak dapat diubah.</span></div>
      <div class="field"><label for="nm">Nama lengkap</label><input id="nm" v-model="f.fullName" class="input" required minlength="2" maxlength="100" /></div>
      <div class="field"><label for="tl">Nomor telepon</label><input id="tl" v-model="f.phone" type="tel" class="input" required /></div>
      <div class="field"><label for="al">Alamat</label><textarea id="al" v-model="f.address" class="input" style="min-height: 80px" maxlength="300" /></div>
      <p v-if="pesan" class="alert alert-ok" role="status">{{ pesan }}</p><p v-if="galat" class="alert alert-error" role="alert">{{ galat }}</p>
      <button class="btn btn-primary" style="align-self: flex-start" :disabled="busy">Simpan profil</button>
    </form>
    <form class="card card-pad stack" @submit.prevent="gantiPw">
      <h3>Ganti kata sandi</h3>
      <div class="field"><label for="p1">Kata sandi saat ini</label><input id="p1" v-model="pw.currentPassword" type="password" class="input" autocomplete="current-password" required /></div>
      <div class="field"><label for="p2">Kata sandi baru</label><input id="p2" v-model="pw.newPassword" type="password" class="input" autocomplete="new-password" required minlength="8" maxlength="72" /></div>
      <p v-if="pesanPw" class="alert alert-ok" role="status">{{ pesanPw }}</p><p v-if="galatPw" class="alert alert-error" role="alert">{{ galatPw }}</p>
      <button class="btn btn-soft" style="align-self: flex-start" :disabled="busy">Ganti kata sandi</button>
    </form>
  </div>
</template>
