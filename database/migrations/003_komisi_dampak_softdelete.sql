-- KAPASITAS - migrasi 003: komisi platform, indikator dampak, soft delete aset, jenis pengguna.
-- Semua nilai uang/dampak berstatus SIMULASI (pembayaran tidak memakai payment gateway).

-- 1) Jenis pengguna (untuk indikator "jumlah UMKM yang terlibat")
ALTER TABLE users
  ADD COLUMN user_type TEXT NOT NULL DEFAULT 'individu'
  CHECK (user_type IN ('umkm', 'pelaku_usaha', 'individu'));

-- 2) Estimasi harga beli (opsional) untuk indikator penghematan penyewa, dan soft delete aset
ALTER TABLE assets
  ADD COLUMN estimated_purchase_price BIGINT
    CHECK (estimated_purchase_price IS NULL OR estimated_purchase_price BETWEEN 1000 AND 100000000000),
  ADD COLUMN deleted_at TIMESTAMPTZ;
CREATE INDEX assets_not_deleted_idx ON assets (provider_id) WHERE deleted_at IS NULL;

-- 3) Komisi platform: persentase disalin (snapshot) ke tiap booking, dihitung backend.
ALTER TABLE bookings
  ADD COLUMN commission_rate   SMALLINT CHECK (commission_rate BETWEEN 0 AND 50),
  ADD COLUMN commission_amount BIGINT   CHECK (commission_amount >= 0),
  ADD COLUMN provider_net      BIGINT   CHECK (provider_net >= 0);

-- Booking lama (data uji) dihitung ulang dengan tarif 5%.
UPDATE bookings SET
  commission_rate   = 5,
  commission_amount = ((total_price * 5) + 50) / 100,
  provider_net      = total_price - (((total_price * 5) + 50) / 100);

ALTER TABLE bookings
  ALTER COLUMN commission_rate   SET NOT NULL,
  ALTER COLUMN commission_amount SET NOT NULL,
  ALTER COLUMN provider_net      SET NOT NULL,
  ADD CONSTRAINT bookings_commission_chk CHECK (total_price = commission_amount + provider_net);
