import type { SQLiteDatabase } from 'expo-sqlite';
import type {
  Category,
  InventoryStats,
  ProductInput,
  ProductListFilters,
  ProductWithCategory,
} from '../domain/types';
import { codeLookupVariants, normalizeCode } from '../utils/barcode';

const PRODUCT_SELECT = `
  SELECT p.*, c.name AS category_name
  FROM products p
  JOIN categories c ON c.id = p.category_id
`;

export async function listCategories(db: SQLiteDatabase): Promise<Category[]> {
  return db.getAllAsync<Category>(
    'SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order, name',
  );
}

export async function listProducts(
  db: SQLiteDatabase,
  filters: ProductListFilters = {},
): Promise<ProductWithCategory[]> {
  const clauses: string[] = ['p.deleted_at IS NULL'];
  const params: (string | number)[] = [];

  const query = filters.query?.trim();
  if (query) {
    const pattern = `%${query.replace(/[%_\\]/g, '\\$&')}%`;
    clauses.push(`(p.name LIKE ? ESCAPE '\\' OR p.brand LIKE ? ESCAPE '\\' OR p.code LIKE ? ESCAPE '\\')`);
    params.push(pattern, pattern, pattern);
  }
  if (filters.categoryId != null) {
    clauses.push('p.category_id = ?');
    params.push(filters.categoryId);
  }
  if (filters.lowStockOnly) {
    clauses.push('p.stock <= p.min_stock');
  }

  return db.getAllAsync<ProductWithCategory>(
    `${PRODUCT_SELECT} WHERE ${clauses.join(' AND ')} ORDER BY p.name COLLATE NOCASE ASC`,
    params,
  );
}

export async function getProductById(
  db: SQLiteDatabase,
  id: number,
): Promise<ProductWithCategory | null> {
  return db.getFirstAsync<ProductWithCategory>(`${PRODUCT_SELECT} WHERE p.id = ?`, id);
}

/** Busca por código probando variantes UPC/EAN y mayúsculas. Incluye eliminados (para poder restaurarlos). */
export async function getProductByCode(
  db: SQLiteDatabase,
  rawCode: string,
): Promise<ProductWithCategory | null> {
  for (const variant of codeLookupVariants(rawCode)) {
    const found = await db.getFirstAsync<ProductWithCategory>(
      `${PRODUCT_SELECT} WHERE p.code = ?`,
      variant,
    );
    if (found) return found;
  }
  return null;
}

export async function isCodeTakenByOther(
  db: SQLiteDatabase,
  code: string,
  excludeId?: number,
): Promise<boolean> {
  for (const variant of codeLookupVariants(code)) {
    const row = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM products WHERE code = ?',
      variant,
    );
    if (row && row.id !== excludeId) return true;
  }
  return false;
}

export async function insertProduct(
  db: SQLiteDatabase,
  uuid: string,
  input: ProductInput,
  nowIso: string,
): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO products (uuid, code, name, brand, category_id, stock, min_stock, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    uuid,
    normalizeCode(input.code),
    input.name.trim(),
    input.brand.trim(),
    input.categoryId,
    input.stock,
    input.minStock,
    input.notes.trim(),
    nowIso,
    nowIso,
  );
  return Number(result.lastInsertRowId);
}

/** Actualiza datos generales. El stock solo cambia vía movimientos (inventoryService). */
export async function updateProduct(
  db: SQLiteDatabase,
  id: number,
  input: Omit<ProductInput, 'stock'>,
  nowIso: string,
): Promise<void> {
  await db.runAsync(
    `UPDATE products
     SET code = ?, name = ?, brand = ?, category_id = ?, min_stock = ?, notes = ?,
         updated_at = ?, sync_status = 'pending'
     WHERE id = ?`,
    normalizeCode(input.code),
    input.name.trim(),
    input.brand.trim(),
    input.categoryId,
    input.minStock,
    input.notes.trim(),
    nowIso,
    id,
  );
}

export async function softDeleteProduct(db: SQLiteDatabase, id: number, nowIso: string): Promise<void> {
  await db.runAsync(
    "UPDATE products SET deleted_at = ?, updated_at = ?, sync_status = 'pending' WHERE id = ?",
    nowIso,
    nowIso,
    id,
  );
}

export async function restoreProduct(db: SQLiteDatabase, id: number, nowIso: string): Promise<void> {
  await db.runAsync(
    "UPDATE products SET deleted_at = NULL, updated_at = ?, sync_status = 'pending' WHERE id = ?",
    nowIso,
    id,
  );
}

export async function listPendingProducts(
  db: SQLiteDatabase,
): Promise<ProductWithCategory[]> {
  return db.getAllAsync<ProductWithCategory>(
    `${PRODUCT_SELECT} WHERE p.sync_status = 'pending' ORDER BY p.updated_at ASC`,
  );
}

export async function getProductByUuid(
  db: SQLiteDatabase,
  uuid: string,
): Promise<ProductWithCategory | null> {
  return db.getFirstAsync<ProductWithCategory>(`${PRODUCT_SELECT} WHERE p.uuid = ?`, uuid);
}

export async function markProductSynced(db: SQLiteDatabase, uuid: string): Promise<void> {
  await db.runAsync("UPDATE products SET sync_status = 'synced' WHERE uuid = ?", uuid);
}

/** Inserta un producto remoto con stock 0; los movimientos remotos ajustarán el stock al bajar. */
export async function insertRemoteProduct(
  db: SQLiteDatabase,
  data: {
    uuid: string;
    code: string;
    name: string;
    brand: string;
    categoryId: number;
    minStock: number;
    notes: string;
    imageUri: string | null;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
  },
): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO products
       (uuid, code, name, brand, category_id, stock, min_stock, notes, image_uri,
        created_at, updated_at, deleted_at, sync_status)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, 'synced')`,
    data.uuid,
    data.code,
    data.name,
    data.brand,
    data.categoryId,
    data.minStock,
    data.notes,
    data.imageUri,
    data.createdAt,
    data.updatedAt,
    data.deletedAt,
  );
  return Number(result.lastInsertRowId);
}

/** Actualiza datos generales desde remoto (última escritura gana). El stock NO se toca aquí. */
export async function updateProductFromRemote(
  db: SQLiteDatabase,
  id: number,
  data: {
    code: string;
    name: string;
    brand: string;
    categoryId: number;
    minStock: number;
    notes: string;
    imageUri: string | null;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
  },
): Promise<void> {
  await db.runAsync(
    `UPDATE products
     SET code = ?, name = ?, brand = ?, category_id = ?, min_stock = ?, notes = ?,
         image_uri = ?, created_at = ?, updated_at = ?, deleted_at = ?, sync_status = 'synced'
     WHERE id = ?`,
    data.code,
    data.name,
    data.brand,
    data.categoryId,
    data.minStock,
    data.notes,
    data.imageUri,
    data.createdAt,
    data.updatedAt,
    data.deletedAt,
    id,
  );
}

/** Ajusta stock por un movimiento remoto ya aplicado localmente. */
export async function setProductStockSynced(
  db: SQLiteDatabase,
  id: number,
  stock: number,
  nowIso: string,
): Promise<void> {
  await db.runAsync(
    "UPDATE products SET stock = ?, updated_at = ?, sync_status = 'synced' WHERE id = ?",
    stock,
    nowIso,
    id,
  );
}

export async function countMovements(db: SQLiteDatabase, productId: number): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM stock_movements WHERE product_id = ?',
    productId,
  );
  return row?.count ?? 0;
}

export async function getStats(db: SQLiteDatabase): Promise<InventoryStats> {
  const row = await db.getFirstAsync<{
    total: number;
    units: number;
    low: number;
    out: number;
  }>(`
    SELECT
      COUNT(*) AS total,
      COALESCE(SUM(stock), 0) AS units,
      SUM(CASE WHEN stock <= min_stock THEN 1 ELSE 0 END) AS low,
      SUM(CASE WHEN stock = 0 THEN 1 ELSE 0 END) AS out
    FROM products WHERE deleted_at IS NULL
  `);
  return {
    totalProducts: row?.total ?? 0,
    totalUnits: row?.units ?? 0,
    lowStockCount: row?.low ?? 0,
    outOfStockCount: row?.out ?? 0,
  };
}
