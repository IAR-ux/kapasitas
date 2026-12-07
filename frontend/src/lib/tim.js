// Data Profil Tim (halaman /#/tim). Sumber: pembagian tugas kelompok pada Proyek Akhir Pengembangan Web.
// Catatan: kolom "kontribusi" merangkum tugas nyata tiap anggota; sesuaikan bila ada perubahan sebelum dikumpulkan.
export const INFO_KELAS = {
  matkul: "DGT1.62.7009 - Pengembangan Web",
  kelas: "Rabu (202613670046)",
  kelompok: "Kelompok 1",
  prodi: "Bisnis Digital, Fakultas Ekonomi dan Bisnis, Universitas Negeri Padang",
  tahun: "2026",
};

export const TIM = [
  {
    nama: "Amanah Kurnia Kasih", nim: "23367004", github: "kasihkurnia", peran: "Project Manager",
    kontribusi: ["Mengoordinasikan pembagian tugas dan jadwal pengerjaan", "Menyusun alur bisnis, model pendapatan, dan indikator dampak sosial", "Menyiapkan skenario pengujian dan dokumentasi laporan"],
  },
  {
    nama: "Imam Abdul Rahim", nim: "24367041", github: "IAR-ux", peran: "Frontend dan Backend Developer",
    kontribusi: [
    "Merancang skema database, REST API, autentikasi, dan hak akses",
    "Mengembangkan logika booking, komisi, dan perhitungan dampak",
    "Membangun halaman antarmuka dan komponen Vue",
    "Memegang akun Vercel dan Neon serta mengelola rilis",
  ],
},
  {
    nama: "Rafli Trinanda Kurnia", nim: "24367081", github: "raflitrinandakurnia", peran: "Frontend Developer",
    kontribusi: ["Membangun halaman antarmuka dan komponen Vue", "Memastikan tampilan responsif di desktop dan ponsel", "Menyusun teks antarmuka berbahasa Indonesia baku"],
  },
  {
    nama: "Mutiara Afifah Nabila", nim: "23367037", github: "mutiaraafifah221-cmyk", peran: "Konfigurasi Vercel",
    kontribusi: ["Mengatur proyek, variabel lingkungan, dan domain di Vercel", "Memeriksa deployment dan kestabilan aplikasi online", "Menyiapkan akun evaluasi untuk pengajar"],
  },
  {
    nama: "Dini Ayu Lestari", nim: "23367063", github: "milkitamax", peran: "Konfigurasi Node",
    kontribusi: ["Menyiapkan lingkungan Node.js dan dependensi proyek", "Menguji instalasi dari nol sesuai panduan README", "Membantu penulisan dokumentasi teknis"],
  },
];

export const inisial = (nama) => nama.split(/\s+/).filter(Boolean).slice(0, 2).map((k) => k[0].toUpperCase()).join("");
