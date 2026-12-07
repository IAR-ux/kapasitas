import { query } from "../db/tx.js";
import { konflik, tidakAda } from "../lib/http.js";
import { catatAdmin } from "./logs.js";
import { tx } from "../db/tx.js";

const peta = (r) => ({
  id: r.id, slug: r.slug, name: r.name, description: r.description,
  allowsHourly: r.allows_hourly, isActive: r.is_active, sortOrder: r.sort_order,
  ...(r.asset_count !== undefined ? { assetCount: r.asset_count } : {}),
  ...(r.cities !== undefined ? { cities: r.cities ?? [] } : {}),
});

export async function daftarPublik() {
  const { rows } = await query(
    `SELECT c.*,
       (SELECT count(*) FROM assets a JOIN users u ON u.id=a.provider_id
         WHERE a.category_id=c.id AND a.deleted_at IS NULL AND a.status='active' AND a.is_available AND u.is_active) AS asset_count,
       (SELECT array_agg(t.loc) FROM (
          SELECT DISTINCT a.location AS loc FROM assets a JOIN users u ON u.id=a.provider_id
          WHERE a.category_id=c.id AND a.deleted_at IS NULL AND a.status='active' AND a.is_available AND u.is_active ORDER BY 1 LIMIT 4) t) AS cities
     FROM categories c WHERE c.is_active ORDER BY c.sort_order, c.id`,
  );
  return rows.map(peta);
}

export async function daftarAdmin() {
  const { rows } = await query(
    `SELECT c.*, (SELECT count(*) FROM assets a WHERE a.category_id=c.id AND a.deleted_at IS NULL) AS asset_count
     FROM categories c ORDER BY c.sort_order, c.id`,
  );
  return rows.map(peta);
}

export async function buat(adminId, d) {
  return tx(async (c) => {
    try {
      const { rows } = await c.query(
        `INSERT INTO categories (slug,name,description,allows_hourly,sort_order) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [d.slug, d.name, d.description, d.allowsHourly, d.sortOrder],
      );
      await catatAdmin(c, adminId, "category.create", "category", rows[0].id, { name: d.name });
      return peta(rows[0]);
    } catch (e) {
      if (e.code === "23505") konflik("CATEGORY_EXISTS", "Nama atau slug kategori sudah dipakai.");
      throw e;
    }
  });
}

export async function ubah(adminId, id, d) {
  return tx(async (c) => {
    const lama = (await c.query("SELECT * FROM categories WHERE id=$1 FOR UPDATE", [id])).rows[0];
    if (!lama) tidakAda("Kategori tidak ditemukan.");
    if (lama.allows_hourly && !d.allowsHourly) {
      const pakai = await c.query("SELECT 1 FROM assets WHERE category_id=$1 AND price_unit='hour' LIMIT 1", [id]);
      if (pakai.rowCount) konflik("CATEGORY_IN_USE", "Masih ada aset berharga per jam di kategori ini.");
    }
    try {
      const { rows } = await c.query(
        `UPDATE categories SET slug=$2,name=$3,description=$4,allows_hourly=$5,is_active=$6,sort_order=$7 WHERE id=$1 RETURNING *`,
        [id, d.slug, d.name, d.description, d.allowsHourly, d.isActive, d.sortOrder],
      );
      await catatAdmin(c, adminId, "category.update", "category", id, { name: d.name, isActive: d.isActive });
      return peta(rows[0]);
    } catch (e) {
      if (e.code === "23505") konflik("CATEGORY_EXISTS", "Nama atau slug kategori sudah dipakai.");
      throw e;
    }
  });
}

export async function hapus(adminId, id) {
  return tx(async (c) => {
    const lama = (await c.query("SELECT * FROM categories WHERE id=$1 FOR UPDATE", [id])).rows[0];
    if (!lama) tidakAda("Kategori tidak ditemukan.");
    const pakai = await c.query("SELECT 1 FROM assets WHERE category_id=$1 LIMIT 1", [id]);
    if (pakai.rowCount) konflik("CATEGORY_IN_USE", "Kategori sudah dipakai aset. Nonaktifkan saja.");
    await c.query("DELETE FROM categories WHERE id=$1", [id]);
    await catatAdmin(c, adminId, "category.delete", "category", id, { name: lama.name });
  });
}
