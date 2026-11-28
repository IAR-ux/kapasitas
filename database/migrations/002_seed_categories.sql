-- Empat kategori utama KAPASITAS. Hanya "Ruang & Fasilitas Usaha" yang boleh harga per jam.
INSERT INTO categories (slug, name, description, allows_hourly, sort_order) VALUES
  ('mesin-peralatan-produksi', 'Mesin & Peralatan Produksi', 'Mesin produksi, peralatan pengolahan, dan alat pendukung kegiatan produksi.', FALSE, 1),
  ('peralatan-dapur-kuliner', 'Peralatan Dapur & Kuliner', 'Oven, mixer, kompor komersial, dan peralatan pengolahan makanan.', FALSE, 2),
  ('peralatan-kreatif-multimedia', 'Peralatan Kreatif & Multimedia', 'Kamera, lighting, peralatan audio, dan peralatan produksi konten.', FALSE, 3),
  ('ruang-fasilitas-usaha', 'Ruang & Fasilitas Usaha', 'Studio, ruang kerja, ruang kegiatan, dan fasilitas pendukung usaha.', TRUE, 4)
ON CONFLICT (slug) DO NOTHING;
