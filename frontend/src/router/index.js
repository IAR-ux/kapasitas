import { createRouter, createWebHashHistory } from "vue-router";
import { isLogin, isAdmin } from "../lib/session.js";
import DashShell from "../components/DashShell.vue";

// Hash history (#/rute) dipilih agar tautan langsung tetap bekerja di Vercel tanpa aturan rewrite tambahan.
const v = (nama) => () => import(`../views/${nama}.vue`);
const penyewa = { auth: true, role: "penyewa" }, pemilik = { auth: true, role: "pemilik" }, admin = { auth: true, role: "admin" };

const routes = [
  { path: "/", component: v("HomeView"), meta: { footer: true } },
  { path: "/tim", component: v("TeamView"), meta: { footer: true } },
  { path: "/aset", component: v("MarketplaceView"), meta: { footer: true } },
  { path: "/kategori/:slug", component: v("MarketplaceView"), meta: { footer: true } },
  { path: "/aset/:id", component: v("AssetDetailView"), meta: { footer: true } },
  { path: "/masuk", component: v("LoginView"), meta: { guest: true } },
  { path: "/daftar", component: v("RegisterView"), meta: { guest: true } },
  {
    path: "/penyewa", component: DashShell, meta: penyewa,
    children: [
      { path: "", component: v("RenterDashboard") },
      { path: "booking", component: v("BookingListView"), meta: { ...penyewa, sisi: "renter" } },
      { path: "booking/:id", component: v("BookingDetailView"), meta: penyewa },
      { path: "booking/:id/ulasan", component: v("ReviewView"), meta: penyewa },
      { path: "transaksi", component: v("TransactionsView"), meta: { ...penyewa, sisi: "renter" } },
      { path: "profil", component: v("ProfileView"), meta: penyewa },
    ],
  },
  {
    path: "/pemilik", component: DashShell, meta: pemilik,
    children: [
      { path: "", component: v("ProviderDashboard") },
      { path: "aset", component: v("MyAssetsView") },
      { path: "aset/baru", component: v("AssetFormView") },
      { path: "aset/:id/ubah", component: v("AssetFormView") },
      { path: "booking", component: v("BookingListView"), meta: { ...pemilik, sisi: "provider" } },
      { path: "booking/:id", component: v("BookingDetailView"), meta: pemilik },
      { path: "transaksi", component: v("TransactionsView"), meta: { ...pemilik, sisi: "provider" } },
      { path: "profil", component: v("ProfileView"), meta: pemilik },
    ],
  },
  {
    path: "/admin", component: DashShell, meta: admin,
    children: [
      { path: "", component: v("AdminDashboard") },
      { path: "pengguna", component: v("AdminUsers") },
      { path: "aset", component: v("AdminAssets") },
      { path: "kategori", component: v("AdminCategories") },
      { path: "booking", component: v("BookingListView"), meta: { ...admin, sisi: "admin" } },
      { path: "booking/:id", component: v("BookingDetailView"), meta: admin },
      { path: "transaksi", component: v("TransactionsView"), meta: { ...admin, sisi: "admin" } },
      { path: "log", component: v("AdminLogs") },
    ],
  },
  { path: "/:pathMatch(.*)*", component: v("NotFoundView") },
];

const router = createRouter({ history: createWebHashHistory(), routes, scrollBehavior: () => ({ top: 0 }) });

router.beforeEach((to) => {
  const butuhLogin = to.matched.some((r) => r.meta.auth);
  const peran = to.matched.find((r) => r.meta.role)?.meta.role;
  if (butuhLogin && !isLogin.value) return { path: "/masuk", query: { lanjut: to.fullPath } };
  if (to.meta.guest && isLogin.value) return isAdmin.value ? "/admin" : "/penyewa";
  if (peran === "admin" && !isAdmin.value) return "/penyewa";
  if (peran && peran !== "admin" && isAdmin.value) return "/admin";
});
export default router;
