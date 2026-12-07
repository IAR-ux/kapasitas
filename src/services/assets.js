import { query, tx } from "../db/tx.js";
import { dilarang, invalid, konflik, tidakAda } from "../lib/http.js";
import { likeAman } from "../lib/validate.js";
import { olahFoto } from "../lib/images.js";
import { catatAdmin } from "./logs.js";

const DASAR = `
  SELECT a.*, c.name AS category_name, c.slug AS category_slug, c.allows_hourly,
         u.full_name AS provider_name,
         (SELECT count(*) FROM asset_photos p WHERE p.asset_id = a.id) AS photo_count,
         (SELECT p.id FROM asset_photos p WHERE p.asset_id = a.id ORDER BY p.position LIMIT 1) AS cover_photo_id,
         COALESCE((SELECT round(avg(rating)::numeric, 1) FROM reviews r WHERE r.asset_id = a.id), 0) AS avg_rating,
         (SELECT count(*) FROM reviews r WHERE r.asset_id = a.id) AS review_count
  FROM (SELECT * FROM assets WHERE deleted_at IS NULL) a
  JOIN categories c ON c.id = a.category_id
  JOIN users u ON u.id = a.provider_id`;

const FOTO = (aid, pid) => `/api/assets/${aid}/photos/${pid}`;

export function petaAsset(r, { pemilik = false } = {}) {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    specifications: r.specifications,
    price: r.price,
    priceUnit: r.price_unit,
    stock: r.stock,
    location: r.location,
    isAvailable: r.is_available,
    status: r.status,
    category: { id: r.category_id, name: r.category_name, slug: r.category_slug, allowsHourly: r.allows_hourly },
    provider: { id: r.provider_id, name: r.provider_name },
    coverUrl: r.cover_photo_id ? FOTO(r.id, r.cover_photo_id) : null,
    photoCount: r.photo_count,
    rating: { average: r.avg_rating, count: r.review_count },
    createdAt: r.created_at,
    ...(pemilik ? { estimatedPurchasePrice: r.estimated_purchase_price, addressDetail: r.address_detail, moderationReason: r.moderation_reason, updatedAt: r.updated_at } : {}),
  };
}

const TERLIHAT = `a.status = 'active' AND a.is_available AND c.is_active AND u.is_active`;

export async function cariPublik(f, p) {
  const w = [TERLIHAT];
  const v = [];
  const tambah = (sql, nilai) => { v.push(nilai); w.push(sql.replace("?", `$${v.length}`)); };
  if (f.q) {
    v.push(`%${likeAman(f.q)}%`);
    w.push(`(a.title ILIKE $${v.length} OR a.description ILIKE $${v.length})`);
  }
  if (f.category) tambah("c.slug = ?", f.category);
  if (f.location) tambah("a.location ILIKE ?", `%${likeAman(f.location)}%`);
  if (f.minPrice !== null) tambah("a.price >= ?", f.minPrice);
  if (f.maxPrice !== null) tambah("a.price <= ?", f.maxPrice);
  if (f.priceUnit) tambah("a.price_unit = ?", f.priceUnit);
  const where = w.join(" AND ");
  const urut = {
    newest: "a.created_at DESC, a.id DESC",
    price_asc: "a.price ASC, a.id DESC",
    price_desc: "a.price DESC, a.id DESC",
    rating: "avg_rating DESC, review_count DESC, a.id DESC",
  }[f.sort];
  const total = (await query(
    `SELECT count(*) AS n FROM assets a JOIN categories c ON c.id=a.category_id JOIN users u ON u.id=a.provider_id WHERE a.deleted_at IS NULL AND ${where}`, v,
  )).rows[0].n;
  const { rows } = await query(`${DASAR} WHERE ${where} ORDER BY ${urut} LIMIT ${p.limit} OFFSET ${p.offset}`, v);
  return { items: rows.map((r) => petaAsset(r)), total };
}

export async function detailPublik(id) {
  const { rows } = await query(`${DASAR} WHERE a.id = $1 AND ${TERLIHAT}`, [id]);
  if (!rows[0]) tidakAda("Aset tidak ditemukan.");
  const foto = await query("SELECT id FROM asset_photos WHERE asset_id=$1 ORDER BY position", [id]);
  return { ...petaAsset(rows[0]), photos: foto.rows.map((f) => ({ id: f.id, url: FOTO(id, f.id) })) };
}

export async function ulasanAset(id, p) {
  const total = (await query("SELECT count(*) AS n FROM reviews WHERE asset_id=$1", [id])).rows[0].n;
  const { rows } = await query(
    `SELECT r.id, r.rating, r.comment, r.created_at, split_part(u.full_name, ' ', 1) AS reviewer
     FROM reviews r JOIN users u ON u.id=r.renter_id WHERE r.asset_id=$1
     ORDER BY r.created_at DESC LIMIT ${p.limit} OFFSET ${p.offset}`, [id],
  );
  return {
    total,
    items: rows.map((r) => ({ id: r.id, rating: r.rating, comment: r.comment, reviewer: r.reviewer, createdAt: r.created_at })),
  };
}

export async function ambilFoto(assetId, fotoId) {
  const { rows } = await query("SELECT mime_type, data FROM asset_photos WHERE id=$1 AND asset_id=$2", [fotoId, assetId]);
  if (!rows[0]) tidakAda("Foto tidak ditemukan.");
  return rows[0];
}

/* ---------------- Provider ---------------- */

async function kategoriUntuk(client, categoryId, priceUnit) {
  const k = (await client.query("SELECT * FROM categories WHERE id=$1", [categoryId])).rows[0];
  if (!k || !k.is_active) invalid("Kategori tidak ditemukan atau tidak aktif.");
  if (priceUnit === "hour" && !k.allows_hourly) invalid("Harga per jam hanya untuk kategori Ruang & Fasilitas Usaha.");
}

export async function asetSaya(userId, { status }) {
  const { rows } = await query(
    `${DASAR} WHERE a.provider_id = $1 ${status ? "AND a.status = $2" : ""} ORDER BY a.created_at DESC, a.id DESC`,
    status ? [userId, status] : [userId],
  );
  return rows.map((r) => petaAsset(r, { pemilik: true }));
}

async function milik(client, userId, assetId, kunci = false) {
  const { rows } = await client.query(`SELECT * FROM assets WHERE id=$1 AND deleted_at IS NULL ${kunci ? "FOR UPDATE" : ""}`, [assetId]);
  if (!rows[0] || rows[0].provider_id !== userId) tidakAda("Aset tidak ditemukan.");
  return rows[0];
}

export async function detailMilik(userId, assetId) {
  await milik({ query }, userId, assetId);
  const { rows } = await query(`${DASAR} WHERE a.id=$1`, [assetId]);
  const foto = await query("SELECT id, position FROM asset_photos WHERE asset_id=$1 ORDER BY position", [assetId]);
  return { ...petaAsset(rows[0], { pemilik: true }), photos: foto.rows.map((f) => ({ id: f.id, url: FOTO(assetId, f.id) })) };
}

export async function buatAset(userId, d) {
  return tx(async (c) => {
    await kategoriUntuk(c, d.categoryId, d.priceUnit);
    const { rows } = await c.query(
      `INSERT INTO assets (provider_id,category_id,title,description,specifications,price,price_unit,stock,location,address_detail,is_available,estimated_purchase_price)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [userId, d.categoryId, d.title, d.description, d.specifications, d.price, d.priceUnit, d.stock, d.location, d.addressDetail, d.isAvailable, d.estimatedPurchasePrice],
    );
    return rows[0].id;
  });
}

const PUNCAK = `
  SELECT COALESCE(max(s), 0) AS peak FROM (
    SELECT (SELECT COALESCE(sum(x.quantity), 0) FROM bookings x
            WHERE x.asset_id = b.asset_id AND (x.status = 'Paid' OR (x.status = 'Accepted' AND x.payment_due_at > now()))
              AND x.start_at <= b.start_at AND x.end_at > b.start_at) AS s
    FROM bookings b
    WHERE b.asset_id = $1 AND (b.status = 'Paid' OR (b.status = 'Accepted' AND b.payment_due_at > now())) AND b.end_at > now()
  ) t`;

export async function ubahAset(userId, assetId, d) {
  return tx(async (c) => {
    await milik(c, userId, assetId, true);
    await kategoriUntuk(c, d.categoryId, d.priceUnit);
    const puncak = (await c.query(PUNCAK, [assetId])).rows[0].peak;
    if (d.stock < puncak) konflik("STOCK_BELOW_RESERVED", `Stok tidak boleh di bawah ${puncak} unit yang sudah dipesan pada periode mendatang.`);
    await c.query(
      `UPDATE assets SET category_id=$2,title=$3,description=$4,specifications=$5,price=$6,price_unit=$7,
              stock=$8,location=$9,address_detail=$10,is_available=$11,estimated_purchase_price=$12,updated_at=now() WHERE id=$1`,
      [assetId, d.categoryId, d.title, d.description, d.specifications, d.price, d.priceUnit, d.stock, d.location, d.addressDetail, d.isAvailable, d.estimatedPurchasePrice],
    );
  });
}

export async function setStatusMilik(userId, assetId, status) {
  return tx(async (c) => {
    const a = await milik(c, userId, assetId, true);
    if (a.status === "moderated") dilarang("ASSET_MODERATED", "Aset dinonaktifkan Admin dan tidak dapat diubah statusnya.");
    await c.query("UPDATE assets SET status=$2, updated_at=now() WHERE id=$1", [assetId, status]);
  });
}

export async function hapusAset(userId, assetId) {
  return tx(async (c) => {
    await milik(c, userId, assetId, true);
    // Soft delete: baris tetap ada (riwayat booking & laporan utuh), tetapi aset hilang dari semua daftar.
    const berjalan = await c.query("SELECT 1 FROM bookings WHERE asset_id=$1 AND status IN ('Pending','Accepted','Paid') LIMIT 1", [assetId]);
    if (berjalan.rowCount) konflik("ASSET_HAS_ACTIVE_BOOKING", "Aset masih punya booking yang berjalan (menunggu, diterima, atau dibayar). Selesaikan atau batalkan dulu.");
    await c.query("UPDATE assets SET deleted_at=now(), status='inactive', is_available=FALSE, updated_at=now() WHERE id=$1", [assetId]);
  });
}

export async function tambahFoto(userId, assetId, dataBase64) {
  const foto = await olahFoto(dataBase64);
  return tx(async (c) => {
    await milik(c, userId, assetId, true);
    const pakai = new Set((await c.query("SELECT position FROM asset_photos WHERE asset_id=$1", [assetId])).rows.map((r) => r.position));
    const posisi = [0, 1, 2, 3, 4].find((n) => !pakai.has(n));
    if (posisi === undefined) konflik("PHOTO_LIMIT", "Maksimal 5 foto per aset.");
    const { rows } = await c.query(
      `INSERT INTO asset_photos (asset_id, position, mime_type, data, size_bytes) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [assetId, posisi, foto.mime, foto.data, foto.size],
    );
    return { id: rows[0].id, url: FOTO(assetId, rows[0].id), position: posisi };
  });
}

export async function hapusFoto(userId, assetId, fotoId) {
  return tx(async (c) => {
    await milik(c, userId, assetId, true);
    const r = await c.query("DELETE FROM asset_photos WHERE id=$1 AND asset_id=$2", [fotoId, assetId]);
    if (!r.rowCount) tidakAda("Foto tidak ditemukan.");
  });
}

/* ---------------- Admin ---------------- */

export async function daftarAdmin({ q, status }, p) {
  const w = ["TRUE"]; const v = [];
  if (status) { v.push(status); w.push(`a.status = $${v.length}`); }
  if (q) { v.push(`%${likeAman(q)}%`); w.push(`(a.title ILIKE $${v.length} OR u.full_name ILIKE $${v.length})`); }
  const where = w.join(" AND ");
  const total = (await query(`SELECT count(*) AS n FROM assets a JOIN users u ON u.id=a.provider_id WHERE a.deleted_at IS NULL AND ${where}`, v)).rows[0].n;
  const { rows } = await query(`${DASAR} WHERE ${where} ORDER BY a.created_at DESC, a.id DESC LIMIT ${p.limit} OFFSET ${p.offset}`, v);
  return { items: rows.map((r) => petaAsset(r, { pemilik: true })), total };
}

export async function moderasi(adminId, assetId, reason) {
  return tx(async (c) => {
    const a = (await c.query("SELECT * FROM assets WHERE id=$1 AND deleted_at IS NULL FOR UPDATE", [assetId])).rows[0];
    if (!a) tidakAda("Aset tidak ditemukan.");
    await c.query(`UPDATE assets SET status='moderated', moderation_reason=$2, updated_at=now() WHERE id=$1`, [assetId, reason]);
    await catatAdmin(c, adminId, "asset.moderate", "asset", assetId, { title: a.title, reason });
  });
}

export async function pulihkan(adminId, assetId) {
  return tx(async (c) => {
    const a = (await c.query("SELECT * FROM assets WHERE id=$1 AND deleted_at IS NULL FOR UPDATE", [assetId])).rows[0];
    if (!a) tidakAda("Aset tidak ditemukan.");
    if (a.status !== "moderated") konflik("NOT_MODERATED", "Aset ini tidak sedang dimoderasi.");
    await c.query(`UPDATE assets SET status='inactive', moderation_reason=NULL, updated_at=now() WHERE id=$1`, [assetId]);
    await catatAdmin(c, adminId, "asset.restore", "asset", assetId, { title: a.title });
  });
}
