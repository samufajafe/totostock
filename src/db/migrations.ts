import type { SQLiteDatabase } from 'expo-sqlite';
import { SEED_CATEGORIES } from '../domain/constants';

export const DATABASE_NAME = 'ciclo-inventario.db';
const DATABASE_VERSION = 2;

export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`PRAGMA journal_mode = WAL;`);
  await db.execAsync(`PRAGMA foreign_keys = ON;`);

  const result = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let currentVersion = result?.user_version ?? 0;

  if (currentVersion >= DATABASE_VERSION) return;

  if (currentVersion === 0) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        is_active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uuid TEXT NOT NULL UNIQUE,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        brand TEXT NOT NULL DEFAULT '',
        category_id INTEGER NOT NULL REFERENCES categories(id),
        stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
        min_stock INTEGER NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
        notes TEXT NOT NULL DEFAULT '',
        image_uri TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        sync_status TEXT NOT NULL DEFAULT 'pending'
      );

      CREATE TABLE IF NOT EXISTS stock_movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uuid TEXT NOT NULL UNIQUE,
        product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
        type TEXT NOT NULL CHECK (type IN ('entrada', 'salida', 'ajuste')),
        quantity INTEGER NOT NULL CHECK (quantity != 0),
        stock_before INTEGER NOT NULL,
        stock_after INTEGER NOT NULL,
        reason TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
      CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
      CREATE INDEX IF NOT EXISTS idx_products_deleted ON products(deleted_at);
      CREATE INDEX IF NOT EXISTS idx_movements_product_date
        ON stock_movements(product_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_movements_date ON stock_movements(created_at DESC);
    `);

    for (let i = 0; i < SEED_CATEGORIES.length; i++) {
      await db.runAsync(
        'INSERT OR IGNORE INTO categories (name, sort_order) VALUES (?, ?)',
        SEED_CATEGORIES[i],
        i,
      );
    }
    currentVersion = 1;
  }

  if (currentVersion === 1) {
    // v2: sincronización con Firebase (código de taller, última sync) y estado de sync en movimientos
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      ALTER TABLE stock_movements ADD COLUMN sync_status TEXT NOT NULL DEFAULT 'pending';
      CREATE INDEX IF NOT EXISTS idx_movements_sync ON stock_movements(sync_status);
      CREATE INDEX IF NOT EXISTS idx_products_sync ON products(sync_status);
    `);
    currentVersion = 2;
  }

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}
