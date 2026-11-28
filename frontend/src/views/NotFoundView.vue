<script setup>
import Scene from "../components/Scene.vue";
</script>
<template>
  <div class="container section">
    <div class="card" style="overflow: hidden; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: stretch">
      <div class="stack" style="padding: clamp(1.5rem, 5vw, 3rem); justify-content: center">
        <span class="badge tone-blue" style="align-self: flex-start">Kesalahan 404</span>
        <h2>Halaman tidak ditemukan</h2>
        <p class="muted">Alamat yang kamu buka tidak tersedia atau sudah dipindahkan.</p>
        <div class="row"><RouterLink to="/" class="btn btn-primary">Ke beranda</RouterLink><RouterLink to="/aset" class="btn btn-ghost">Jelajahi aset</RouterLink></div>
      </div>
      <div style="position: relative; min-height: 240px"><Scene name="press" style="position: absolute; inset: 0" /></div>
    </div>
  </div>
</template>
