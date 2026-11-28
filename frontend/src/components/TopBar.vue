<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from "vue";
import { useRoute, useRouter } from "vue-router";
import Logo from "./Logo.vue";
import Icon from "./Icon.vue";
import { session, isLogin, isAdmin, hapusSesi } from "../lib/session.js";
import { api } from "../lib/api.js";
import { daftarKategori, muatKategori } from "../lib/kategori.js";

const router = useRouter();
const route = useRoute();
const buka = ref(false);       // menu mobile
const menuKat = ref(false);    // dropdown kategori
const tergulir = ref(false);
const akar = ref(null);
const rumah = computed(() => (isAdmin.value ? "/admin" : "/penyewa"));

async function keluar() {
  try { await api("/api/auth/logout-all", { method: "POST" }); } catch { /* sesi lokal tetap dihapus */ }
  buka.value = false;
  await router.push("/"); // pindah halaman dulu, baru sesi dihapus (hindari render data null)
  hapusSesi();
}
const tutup = () => { buka.value = false; menuKat.value = false; };
const klikLuar = (e) => { if (akar.value && !akar.value.contains(e.target)) tutup(); };
const tombol = (e) => { if (e.key === "Escape") tutup(); };
const gulir = () => { tergulir.value = window.scrollY > 6; };
onMounted(() => { muatKategori(); document.addEventListener("click", klikLuar); document.addEventListener("keydown", tombol); window.addEventListener("scroll", gulir, { passive: true }); gulir(); });
onBeforeUnmount(() => { document.removeEventListener("click", klikLuar); document.removeEventListener("keydown", tombol); window.removeEventListener("scroll", gulir); });
watch(() => route.fullPath, tutup);
</script>
<template>
  <header ref="akar" class="topbar" :class="{ tergulir }">
    <div class="container topbar-in">
      <Logo />
      <button class="btn btn-ghost btn-sm menu-btn" :aria-expanded="buka" aria-controls="nav-utama" aria-label="Menu" @click.stop="buka = !buka"><Icon :name="buka ? 'x' : 'menu'" :size="20" /></button>
      <nav id="nav-utama" class="nav collapsible" :class="{ open: buka }" style="margin-left: auto" aria-label="Navigasi utama">
        <RouterLink to="/aset">Jelajahi Aset</RouterLink>
        <div class="dropdown" :class="{ open: menuKat }">
          <button class="dd-btn" type="button" :aria-expanded="menuKat" aria-haspopup="true" @click.stop="menuKat = !menuKat">Kategori <span class="caret" aria-hidden="true">▾</span></button>
          <div class="dd-menu" role="menu">
            <RouterLink v-for="k in daftarKategori" :key="k.slug" :to="`/kategori/${k.slug}`" role="menuitem"><Icon :name="k.icon ?? 'box'" :size="18" /><span>{{ k.name }}<small v-if="k.assetCount !== undefined">{{ k.assetCount }} aset</small></span></RouterLink>
          </div>
        </div>
        <template v-if="isLogin">
          <RouterLink v-if="!isAdmin" to="/pemilik/aset/baru">Sewakan Aset</RouterLink>
          <RouterLink :to="rumah">{{ isAdmin ? "Panel Admin" : "Dashboard" }}</RouterLink>
          <button class="btn btn-ghost btn-sm" @click.stop="keluar"><span class="avatar" aria-hidden="true">{{ session.user.fullName[0] }}</span> Keluar</button>
        </template>
        <template v-else>
          <RouterLink to="/masuk">Masuk</RouterLink>
          <RouterLink to="/daftar" class="btn btn-primary btn-sm" style="color: #fff">Daftar</RouterLink>
        </template>
      </nav>
    </div>
  </header>
</template>
