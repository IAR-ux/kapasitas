<script setup>
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import Icon from "../components/Icon.vue";
import Scene from "../components/Scene.vue";
import AssetCard from "../components/AssetCard.vue";
import ErrorState from "../components/ErrorState.vue";
import { api } from "../lib/api.js";
import { useLoad } from "../lib/use.js";
import { isLogin } from "../lib/session.js";
import { rupiah } from "../lib/format.js";
import { bayarLabel } from "../lib/config.js";
import { IKON_KATEGORI } from "../lib/kategori.js";
import heroUrl from "../assets/brand/hero-banner.webp";
import tepiKiri from "../assets/brand/hero-edge-left.webp";
import tepiKanan from "../assets/brand/hero-edge-right.webp";

const router = useRouter();
const q = ref("");
const jam = ref(4);
const unit = ref(1);
const total = computed(() => 50000 * jam.value * unit.value);

// Satu pemuatan: daftar kategori + 4 aset terbaru dari tiap kategori (rak kategori di beranda).
const beranda = useLoad(async () => {
  const { data: kategori } = await api("/api/categories", { auth: false });
  const rak = await Promise.all(kategori.map(async (k) => {
    const r = await api("/api/assets", { auth: false, query: { category: k.slug, limit: 4, sort: "newest" } });
    return { ...k, items: r.data, total: r.meta.total };
  }));
  return { data: rak };
});
const rak = computed(() => beranda.data.value ?? []);

const cari = (kata = q.value) => router.push({ path: "/aset", query: kata.trim() ? { q: kata.trim() } : {} });
const POPULER = ["Oven", "Mixer", "Kamera", "Studio"];
const jaminan = computed(() => [
  ["calendar", "Harga dihitung otomatis", "Total biaya dihitung sistem, bukan di browser."],
  ["box", "Stok dicek saat disetujui", "Satu unit tidak bisa dipesan dua orang pada waktu yang sama."],
  ["wallet", `Bayar dalam ${bayarLabel.value}`, "Pembayaran simulasi, tanpa transaksi uang sungguhan."],
  ["list", "Riwayat tercatat", "Booking, pembayaran, dan ulasan bisa ditelusuri kapan saja."],
]);
const langkah = computed(() => [
  ["Temukan aset", "Cari dan filter menurut kategori, lokasi, dan harga."], ["Ajukan booking", "Pilih periode dan jumlah unit. Total biaya langsung terlihat."],
  ["Pemilik menyetujui", `Setelah disetujui, bayar dalam ${bayarLabel.value} agar stok terkunci.`], ["Pakai, kembalikan, ulas", "Konfirmasi pengembalian lalu beri ulasan."],
]);
const UNTUK_PENYEWA = ["Pakai peralatan tanpa membelinya", "Bandingkan harga, lokasi, dan ulasan", "Lihat total biaya sebelum memesan", "Pantau status booking sampai selesai"];
const UNTUK_PEMILIK = ["Ubah aset yang jarang terpakai jadi pendapatan", "Atur harga, stok, dan ketersediaan sendiri", "Terima atau tolak setiap permintaan", "Pantau booking, transaksi, dan ulasan"];
</script>
<template>
  <section class="hero">
    <div class="hero-bg" aria-hidden="true">
      <img :src="tepiKiri" alt="" class="hero-edge l" />
      <img :src="tepiKanan" alt="" class="hero-edge r" />
      <img :src="heroUrl" alt="" class="hero-img" fetchpriority="high" decoding="async" />
    </div>
    <div class="hero-fade" aria-hidden="true"></div>
    <div class="container hero-in">
      <div class="hero-copy stack-lg">
        <div class="stack">
          <span class="badge tone-blue" style="align-self: flex-start">Marketplace sewa aset produktif</span>
          <h1>Gunakan aset yang kamu butuhkan. <em>Sewakan</em> aset yang kamu miliki.</h1>
          <p class="lead">Mesin produksi, peralatan dapur, perlengkapan kreatif, hingga ruang usaha. Sewa seperlunya tanpa harus membeli, atau ubah aset yang jarang terpakai menjadi pendapatan tambahan.</p>
        </div>
        <div class="stack" style="gap: .7rem">
          <form class="searchbar" role="search" @submit.prevent="cari()">
            <label class="sr" for="cari">Cari aset</label>
            <input id="cari" v-model="q" placeholder="Cari oven, kamera, studio..." maxlength="100" />
            <button class="btn btn-primary" type="submit"><Icon name="search" :size="18" /> Cari</button>
          </form>
          <div class="chips quick" role="group" aria-label="Pencarian cepat"><span class="muted small">Populer:</span><button v-for="k in POPULER" :key="k" type="button" class="chip chip-sm" @click="cari(k)">{{ k }}</button></div>
        </div>
        <div class="row">
          <RouterLink to="/aset" class="btn btn-soft">Jelajahi aset</RouterLink>
          <RouterLink :to="isLogin ? '/pemilik/aset/baru' : '/daftar'" class="btn btn-ghost">Sewakan asetmu</RouterLink>
        </div>
      </div>
    </div>
  </section>

  <div v-reveal class="container assure-wrap"><ul class="assure">
    <li v-for="j in jaminan" :key="j[1]"><span class="cat-ico"><Icon :name="j[0]" :size="20" /></span><div><b>{{ j[1] }}</b><p class="small muted">{{ j[2] }}</p></div></li>
  </ul></div>

  <section v-reveal class="section" id="kategori">
    <div class="container stack-lg">
      <div class="page-head"><div><h2>Empat kategori aset</h2><p class="muted">Pilih jenis aset yang kamu butuhkan atau ingin kamu sewakan.</p></div><RouterLink to="/aset" class="small strong">Lihat semua →</RouterLink></div>
      <ErrorState v-if="beranda.error.value" :pesan="beranda.error.value" judul="Kategori belum dapat dimuat" @ulang="beranda.muat" />
      <div v-else-if="beranda.loading.value" class="cat-grid"><div v-for="n in 4" :key="n" class="skel" style="height: 260px" /></div>
      <div v-else class="cat-grid">
        <RouterLink v-for="k in rak" :key="k.slug" :to="`/kategori/${k.slug}`" class="cat-tile">
          <div class="cat-art"><Scene :kategori="k.slug" /></div>
          <div class="cat-info"><h3>{{ k.name }}</h3><p class="muted small">{{ k.description }}</p><span class="small strong">{{ k.total }} aset tersedia →</span></div>
        </RouterLink>
      </div>
    </div>
  </section>

  <template v-if="!beranda.loading.value && !beranda.error.value">
    <section v-for="k in rak" :id="k.slug" :key="k.slug" v-reveal class="section shelf">
      <div class="container stack-lg">
        <div class="page-head">
          <div class="row" style="flex-wrap: nowrap; align-items: flex-start">
            <span class="cat-ico"><Icon :name="IKON_KATEGORI[k.slug] ?? 'box'" :size="22" /></span>
            <div><h2>{{ k.name }}</h2><p class="muted">{{ k.description }}</p></div>
          </div>
          <RouterLink :to="`/kategori/${k.slug}`" class="btn btn-ghost btn-sm">{{ k.total > 4 ? `Lihat semua ${k.total} aset` : "Lihat kategori" }} →</RouterLink>
        </div>
        <div v-if="k.items.length" class="grid-assets">
          <AssetCard v-for="a in k.items" :key="a.id" :asset="a" />
          <RouterLink v-if="k.items.length < 4" :to="isLogin ? `/pemilik/aset/baru?kategori=${k.id}` : '/daftar'" class="asset-card cta-tile"><span class="ico"><Icon name="plus" :size="22" /></span><b>Punya aset di kategori ini?</b><span class="small muted">Sewakan dan mulai terima permintaan.</span></RouterLink>
        </div>
        <div v-else class="empty"><span class="ico"><Icon name="box" :size="24" /></span><h3>Belum ada aset di kategori ini</h3><p>Jadilah yang pertama menyewakan aset di {{ k.name }}.</p><RouterLink :to="isLogin ? `/pemilik/aset/baru?kategori=${k.id}` : '/daftar'" class="btn btn-primary" style="margin-top: .6rem">Sewakan aset</RouterLink></div>
      </div>
    </section>
  </template>

  <section v-reveal class="section">
    <div class="container calc-grid">
      <div class="stack">
        <span class="badge tone-blue" style="align-self: flex-start">Harga transparan</span>
        <h2>Lihat total biayanya sebelum memesan</h2>
        <p class="muted">Setiap aset punya harga satuan yang jelas. Total dihitung otomatis dari durasi dan jumlah unit, jadi tidak ada biaya kejutan.</p>
        <ul class="ticks dark-ticks">
          <li><Icon name="check" :size="16" /> Total = harga satuan × durasi × jumlah unit.</li>
          <li><Icon name="check" :size="16" /> Dihitung di server, tidak bisa diubah dari browser.</li>
          <li><Icon name="check" :size="16" /> Harga per hari untuk sebagian besar aset, per jam untuk ruang dan fasilitas.</li>
        </ul>
      </div>
      <div class="card quote stack" aria-label="Contoh perhitungan biaya sewa">
        <div class="quote-art"><Scene name="studio" palet="ruang" /><span class="float-chip tl"><Icon name="check" :size="14" /> Tersedia 1 unit</span><span class="float-chip br"><Icon name="clock" :size="14" /> Bayar dalam {{ bayarLabel }}</span></div>
        <div><div class="strong">Studio Foto Mini 20 m²</div><div class="muted small">Rp50.000 / jam · Bukittinggi</div></div>
        <div class="row between"><span>Durasi</span><span class="stepper"><button type="button" aria-label="Kurangi jam" @click="jam = Math.max(1, jam - 1)">−</button><b>{{ jam }} jam</b><button type="button" aria-label="Tambah jam" @click="jam = Math.min(12, jam + 1)">+</button></span></div>
        <div class="row between"><span>Jumlah unit</span><span class="stepper"><button type="button" aria-label="Kurangi unit" @click="unit = Math.max(1, unit - 1)">−</button><b>{{ unit }}</b><button type="button" aria-label="Tambah unit" @click="unit = Math.min(3, unit + 1)">+</button></span></div>
        <div class="total-box stack" style="gap: .3rem">
          <div class="formula small"><span class="chip">Rp50.000</span>×<span class="chip">{{ jam }} jam</span>×<span class="chip">{{ unit }} unit</span></div>
          <div class="quote-total">{{ rupiah(total) }}</div>
        </div>
      </div>
    </div>
  </section>

  <section v-reveal class="section" style="padding-top: 0">
    <div class="container stack-lg">
      <div class="page-head"><div><h2>Dua sisi, satu platform</h2><p class="muted">Satu akun bisa menyewa sekaligus menyewakan.</p></div></div>
      <div class="split">
        <article class="side-panel light">
          <div class="side-art"><Scene name="camera" palet="kreatif" /></div>
          <div class="stack"><span class="badge tone-blue" style="align-self: flex-start">Untuk penyewa</span><h3 style="font-size: 1.5rem">Butuh alat, bukan beban membelinya</h3>
            <ul class="ticks"><li v-for="t in UNTUK_PENYEWA" :key="t"><Icon name="check" :size="16" /> {{ t }}</li></ul>
            <RouterLink to="/aset" class="btn btn-primary" style="align-self: flex-start">Mulai menyewa</RouterLink></div>
        </article>
        <article class="side-panel dark">
          <div class="side-art"><Scene name="oven" palet="dapur" /></div>
          <div class="stack"><span class="badge" style="align-self: flex-start; background: rgba(255,255,255,.14); color: #fff">Untuk pemilik aset</span><h3 style="font-size: 1.5rem; color: #fff">Aset menganggur bisa menghasilkan</h3>
            <ul class="ticks"><li v-for="t in UNTUK_PEMILIK" :key="t"><Icon name="check" :size="16" /> {{ t }}</li></ul>
            <RouterLink :to="isLogin ? '/pemilik/aset/baru' : '/daftar'" class="btn btn-soft" style="align-self: flex-start; background: #fff">Sewakan aset</RouterLink></div>
        </article>
      </div>
    </div>
  </section>

  <section v-reveal class="section" style="padding-top: 0">
    <div class="container stack-lg">
      <div class="page-head"><h2>Dari pencarian sampai selesai</h2></div>
      <ol class="flow how">
        <li v-for="(l, i) in langkah" :key="i" class="done"><span class="dot">{{ i + 1 }}</span><b>{{ l[0] }}</b><span>{{ l[1] }}</span></li>
      </ol>
      <div class="cta-band row between">
        <div class="stack" style="gap: .3rem"><h2 style="color: #fff">Punya mesin atau ruang yang jarang terpakai?</h2><p>Daftarkan sebagai aset dan mulai terima permintaan sewa.</p></div>
        <RouterLink :to="isLogin ? '/pemilik/aset/baru' : '/daftar'" class="btn btn-soft">Mulai sewakan aset</RouterLink>
      </div>
    </div>
  </section>
</template>
