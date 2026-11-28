<script setup>
import { computed } from "vue";
import { useRoute } from "vue-router";
import Icon from "./Icon.vue";

const route = useRoute();
const peran = computed(() => route.meta.role);
const MENU = {
  penyewa: [["/penyewa", "grid", "Ringkasan"], ["/penyewa/booking", "calendar", "Booking Saya"], ["/penyewa/transaksi", "wallet", "Transaksi"], ["/penyewa/profil", "user", "Profil"]],
  pemilik: [["/pemilik", "grid", "Ringkasan"], ["/pemilik/aset", "box", "Aset Saya"], ["/pemilik/booking", "calendar", "Booking Masuk"], ["/pemilik/transaksi", "wallet", "Transaksi"], ["/pemilik/profil", "user", "Profil"]],
  admin: [["/admin", "grid", "Dashboard"], ["/admin/pengguna", "users", "Pengguna"], ["/admin/aset", "box", "Aset"], ["/admin/kategori", "tag", "Kategori"], ["/admin/booking", "calendar", "Booking"], ["/admin/transaksi", "wallet", "Transaksi"], ["/admin/log", "list", "Log Aktivitas"]],
};
const exact = (p) => ["/penyewa", "/pemilik", "/admin"].includes(p);
const aktif = (to) => (exact(to) ? route.path === to : route.path === to || route.path.startsWith(`${to}/`));
</script>
<template>
  <div class="shell">
    <aside class="side" aria-label="Menu dashboard">
      <div v-if="peran !== 'admin'" class="mode-switch">
        <RouterLink to="/penyewa">Penyewa</RouterLink>
        <RouterLink to="/pemilik">Pemilik Aset</RouterLink>
      </div>
      <h4>{{ peran === "admin" ? "ADMINISTRASI" : peran === "pemilik" ? "MENYEWAKAN" : "MENYEWA" }}</h4>
      <RouterLink v-for="[to, ikon, nama] in MENU[peran]" :key="to" :to="to" :class="{ aktif: aktif(to) }">
        <Icon :name="ikon" :size="18" /> {{ nama }}
      </RouterLink>
    </aside>
    <main class="main"><RouterView :key="$route.fullPath" /></main>
  </div>
</template>
