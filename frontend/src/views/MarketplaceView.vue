<script setup>
import { reactive, watch, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import AssetCard from "../components/AssetCard.vue";
import Pager from "../components/Pager.vue";
import Icon from "../components/Icon.vue";
import Scene from "../components/Scene.vue";
import ErrorState from "../components/ErrorState.vue";
import { api } from "../lib/api.js";
import { useLoad } from "../lib/use.js";
import { isLogin } from "../lib/session.js";
import { daftarKategori } from "../lib/kategori.js";

const route = useRoute();
const router = useRouter();
const f = reactive({ q: "", category: "", location: "", minPrice: "", maxPrice: "", priceUnit: "", sort: "newest" });
const dariUrl = () => {
  const q = route.query;
  Object.assign(f, { q: q.q ?? "", category: route.params.slug ?? q.category ?? "", location: q.location ?? "", minPrice: q.minPrice ?? "", maxPrice: q.maxPrice ?? "", priceUnit: q.priceUnit ?? "", sort: q.sort ?? "newest" });
};
dariUrl();
watch(() => route.fullPath, dariUrl);

const kategori = useLoad(() => api("/api/categories", { auth: false }));
const hasil = useLoad(() => api("/api/assets", { auth: false, query: { ...f, limit: 12, page: route.query.page ?? 1 } }), () => route.fullPath);
const saran = useLoad(() => api("/api/assets", { auth: false, query: { limit: 4, sort: "newest" } }));

const slug = computed(() => route.params.slug ?? "");
const daftarKat = computed(() => kategori.data.value ?? daftarKategori.value);
const kat = computed(() => (slug.value ? kategori.data.value?.find((k) => k.slug === slug.value) : null));
const slugAsing = computed(() => !!slug.value && !!kategori.data.value && !kat.value);
const judul = computed(() => kat.value?.name ?? "Semua aset");
const kosong = computed(() => !hasil.loading.value && !hasil.error.value && !hasil.data.value?.length);
const adaFilter = computed(() => !!(f.q || f.location || f.minPrice || f.maxPrice || f.priceUnit));
const lanjutan = computed(() => [f.location, f.minPrice, f.maxPrice, f.priceUnit].filter(Boolean).length);

function terapkan() {
  const query = Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== "" && k !== "category" && !(k === "sort" && v === "newest")));
  router.push(f.category ? { path: `/kategori/${f.category}`, query } : { path: "/aset", query });
}
const reset = () => router.push(slug.value ? `/kategori/${slug.value}` : "/aset");
const pilih = (s) => { f.category = s; terapkan(); };
const ke = (page) => router.push({ path: route.path, query: { ...route.query, page } });
const keHasil = () => document.getElementById("hasil")?.scrollIntoView({ behavior: "smooth", block: "start" });
</script>
<template>
  <div class="container section stack-lg">
    <!-- Kepala halaman kategori: ilustrasi, deskripsi, jumlah aset, kota -->
    <section v-if="kat" class="cat-banner" :class="`pal-${kat.slug}`">
      <div class="cat-banner-copy stack">
        <nav class="crumbs" aria-label="Breadcrumb"><RouterLink to="/">Beranda</RouterLink><span aria-hidden="true">/</span><RouterLink to="/aset">Semua aset</RouterLink><span aria-hidden="true">/</span><span aria-current="page">{{ kat.name }}</span></nav>
        <h1>{{ kat.name }}</h1>
        <p class="lead">{{ kat.description }}</p>
        <div class="row">
          <span class="badge tone-blue">{{ kat.assetCount }} aset tersedia</span>
          <span v-if="kat.cities?.length" class="badge tone-gray"><Icon name="pin" :size="13" />&nbsp;{{ kat.cities.join(", ") }}</span>
          <span class="badge tone-gray">{{ kat.allowsHourly ? "Harga per jam atau per hari" : "Harga per hari" }}</span>
        </div>
        <div class="row">
          <button class="btn btn-primary" type="button" @click="keHasil">Lihat aset</button>
          <RouterLink :to="isLogin ? `/pemilik/aset/baru?kategori=${kat.id}` : '/daftar'" class="btn btn-ghost">Sewakan aset di kategori ini</RouterLink>
        </div>
      </div>
      <div class="cat-banner-art"><Scene :kategori="kat.slug" /></div>
    </section>
    <div v-else class="page-head"><div><h1 style="font-size: 2.2rem">{{ judul }}</h1><p class="muted">Peralatan dan fasilitas usaha untuk disewa sesuai kebutuhanmu.</p></div></div>

    <ErrorState v-if="kategori.error.value && !kategori.data.value" :pesan="kategori.error.value" judul="Kategori belum dapat dimuat" @ulang="() => { kategori.muat(); hasil.muat(); }" />
    <div v-else-if="slugAsing" class="empty"><span class="ico"><Icon name="search" :size="24" /></span><h3>Kategori tidak ditemukan</h3><p>Pilih salah satu kategori yang tersedia di bawah ini.</p></div>

    <form v-if="!slugAsing" id="hasil" class="stack" @submit.prevent="terapkan">
      <div class="finder">
        <div class="searchbar" role="search"><label class="sr" for="fq">Cari aset</label><input id="fq" v-model="f.q" :placeholder="kat ? `Cari di ${kat.name}` : 'Cari nama atau deskripsi aset'" maxlength="100" /><button class="btn btn-primary" type="submit"><Icon name="search" :size="18" /> Cari</button></div>
        <div class="field"><label class="sr" for="fs">Urutkan</label>
          <select id="fs" v-model="f.sort" class="input" style="border-radius: 999px; height: 100%" @change="terapkan"><option value="newest">Terbaru</option><option value="price_asc">Harga terendah</option><option value="price_desc">Harga tertinggi</option><option value="rating">Rating tertinggi</option></select></div>
      </div>
    </form>
    <div class="chips" role="group" aria-label="Kategori">
      <button type="button" class="chip" :class="{ on: !f.category }" :aria-pressed="!f.category" @click="pilih('')">Semua</button>
      <button v-for="k in daftarKat" :key="k.slug" type="button" class="chip" :class="{ on: f.category === k.slug }" :aria-pressed="f.category === k.slug" @click="pilih(k.slug)">{{ k.short ?? k.name }}<span v-if="k.assetCount !== undefined" class="chip-n">{{ k.assetCount }}</span></button>
    </div>
    <details v-if="!slugAsing" class="adv" :open="lanjutan > 0">
      <summary>Filter lanjutan<span v-if="lanjutan" class="badge tone-blue" style="margin-left: .6rem">{{ lanjutan }} aktif</span></summary>
      <form class="adv-body" @submit.prevent="terapkan">
        <div class="field"><label for="fl">Lokasi</label><input id="fl" v-model="f.location" class="input" placeholder="Nama kota" maxlength="100" /></div>
        <div class="field"><label for="fu">Jenis harga</label><select id="fu" v-model="f.priceUnit" class="input"><option value="">Semua</option><option value="day">Per hari</option><option value="hour">Per jam</option></select></div>
        <div class="field"><label for="fmin">Harga minimum (Rp)</label><input id="fmin" v-model="f.minPrice" class="input" inputmode="numeric" pattern="[0-9]*" placeholder="0" /></div>
        <div class="field"><label for="fmax">Harga maksimum (Rp)</label><input id="fmax" v-model="f.maxPrice" class="input" inputmode="numeric" pattern="[0-9]*" placeholder="Tanpa batas" /></div>
        <div class="row" style="flex-wrap: nowrap"><button class="btn btn-soft" type="submit">Terapkan</button><button class="btn btn-ghost" type="button" @click="reset">Reset</button></div>
      </form>
    </details>

    <template v-if="!slugAsing">
      <ErrorState v-if="hasil.error.value" :pesan="hasil.error.value" judul="Aset belum dapat dimuat" @ulang="hasil.muat" />
      <div v-else-if="hasil.loading.value" class="grid-assets"><div v-for="n in 8" :key="n" class="skel" style="height: 290px" /></div>
      <template v-else>
        <p v-if="hasil.data.value?.length" class="muted small">{{ hasil.meta.value?.total }} aset ditemukan<template v-if="kat"> di {{ kat.name }}</template></p>
        <div v-if="hasil.data.value?.length" class="grid-assets"><AssetCard v-for="a in hasil.data.value" :key="a.id" :asset="a" /></div>
        <div v-else class="empty">
          <span class="ico"><Icon name="search" :size="24" /></span>
          <h3>{{ adaFilter ? "Tidak ada aset yang cocok" : kat ? `Belum ada aset di ${kat.name}` : "Belum ada aset" }}</h3>
          <p>{{ adaFilter ? "Ubah kata kunci atau longgarkan filter." : "Jadilah yang pertama menyewakan aset di sini." }}</p>
          <div class="row" style="justify-content: center; margin-top: .6rem">
            <button v-if="adaFilter" class="btn btn-soft" @click="reset">Hapus semua filter</button>
            <RouterLink v-else :to="isLogin ? `/pemilik/aset/baru${kat ? `?kategori=${kat.id}` : ''}` : '/daftar'" class="btn btn-primary">Sewakan aset</RouterLink>
            <RouterLink v-if="kat" to="/aset" class="btn btn-ghost">Lihat semua aset</RouterLink>
          </div>
        </div>
        <Pager :meta="hasil.meta.value" @ke="ke" />
        <section v-if="kosong && saran.data.value?.length" class="stack">
          <h2>Aset lain yang mungkin kamu suka</h2>
          <div class="grid-assets"><AssetCard v-for="a in saran.data.value" :key="a.id" :asset="a" /></div>
        </section>
      </template>
    </template>
  </div>
</template>
