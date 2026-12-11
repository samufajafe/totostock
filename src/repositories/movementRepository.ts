import type { SQLiteDatabase } from 'expo-sqlite';
import type { MovementType, MovementWithProduct, StockMovement } from '../domain/types';

export async function insertMovement(
  db: SQLiteDatabase,
  data: {
    uuid: string;
    productId: number;
    type: MovementType;
    quantity: number;
    stockBefore: number;
    stockAfter: number;
    reason: string;
    note: string;
    createdAt: string;
  },
): Promise<void> {
  await db.runAsync(
    `INSERT INTO stock_movements
       (uuid, product_id, type, quantity, stock_before, stock_after, reason, note, created_at, sync_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
    data.uuid,
    data.productId,
    data.type,
    data.quantity,
    data.stockBefore,
    data.stockAfter,
    data.reason.trim(),
    data.note.trim(),
    data.createdAt,
  );
}

export async function listPendingMovements(db: SQLiteDatabase): Promise<StockMovement[]> {
  return db.getAllAsync<StockMovement>(
    "SELECT * FROM stock_movements WHERE sync_status = 'pending' ORDER BY created_at ASC, id ASC",
  );
}

export async function getMovementByUuid(
  db: SQLiteDatabase,
  uuid: string,
): Promise<StockMovement | null> {
  return db.getFirstAsync<StockMovement>('SELECT * FROM stock_movements WHERE uuid = ?', uuid);
}

export async function insertSyncedMovement(
  db: SQLiteDatabase,
  data: {
    uuid: string;
    productId: number;
    type: MovementType;
    quantity: number;
    stockBefore: number;
    stockAfter: number;
    reason: string;
    note: string;
    createdAt: string;
  },
): Promise<void> {
  await db.runAsync(
    `INSERT INTO stock_movements
       (uuid, product_id, type, quantity, stock_before, stock_after, reason, note, created_at, sync_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')`,
    data.uuid,
    data.productId,
    data.type,
    data.quantity,
    data.stockBefore,
    data.stockAfter,
    data.reason,
    data.note,
    data.createdAt,
  );
}

export async function markMovementSynced(db: SQLiteDatabase, uuid: string): Promise<void> {
  await db.runAsync("UPDATE stock_movements SET sync_status = 'synced' WHERE uuid = ?", uuid);
}

export async function listMovementsByProduct(
  db: SQLiteDatabase,
  productId: number,
): Promise<StockMovement[]> {
  return db.getAllAsync<StockMovement>(
    'SELECT * FROM stock_movements WHERE product_id = ? ORDER BY created_at DESC, id DESC',
    productId,
  );
}

export async function listRecentMovements(
  db: SQLiteDatabase,
  limit = 10,
): Promise<MovementWithProduct[]> {
  return db.getAllAsync<MovementWithProduct>(
    `SELECT m.*, p.name AS product_name, p.code AS product_code
     FROM stock_movements m
     JOIN products p ON p.id = m.product_id
     WHERE p.deleted_at IS NULL
     ORDER BY m.created_at DESC, m.id DESC
     LIMIT ?`,
    limit,
  );
}
