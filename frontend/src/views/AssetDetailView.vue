<script setup>
import { ref, reactive, computed, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import Icon from "../components/Icon.vue";
import Scene from "../components/Scene.vue";
import { api, pesanError } from "../lib/api.js";
import { useLoad } from "../lib/use.js";
import { isLogin, isAdmin, session } from "../lib/session.js";
import { rupiah, satuan, hariIniWib, tanggal } from "../lib/format.js";
import { bayarLabel } from "../lib/config.js";

const route = useRoute();
const router = useRouter();
const id = computed(() => route.params.id);
const aset = useLoad(() => api(`/api/assets/${id.value}`, { auth: false }));
const ulasan = useLoad(() => api(`/api/assets/${id.value}/reviews`, { auth: false, query: { limit: 5 } }));
const foto = ref(0);

const f = reactive({ quantity: 1, startDate: hariIniWib(1), endDate: hariIniWib(1), hariJam: hariIniWib(1), jamMulai: 9, jamSelesai: 12, notes: "" });
const quote = ref(null);
const quoteError = ref("");
const mengirim = ref(false);
const galat = ref("");
const milikSendiri = computed(() => session.user?.id === aset.data.value?.provider.id);
const jamOpsi = Array.from({ length: 25 }, (_, i) => i);
const p2 = (n) => String(n).padStart(2, "0");

function badan() {
  const a = aset.data.value;
  const b = { assetId: a.id, quantity: Number(f.quantity), notes: f.notes.trim() || undefined };
  if (a.priceUnit === "day") return { ...b, startDate: f.startDate, endDate: f.endDate };
  const akhir = f.jamSelesai === 24 ? new Date(new Date(`${f.hariJam}T00:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10) : f.hariJam;
  return { ...b, startAt: `${f.hariJam}T${p2(f.jamMulai)}:00:00+07:00`, endAt: `${akhir}T${p2(f.jamSelesai % 24)}:00:00+07:00` };
}
let timer;
async function hitung() {
  if (!aset.data.value) return;
  quoteError.value = ""; quote.value = null;
  if (aset.data.value.priceUnit === "hour" && f.jamSelesai <= f.jamMulai) { quoteError.value = "Jam selesai harus setelah jam mulai."; return; }
  try { quote.value = (await api("/api/bookings/quote", { method: "POST", body: { ...badan(), notes: undefined }, auth: false })).data; }
  catch (e) { quoteError.value = pesanError(e); }
}
watch(() => [aset.data.value, f.quantity, f.startDate, f.endDate, f.hariJam, f.jamMulai, f.jamSelesai], () => { clearTimeout(timer); timer = setTimeout(hitung, 350); });

async function ajukan() {
  if (!isLogin.value) return router.push({ path: "/masuk", query: { lanjut: route.fullPath } });
  mengirim.value = true; galat.value = "";
  try {
    const r = await api("/api/bookings", { method: "POST", body: badan() });
    router.push(`/penyewa/booking/${r.data.id}`);
  } catch (e) { galat.value = pesanError(e); } finally { mengirim.value = false; }
}
</script>
<template>
  <div class="container section">
    <p v-if="aset.error.value" class="alert alert-error" role="alert">{{ aset.error.value }} <RouterLink to="/aset">Kembali ke katalog</RouterLink></p>
    <div v-else-if="aset.loading.value" class="skel" style="height: 420px" />
    <div v-else class="detail-grid">
      <div class="stack-lg">
        <div>
          <div class="gallery-main"><img v-if="aset.data.value.photos.length" :src="aset.data.value.photos[foto].url" :alt="aset.data.value.title" /><Scene v-else :kategori="aset.data.value.category.slug" /></div>
          <div v-if="aset.data.value.photos.length > 1" class="thumbs">
            <button v-for="(p, i) in aset.data.value.photos" :key="p.id" :class="{ on: i === foto }" :aria-label="`Foto ${i + 1}`" @click="foto = i"><img :src="p.url" alt="" /></button>
          </div>
        </div>
        <div class="stack">
          <RouterLink :to="`/kategori/${aset.data.value.category.slug}`" class="badge tone-blue" style="align-self: flex-start">{{ aset.data.value.category.name }}</RouterLink>
          <h1 style="font-size: 2.2rem">{{ aset.data.value.title }}</h1>
          <div class="row muted"><span class="row" style="gap: .3rem"><Icon name="pin" :size="16" /> {{ aset.data.value.location }}</span><span>· Pemilik: {{ aset.data.value.provider.name }}</span>
            <span v-if="aset.data.value.rating.count" class="stars">★ {{ aset.data.value.rating.average }} ({{ aset.data.value.rating.count }} ulasan)</span></div>
        </div>
        <div class="facts">
          <div><Icon name="pin" :size="18" /><span class="muted small">Lokasi</span><b>{{ aset.data.value.location }}</b></div>
          <div><Icon name="box" :size="18" /><span class="muted small">Stok</span><b>{{ aset.data.value.stock }} unit</b></div>
          <div><Icon name="clock" :size="18" /><span class="muted small">Harga per</span><b>{{ satuan(aset.data.value.priceUnit) }}</b></div>
          <div><Icon name="user" :size="18" /><span class="muted small">Pemilik</span><b>{{ aset.data.value.provider.name }}</b></div>
        </div>
        <div class="card card-pad stack"><h3>Deskripsi</h3><p style="white-space: pre-line">{{ aset.data.value.description }}</p></div>
        <div v-if="aset.data.value.specifications" class="card card-pad stack"><h3>Spesifikasi</h3><p style="white-space: pre-line">{{ aset.data.value.specifications }}</p></div>
        <div class="card card-pad stack">
          <h3>Aturan sewa di KAPASITAS</h3>
          <ul class="ticks dark-ticks">
            <li><Icon name="check" :size="16" /> Booking baru menunggu persetujuan pemilik aset.</li>
            <li><Icon name="check" :size="16" /> Setelah disetujui, bayar dalam {{ bayarLabel }} (pembayaran simulasi) atau booking dibatalkan otomatis.</li>
            <li><Icon name="check" :size="16" /> Booking yang sudah dibayar hanya bisa dibatalkan dengan persetujuan Admin.</li>
            <li><Icon name="check" :size="16" /> Ulasan bisa ditulis setelah sewa selesai dan aset dikembalikan.</li>
          </ul>
        </div>
        <div class="card card-pad stack">
          <h3>Ulasan penyewa</h3>
          <p v-if="!ulasan.data.value?.length" class="muted">Belum ada ulasan.</p>
          <div v-for="r in ulasan.data.value ?? []" :key="r.id" class="stack" style="gap: .2rem; border-top: 1px solid var(--line); padding-top: .8rem">
            <div class="row between"><span class="strong">{{ r.reviewer }}</span><span class="stars">{{ "★".repeat(r.rating) }}<span style="color: #d4d9e3">{{ "★".repeat(5 - r.rating) }}</span></span></div>
            <p v-if="r.comment">{{ r.comment }}</p><p class="muted small">{{ tanggal(r.createdAt) }}</p>
          </div>
        </div>
      </div>

      <aside class="card card-pad stack sticky" aria-label="Formulir booking">
        <div class="price" style="font-size: 1.7rem">{{ rupiah(aset.data.value.price) }} <small>/ {{ satuan(aset.data.value.priceUnit) }}</small></div>
        <p class="muted small">Stok total {{ aset.data.value.stock }} unit</p>
        <template v-if="aset.data.value.priceUnit === 'day'">
          <div class="form-grid">
            <div class="field"><label for="d1">Mulai</label><input id="d1" v-model="f.startDate" type="date" class="input" :min="hariIniWib()" /></div>
            <div class="field"><label for="d2">Sampai (ikut dihitung)</label><input id="d2" v-model="f.endDate" type="date" class="input" :min="f.startDate" /></div>
          </div>
        </template>
        <template v-else>
          <div class="field"><label for="dj">Tanggal</label><input id="dj" v-model="f.hariJam" type="date" class="input" :min="hariIniWib()" /></div>
          <div class="form-grid">
            <div class="field"><label for="j1">Jam mulai</label><select id="j1" v-model.number="f.jamMulai" class="input"><option v-for="j in jamOpsi.slice(0, 24)" :key="j" :value="j">{{ p2(j) }}:00</option></select></div>
            <div class="field"><label for="j2">Jam selesai</label><select id="j2" v-model.number="f.jamSelesai" class="input"><option v-for="j in jamOpsi.slice(1)" :key="j" :value="j">{{ p2(j) }}:00</option></select></div>
          </div>
        </template>
        <div class="field"><label for="qty">Jumlah unit</label><input id="qty" v-model.number="f.quantity" type="number" min="1" :max="aset.data.value.stock" class="input" /></div>
        <div class="field"><label for="cat">Catatan untuk pemilik (opsional)</label><textarea id="cat" v-model="f.notes" class="input" style="min-height: 70px" maxlength="500" /></div>

        <p v-if="quoteError" class="alert alert-error" role="alert">{{ quoteError }}</p>
        <div v-if="quote" class="total-box stack" style="gap: .3rem">
          <div class="small muted">{{ rupiah(quote.unitPrice) }} × {{ quote.duration }} {{ satuan(quote.priceUnit) }} × {{ quote.quantity }} unit</div>
          <div class="quote-total">{{ rupiah(quote.totalPrice) }}</div>
          <div class="small strong" :style="{ color: quote.isAvailable ? 'var(--green)' : 'var(--red)' }">{{ quote.isAvailable ? `Tersedia (${quote.availableUnits} unit pada periode ini)` : `Tidak cukup stok (tersisa ${quote.availableUnits} unit)` }}</div>
        </div>
        <p v-if="galat" class="alert alert-error" role="alert">{{ galat }}</p>
        <p v-if="milikSendiri" class="alert alert-info">Ini aset milik Anda sendiri.</p>
        <p v-else-if="isAdmin" class="alert alert-info">Akun Admin tidak dapat menyewa aset.</p>
        <button v-else class="btn btn-primary btn-block" :disabled="mengirim || !quote?.isAvailable" @click="ajukan">{{ mengirim ? "Mengirim..." : isLogin ? "Ajukan Booking" : "Masuk untuk Booking" }}</button>
        <p class="hint">Booking baru berstatus Menunggu. Stok terkunci setelah pemilik menyetujui; bayar dalam {{ bayarLabel }} (simulasi).</p>
      </aside>
    </div>
  </div>
</template>
