import { createApp } from "vue";
import App from "./App.vue";
import router from "./router/index.js";
import { muatConfig } from "./lib/config.js";
import "./style.css";

window.addEventListener("kapasitas:logout", () => {
  if (router.currentRoute.value.meta.auth) router.push({ path: "/masuk", query: { lanjut: router.currentRoute.value.fullPath } });
});

const isiLabel = (tabel) => {
  const judul = [...tabel.querySelectorAll("thead th")].map((th) => th.textContent.trim());
  tabel.querySelectorAll("tbody tr").forEach((tr) => [...tr.children].forEach((td, i) => td.setAttribute("data-label", judul[i] ?? "")));
};

// v-reveal: elemen muncul halus saat masuk layar. Dilewati bila pengguna memilih "kurangi gerakan",
// browser tidak mendukung IntersectionObserver, atau sedang diotomasi (agar tangkapan layar utuh).
const tanpaAnimasi = matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window) || navigator.webdriver;
const pengamat = tanpaAnimasi ? null : new IntersectionObserver((daftar) => daftar.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add("in"); pengamat.unobserve(e.target); }
}), { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });

const app = createApp(App).use(router);
app.directive("rt", { mounted: isiLabel, updated: isiLabel });
app.directive("reveal", { mounted(el) { el.classList.add("reveal"); if (pengamat) pengamat.observe(el); else el.classList.add("in"); } });
muatConfig();
app.mount("#app");
