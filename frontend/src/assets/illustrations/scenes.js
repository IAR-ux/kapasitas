// Ilustrasi vektor KAPASITAS: satu gaya (bentuk datar, sudut membulat, palet biru) untuk semua jenis aset.
// Dipakai oleh komponen Scene.vue (frontend) dan skrip seed demo (foto contoh). viewBox: 0 0 400 300.
export const PALET = {
  produksi: { main: "#2456C7", dark: "#0E1B3D", bg: "#DCE7FA", soft: "#F5F8FF", accent: "#F2A93B" },
  dapur: { main: "#1E6FA8", dark: "#0E2F4D", bg: "#E1F0FA", soft: "#F5FAFE", accent: "#F2A93B" },
  kreatif: { main: "#4A3FB3", dark: "#1B1650", bg: "#E8E5FA", soft: "#F8F7FF", accent: "#F2A93B" },
  ruang: { main: "#0F7B8A", dark: "#073B43", bg: "#DDF3F5", soft: "#F4FBFC", accent: "#F2A93B" },
};
export const KATEGORI_PALET = {
  "mesin-peralatan-produksi": "produksi", "peralatan-dapur-kuliner": "dapur",
  "peralatan-kreatif-multimedia": "kreatif", "ruang-fasilitas-usaha": "ruang",
};
export const KATEGORI_SCENE = {
  "mesin-peralatan-produksi": "press", "peralatan-dapur-kuliner": "oven",
  "peralatan-kreatif-multimedia": "camera", "ruang-fasilitas-usaha": "studio",
};

const lantai = (c) => `<rect y="236" width="400" height="64" fill="${c.soft}"/><ellipse cx="200" cy="238" rx="128" ry="7" fill="${c.dark}" opacity=".10"/>`;

const BADAN = {
  oven: (c) => `<rect x="112" y="62" width="176" height="170" rx="16" fill="${c.dark}"/><rect x="112" y="62" width="176" height="38" rx="16" fill="${c.main}"/>
    <circle cx="140" cy="81" r="7" fill="#fff"/><circle cx="164" cy="81" r="7" fill="#fff"/><circle cx="188" cy="81" r="7" fill="${c.accent}"/><rect x="226" y="75" width="42" height="12" rx="6" fill="#fff" opacity=".9"/>
    <rect x="130" y="114" width="140" height="102" rx="10" fill="${c.bg}"/><rect x="142" y="126" width="116" height="10" rx="5" fill="${c.main}" opacity=".35"/><rect x="142" y="150" width="116" height="10" rx="5" fill="${c.main}" opacity=".35"/>
    <path d="M150 204c10-22 22-22 32 0z" fill="${c.accent}"/><path d="M196 204c8-16 18-16 26 0z" fill="${c.accent}" opacity=".7"/><rect x="122" y="228" width="18" height="10" rx="3" fill="${c.dark}"/><rect x="260" y="228" width="18" height="10" rx="3" fill="${c.dark}"/>`,
  mixer: (c) => `<rect x="138" y="206" width="132" height="22" rx="10" fill="${c.dark}"/><rect x="236" y="92" width="30" height="120" rx="14" fill="${c.main}"/><rect x="146" y="70" width="120" height="40" rx="20" fill="${c.main}"/><circle cx="170" cy="90" r="9" fill="${c.accent}"/><rect x="196" y="84" width="48" height="10" rx="5" fill="#fff" opacity=".85"/>
    <path d="M148 138h92l-14 62h-64z" fill="${c.bg}" stroke="${c.dark}" stroke-width="5" stroke-linejoin="round"/><rect x="176" y="110" width="8" height="46" rx="4" fill="${c.dark}"/><path d="M168 156q12 18 28 0" stroke="${c.dark}" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="156" y="164" width="76" height="8" rx="4" fill="${c.main}" opacity=".3"/>`,
  vacuum: (c) => `<rect x="76" y="132" width="248" height="86" rx="16" fill="${c.dark}"/><rect x="88" y="98" width="224" height="48" rx="14" fill="${c.main}"/><rect x="108" y="116" width="120" height="12" rx="6" fill="#fff" opacity=".9"/><circle cx="268" cy="122" r="9" fill="${c.accent}"/><circle cx="292" cy="122" r="9" fill="#fff" opacity=".85"/>
    <rect x="104" y="166" width="192" height="10" rx="5" fill="${c.bg}"/><rect x="104" y="188" width="120" height="8" rx="4" fill="${c.main}" opacity=".6"/><rect x="236" y="206" width="84" height="12" rx="6" fill="${c.bg}"/><rect x="92" y="218" width="22" height="12" rx="4" fill="${c.dark}"/><rect x="286" y="218" width="22" height="12" rx="4" fill="${c.dark}"/>`,
  press: (c) => `<rect x="94" y="206" width="212" height="24" rx="10" fill="${c.dark}"/><rect x="120" y="170" width="160" height="18" rx="8" fill="#fff" stroke="${c.dark}" stroke-width="4"/><path d="M146 170l14-26h80l14 26z" fill="${c.bg}" stroke="${c.dark}" stroke-width="4" stroke-linejoin="round"/>
    <rect x="190" y="70" width="20" height="82" rx="8" fill="${c.main}"/><rect x="136" y="48" width="128" height="34" rx="14" fill="${c.main}"/><rect x="262" y="58" width="52" height="11" rx="5.5" fill="${c.accent}"/><circle cx="314" cy="63" r="9" fill="${c.accent}"/><rect x="150" y="124" width="100" height="14" rx="7" fill="${c.dark}" opacity=".85"/>`,
  camera: (c) => `<rect x="82" y="96" width="236" height="126" rx="20" fill="${c.dark}"/><rect x="146" y="72" width="76" height="34" rx="12" fill="${c.dark}"/><rect x="254" y="82" width="38" height="14" rx="7" fill="${c.accent}"/><rect x="82" y="96" width="236" height="26" rx="14" fill="${c.main}" opacity=".9"/>
    <circle cx="200" cy="164" r="56" fill="#fff"/><circle cx="200" cy="164" r="42" fill="${c.main}"/><circle cx="200" cy="164" r="22" fill="${c.dark}"/><circle cx="190" cy="154" r="7" fill="#fff" opacity=".85"/><circle cx="106" cy="118" r="5" fill="#fff" opacity=".9"/>`,
  lights: (c) => `<path d="M200 118v108M150 230h100M200 226l-48 4M200 226l48 4" stroke="${c.dark}" stroke-width="9" stroke-linecap="round" fill="none"/>
    <g><rect x="64" y="62" width="82" height="64" rx="12" fill="${c.dark}"/><rect x="74" y="72" width="62" height="44" rx="7" fill="#fff"/></g><g><rect x="159" y="44" width="82" height="64" rx="12" fill="${c.main}"/><rect x="169" y="54" width="62" height="44" rx="7" fill="#fff"/></g><g><rect x="254" y="62" width="82" height="64" rx="12" fill="${c.dark}"/><rect x="264" y="72" width="62" height="44" rx="7" fill="#fff"/></g>
    <circle cx="200" cy="76" r="9" fill="${c.accent}"/><path d="M104 138l-18 38M200 120v40M296 138l18 38" stroke="${c.accent}" stroke-width="5" stroke-linecap="round" opacity=".55"/>`,
  studio: (c) => `<rect x="54" y="48" width="292" height="184" rx="14" fill="#fff"/><rect x="54" y="48" width="292" height="184" rx="14" fill="${c.bg}" opacity=".45"/><rect x="78" y="70" width="150" height="132" rx="8" fill="${c.main}"/><rect x="252" y="72" width="74" height="86" rx="8" fill="${c.bg}" stroke="#fff" stroke-width="5"/><path d="M289 72v86M252 115h74" stroke="#fff" stroke-width="4"/>
    <circle cx="152" cy="126" r="24" fill="#fff"/><path d="M114 202c0-30 18-44 38-44s38 14 38 44z" fill="#fff"/><path d="M262 232V196M262 196l-18 36M262 196l18 36" stroke="${c.dark}" stroke-width="6" stroke-linecap="round"/><rect x="244" y="172" width="36" height="26" rx="7" fill="${c.dark}"/><circle cx="262" cy="185" r="8" fill="${c.accent}"/><rect x="54" y="212" width="292" height="20" fill="${c.dark}" opacity=".10"/>`,
  coworking: (c) => `<rect x="62" y="176" width="276" height="16" rx="8" fill="${c.dark}"/><rect x="84" y="192" width="14" height="42" rx="5" fill="${c.dark}"/><rect x="302" y="192" width="14" height="42" rx="5" fill="${c.dark}"/>
    <rect x="86" y="96" width="104" height="68" rx="9" fill="${c.dark}"/><rect x="95" y="105" width="86" height="50" rx="4" fill="${c.bg}"/><rect x="102" y="114" width="46" height="6" rx="3" fill="${c.main}"/><rect x="102" y="126" width="62" height="6" rx="3" fill="${c.main}" opacity=".5"/><rect x="128" y="164" width="12" height="12" fill="${c.dark}"/>
    <rect x="212" y="96" width="104" height="68" rx="9" fill="${c.main}"/><rect x="221" y="105" width="86" height="50" rx="4" fill="#fff" opacity=".9"/><circle cx="264" cy="130" r="14" fill="${c.accent}"/><rect x="254" y="164" width="12" height="12" fill="${c.main}"/>
    <rect x="186" y="150" width="28" height="26" rx="5" fill="${c.accent}"/><path d="M192 150c-6-16 4-26 8-26s14 10 8 26z" fill="${c.main}" opacity=".5"/>`,
};

export const NAMA_SCENE = Object.keys(BADAN);

/** Isi <svg viewBox="0 0 400 300"> untuk satu adegan. */
export function scene(nama, kunciPalet = "produksi") {
  const c = PALET[kunciPalet] ?? PALET.produksi;
  const gambar = BADAN[nama] ?? BADAN.press;
  return `<rect width="400" height="300" fill="${c.bg}"/><circle cx="332" cy="58" r="64" fill="#fff" opacity=".45"/><circle cx="50" cy="240" r="46" fill="#fff" opacity=".35"/>${lantai(c)}${gambar(c)}`;
}
export const sceneSvg = (nama, kunciPalet, lebar = 1200, tinggi = 900) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${lebar}" height="${tinggi}" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">${scene(nama, kunciPalet)}</svg>`;
