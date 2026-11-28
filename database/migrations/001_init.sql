-- KAPASITAS - skema awal (MVP)
-- Semua harga dalam Rupiah (bilangan bulat). Waktu disimpan sebagai timestamptz (UTC).

CREATE TABLE users (
  id                  BIGSERIAL PRIMARY KEY,
  full_name           TEXT        NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 100),
  email               TEXT        NOT NULL CHECK (char_length(email) BETWEEN 5 AND 254),
  phone               TEXT        NOT NULL CHECK (phone ~ '^\+?[0-9]{8,15}$'),
  password_hash       TEXT        NOT NULL,
  address             TEXT        CHECK (address IS NULL OR char_length(address) <= 300),
  role                TEXT        NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_active           BOOLEAN     NOT NULL DEFAULT TRUE,
  deactivation_reason TEXT,
  deactivated_at      TIMESTAMPTZ,
  token_version       INTEGER     NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT users_deactivation_reason_chk
    CHECK (is_active OR deactivation_reason IS NOT NULL)
);
CREATE UNIQUE INDEX users_email_lower_uq ON users (lower(email));

CREATE TABLE categories (
  id           BIGSERIAL PRIMARY KEY,
  slug         TEXT    NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name         TEXT    NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 3 AND 80),
  description  TEXT    CHECK (description IS NULL OR char_length(description) <= 300),
  allows_hourly BOOLEAN NOT NULL DEFAULT FALSE,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE assets (
  id                BIGSERIAL PRIMARY KEY,
  provider_id       BIGINT  NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  category_id       BIGINT  NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
  title             TEXT    NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  description       TEXT    NOT NULL CHECK (char_length(description) BETWEEN 10 AND 3000),
  specifications    TEXT    CHECK (specifications IS NULL OR char_length(specifications) <= 3000),
  price             BIGINT  NOT NULL CHECK (price BETWEEN 1000 AND 100000000000),
  price_unit        TEXT    NOT NULL CHECK (price_unit IN ('day', 'hour')),
  stock             INTEGER NOT NULL CHECK (stock BETWEEN 1 AND 1000),
  location          TEXT    NOT NULL CHECK (char_length(location) BETWEEN 2 AND 100),
  address_detail    TEXT    CHECK (address_detail IS NULL OR char_length(address_detail) <= 300),
  is_available      BOOLEAN NOT NULL DEFAULT TRUE,
  status            TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'moderated')),
  moderation_reason TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT assets_moderation_reason_chk
    CHECK (status <> 'moderated' OR moderation_reason IS NOT NULL)
);
CREATE INDEX assets_provider_idx ON assets (provider_id);
CREATE INDEX assets_marketplace_idx ON assets (category_id, status, is_available);
CREATE INDEX assets_created_idx ON assets (created_at DESC);

-- Foto disimpan di database karena filesystem Vercel tidak permanen.
-- UNIQUE (asset_id, position) + CHECK position 0..4 = batas maksimal lima foto per aset.
CREATE TABLE asset_photos (
  id         BIGSERIAL PRIMARY KEY,
  asset_id   BIGINT   NOT NULL REFERENCES assets (id) ON DELETE CASCADE,
  position   SMALLINT NOT NULL CHECK (position BETWEEN 0 AND 4),
  mime_type  TEXT     NOT NULL DEFAULT 'image/webp',
  data       BYTEA    NOT NULL,
  size_bytes INTEGER  NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (asset_id, position)
);

CREATE TABLE bookings (
  id                   BIGSERIAL PRIMARY KEY,
  asset_id             BIGINT  NOT NULL REFERENCES assets (id) ON DELETE RESTRICT,
  renter_id            BIGINT  NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  provider_id          BIGINT  NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  start_at             TIMESTAMPTZ NOT NULL,
  end_at               TIMESTAMPTZ NOT NULL,
  quantity             INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 1000),
  unit_price           BIGINT  NOT NULL CHECK (unit_price > 0),
  price_unit           TEXT    NOT NULL CHECK (price_unit IN ('day', 'hour')),
  duration             INTEGER NOT NULL CHECK (duration > 0),
  total_price          BIGINT  NOT NULL CHECK (total_price > 0),
  notes                TEXT    CHECK (notes IS NULL OR char_length(notes) <= 500),
  status               TEXT    NOT NULL DEFAULT 'Pending'
                       CHECK (status IN ('Pending','Accepted','Rejected','Paid','Cancelled','Completed')),
  reject_reason        TEXT,
  accepted_at          TIMESTAMPTZ,
  payment_due_at       TIMESTAMPTZ,
  paid_at              TIMESTAMPTZ,
  provider_returned_at TIMESTAMPTZ,
  renter_confirmed_at  TIMESTAMPTZ,
  completed_at         TIMESTAMPTZ,
  completion_note      TEXT,
  cancelled_at         TIMESTAMPTZ,
  cancelled_by         TEXT    CHECK (cancelled_by IN ('renter', 'admin', 'system')),
  cancel_reason        TEXT,
  cancel_requested_at  TIMESTAMPTZ,
  cancel_request_reason TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT bookings_period_chk CHECK (end_at > start_at),
  -- Total harga harus selalu = harga satuan x durasi x jumlah unit.
  CONSTRAINT bookings_total_chk CHECK (total_price = unit_price * duration * quantity),
  CONSTRAINT bookings_accepted_chk CHECK (status NOT IN ('Accepted','Paid','Completed') OR accepted_at IS NOT NULL),
  CONSTRAINT bookings_paid_chk CHECK (status NOT IN ('Paid','Completed') OR paid_at IS NOT NULL),
  CONSTRAINT bookings_cancel_chk CHECK (status <> 'Cancelled' OR (cancel_reason IS NOT NULL AND cancelled_by IS NOT NULL AND cancelled_at IS NOT NULL)),
  CONSTRAINT bookings_completed_chk CHECK (status <> 'Completed' OR completed_at IS NOT NULL)
);
CREATE INDEX bookings_availability_idx ON bookings (asset_id, status, start_at, end_at);
CREATE INDEX bookings_renter_idx ON bookings (renter_id, created_at DESC);
CREATE INDEX bookings_provider_idx ON bookings (provider_id, created_at DESC);
CREATE INDEX bookings_due_idx ON bookings (payment_due_at) WHERE status = 'Accepted';

-- Pembayaran simulasi (tanpa payment gateway).
CREATE TABLE payments (
  id            BIGSERIAL PRIMARY KEY,
  booking_id    BIGINT NOT NULL UNIQUE REFERENCES bookings (id) ON DELETE RESTRICT,
  amount        BIGINT NOT NULL CHECK (amount > 0),
  method        TEXT   NOT NULL DEFAULT 'simulated' CHECK (method = 'simulated'),
  status        TEXT   NOT NULL DEFAULT 'paid' CHECK (status IN ('paid', 'refunded', 'not_refunded')),
  paid_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  refund_status TEXT   NOT NULL DEFAULT 'none' CHECK (refund_status IN ('none', 'refunded', 'not_refunded')),
  refund_note   TEXT,
  refunded_at   TIMESTAMPTZ
);

CREATE TABLE reviews (
  id         BIGSERIAL PRIMARY KEY,
  booking_id BIGINT NOT NULL UNIQUE REFERENCES bookings (id) ON DELETE RESTRICT,
  asset_id   BIGINT NOT NULL REFERENCES assets (id) ON DELETE RESTRICT,
  renter_id  BIGINT NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  rating     SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    TEXT CHECK (comment IS NULL OR char_length(comment) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX reviews_asset_idx ON reviews (asset_id, created_at DESC);

CREATE TABLE activity_logs (
  id          BIGSERIAL PRIMARY KEY,
  admin_id    BIGINT NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  action      TEXT   NOT NULL,
  target_type TEXT   NOT NULL,
  target_id   BIGINT,
  details     JSONB  NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX activity_logs_created_idx ON activity_logs (created_at DESC);
