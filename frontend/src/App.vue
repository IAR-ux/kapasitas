<script setup>
import TopBar from "./components/TopBar.vue";
import Logo from "./components/Logo.vue";
import { daftarKategori } from "./lib/kategori.js";
</script>
<template>
  <a href="#isi" class="sr">Lewati ke konten</a>
  <TopBar />
  <div id="isi"><RouterView /></div>
  <footer v-if="$route.meta.footer" class="footer">
    <div class="container stack-lg">
      <div class="footer-grid">
        <div class="stack" style="gap: .6rem"><Logo /><p class="muted small" style="max-width: 22rem">Marketplace penyewaan aset produktif untuk UMKM dan pelaku usaha. Gunakan aset yang kamu butuhkan, sewakan aset yang kamu miliki.</p></div>
        <div><h4>Jelajahi</h4><RouterLink to="/aset">Semua aset</RouterLink><RouterLink v-for="k in daftarKategori" :key="k.slug" :to="`/kategori/${k.slug}`">{{ k.short }}</RouterLink></div>
        <div><h4>Akun</h4><RouterLink to="/daftar">Daftar</RouterLink><RouterLink to="/masuk">Masuk</RouterLink><RouterLink to="/pemilik/aset/baru">Sewakan aset</RouterLink></div>
      </div>
      <p class="muted small">KAPASITAS™ · <RouterLink to="/tim">Profil Tim</RouterLink></p>
    </div>
  </footer>
</template>
