<script setup>
import { INFO_KELAS, TIM, inisial } from "../lib/tim.js";
</script>

<template>
  <main class="container stack-lg" style="padding-block: 2.5rem">
    <div class="stack" style="gap: .4rem">
      <h1>Profil Tim</h1>
      <p class="muted">KAPASITAS™ dibangun oleh {{ INFO_KELAS.kelompok }} sebagai Proyek Akhir mata kuliah {{ INFO_KELAS.matkul }}, kelas {{ INFO_KELAS.kelas }}.</p>
    </div>

    <div class="team-grid">
      <article v-for="m in TIM" :key="m.nim" class="card card-pad stack">
        <div class="stack" style="gap: .65rem; align-items: flex-start">
          <span class="team-avatar" aria-hidden="true">{{ inisial(m.nama) }}</span>
          <div class="stack" style="gap: .1rem">
            <h3>{{ m.nama }}</h3>
            <span class="muted small">NIM {{ m.nim }}</span>
          </div>
        </div>

        <div>
          <span class="badge tone-blue">{{ m.peran }}</span>
        </div>

        <ul class="team-list">
          <li v-for="k in m.kontribusi" :key="k">{{ k }}</li>
        </ul>

        <a :href="`https://github.com/${m.github}`" target="_blank" rel="noopener noreferrer" class="small strong">GitHub: {{ m.github }}</a>
      </article>
    </div>

    <p class="muted small">{{ INFO_KELAS.prodi }}, {{ INFO_KELAS.tahun }}.</p>
  </main>
</template>

<style scoped>
.team-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1rem;
}

.team-avatar {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--blue-600, #1d4ed8);
  color: #fff;
  font-weight: 700;
  font-size: 1.05rem;
  flex: none;
}

.team-list {
  margin: 0;
  padding-left: 1.1rem;
  display: grid;
  gap: .35rem;
  color: var(--ink-2, inherit);
}
</style>
