import * as v from "./validate.js";
import { invalid } from "./http.js";

export function skemaAset(body) {
  v.objek(body, ["categoryId", "title", "description", "specifications", "price", "priceUnit", "stock", "location", "addressDetail", "isAvailable", "estimatedPurchasePrice"]);
  const isAvailable = body.isAvailable ?? true;
  if (typeof isAvailable !== "boolean") invalid("isAvailable wajib true/false.");
  return {
    categoryId: v.id(body.categoryId, "categoryId"),
    title: v.teks(body.title, "title", 3, 120),
    description: v.teks(body.description, "description", 10, 3000),
    specifications: v.teks(body.specifications, "specifications", 0, 3000, { opsional: true }),
    price: v.bulat(body.price, "price", 1000, 100_000_000_000),
    priceUnit: v.salahSatu(body.priceUnit, "priceUnit", ["day", "hour"]),
    stock: v.bulat(body.stock, "stock", 1, 1000),
    location: v.teks(body.location, "location", 2, 100),
    addressDetail: v.teks(body.addressDetail, "addressDetail", 0, 300, { opsional: true }),
    isAvailable,
    // Opsional; dipakai hanya untuk indikator penghematan penyewa (simulasi).
    estimatedPurchasePrice: body.estimatedPurchasePrice === undefined || body.estimatedPurchasePrice === null || body.estimatedPurchasePrice === ""
      ? null : v.bulat(body.estimatedPurchasePrice, "estimatedPurchasePrice", 1000, 100_000_000_000),
  };
}

export function skemaKategori(body) {
  v.objek(body, ["slug", "name", "description", "allowsHourly", "isActive", "sortOrder"]);
  const slug = v.teks(body.slug, "slug", 3, 80).toLowerCase();
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) invalid("slug hanya boleh huruf kecil, angka, dan tanda hubung.");
  for (const k of ["allowsHourly", "isActive"]) {
    if (body[k] !== undefined && typeof body[k] !== "boolean") invalid(`${k} wajib true/false.`);
  }
  return {
    slug,
    name: v.teks(body.name, "name", 3, 80),
    description: v.teks(body.description, "description", 0, 300, { opsional: true }),
    allowsHourly: body.allowsHourly ?? false,
    isActive: body.isActive ?? true,
    sortOrder: body.sortOrder === undefined ? 0 : v.bulat(body.sortOrder, "sortOrder", 0, 1000),
  };
}

export function skemaBooking(body) {
  v.objek(body, ["assetId", "quantity", "startDate", "endDate", "startAt", "endAt", "notes"]);
  return {
    ...body,
    assetId: v.id(body.assetId, "assetId"),
    quantity: v.bulat(body.quantity, "quantity", 1, 1000),
    notes: v.teks(body.notes, "notes", 0, 500, { opsional: true }),
  };
}

export const alasan = (body, nama = "reason", min = 3, max = 300) => {
  v.objek(body ?? {}, [nama]);
  return v.teks(body?.[nama], nama, min, max);
};
