<script setup>
const P = {
  home: "M3 11l9-8 9 8M5 10v10h14V10", search: "M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-4.3-4.3",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z", box: "M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8",
  calendar: "M5 5h14v15H5zM5 10h14M9 3v4M15 3v4", wallet: "M3 7h16a2 2 0 012 2v9H5a2 2 0 01-2-2V7zM3 7l2-3h12M16 13h3",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0", users: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20a7 7 0 0114 0M17 5a3 3 0 010 6M22 20a6 6 0 00-4-5.6",
  tag: "M3 12V4h8l10 10-8 8L3 12zM8 8h.01", list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01", plus: "M12 5v14M5 12h14",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z", check: "M5 13l4 4L19 7",
  camera: "M4 8h4l2-3h4l2 3h4v11H4V8zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z",
  machine: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4", utensils: "M6 3v8M10 3v8M6 7h4M8 11v10M17 3c-2 2-3 5-3 8h3v10",
  building: "M5 21V4h9v17M14 9h5v12M9 8h1M9 12h1M9 16h1M3 21h18", shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z",
  logout: "M9 4H5v16h4M16 8l4 4-4 4M20 12H9", menu: "M4 7h16M4 12h16M4 17h16", x: "M6 6l12 12M18 6L6 18",
  pin: "M12 21s7-6 7-12a7 7 0 10-14 0c0 6 7 12 7 12zM12 11a2 2 0 100-4 2 2 0 000 4z", clock: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
  image: "M4 5h16v14H4zM8 10a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM4 17l5-5 4 4 3-3 4 4",
};
defineProps({ name: { type: String, required: true }, size: { type: Number, default: 20 } });
</script>
<template>
  <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="P[name]" /></svg>
</template>
