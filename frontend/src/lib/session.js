import { reactive, computed } from "vue";

const KUNCI = "kapasitas.session";
function muat() {
  try {
    const s = JSON.parse(localStorage.getItem(KUNCI) ?? "null");
    return s?.token && s?.user ? s : { token: "", user: null };
  } catch {
    return { token: "", user: null };
  }
}

export const session = reactive({ ...muat(), pesan: "" });
export const isLogin = computed(() => !!session.token && !!session.user);
export const isAdmin = computed(() => session.user?.role === "admin");

const simpan = () => {
  try {
    localStorage.setItem(KUNCI, JSON.stringify({ token: session.token, user: session.user }));
  } catch { /* penyimpanan diblokir: sesi hanya hidup selama tab terbuka */ }
};

export function isiSesi({ accessToken, user }) {
  session.token = accessToken;
  session.user = user;
  session.pesan = "";
  simpan();
}
export function perbaruiUser(user) {
  session.user = user;
  simpan();
}
export function hapusSesi(pesan = "") {
  session.token = "";
  session.user = null;
  session.pesan = pesan;
  try { localStorage.removeItem(KUNCI); } catch { /* abaikan */ }
}
