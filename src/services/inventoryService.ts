import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { MovementType, ProductInput } from '../domain/types';
import { insertMovement } from '../repositories/movementRepository';
import {
  getProductById,
  insertProduct,
  isCodeTakenByOther,
  softDeleteProduct,
  updateProduct,
} from '../repositories/productRepository';

const nowIso = () => new Date().toISOString();
const newUuid = () => Crypto.randomUUID();

/**
 * Toda operación que toca stock corre en una transacción:
 * se valida, se actualiza products.stock y se registra el movimiento.
 * Si algo falla, no queda el stock cambiado sin su movimiento (ni al revés).
 */
export async function createProduct(db: SQLiteDatabase, input: ProductInput): Promise<number> {
  if (await isCodeTakenByOther(db, input.code)) {
    throw new Error('Ya existe un producto con ese código.');
  }
  let productId = 0;
  await db.withTransactionAsync(async () => {
    const now = nowIso();
    productId = await insertProduct(db, newUuid(), input, now);
    if (input.stock > 0) {
      await insertMovement(db, {
        uuid: newUuid(),
        productId,
        type: 'entrada',
        quantity: input.stock,
        stockBefore: 0,
        stockAfter: input.stock,
        reason: 'Stock inicial',
        note: '',
        createdAt: now,
      });
    }
  });
  return productId;
}

export async function updateProductData(
  db: SQLiteDatabase,
  id: number,
  input: Omit<ProductInput, 'stock'>,
): Promise<void> {
  const existing = await getProductById(db, id);
  if (!existing || existing.deleted_at) throw new Error('Producto no encontrado.');
  if (await isCodeTakenByOther(db, input.code, id)) {
    throw new Error('Ya existe otro producto con ese código.');
  }
  await updateProduct(db, id, input, nowIso());
}

export interface ApplyMovementInput {
  productId: number;
  type: MovementType;
  /**
   * entrada/salida: magnitud positiva (>0).
   * ajuste: nuevo stock objetivo (>=0); el delta se calcula contra el stock actual.
   */
  quantity: number;
  reason: string;
  note?: string;
}

export async function applyMovement(db: SQLiteDatabase, input: ApplyMovementInput): Promise<void> {
  await db.withTransactionAsync(async () => {
    const product = await getProductById(db, input.productId);
    if (!product || product.deleted_at) throw new Error('Producto no encontrado.');

    let delta: number;
    let reason = input.reason;
    if (input.type === 'entrada') {
      if (input.quantity <= 0) throw new Error('La cantidad de entrada debe ser mayor que cero.');
      delta = input.quantity;
    } else if (input.type === 'salida') {
      if (input.quantity <= 0) throw new Error('La cantidad de salida debe ser mayor que cero.');
      delta = -input.quantity;
      if (!reason) reason = 'Salida de inventario';
    } else {
      // ajuste por conteo: input.quantity es el stock objetivo
      if (input.quantity < 0) throw new Error('El stock objetivo no puede ser negativo.');
      delta = input.quantity - product.stock;
      if (delta === 0) throw new Error('El stock objetivo es igual al stock actual.');
      if (!reason) reason = 'Conteo físico';
    }

    const stockAfter = product.stock + delta;
    if (stockAfter < 0) {
      throw new Error(
        `Stock insuficiente: hay ${product.stock} y se intentan sacar ${Math.abs(delta)}.`,
      );
    }

    const now = nowIso();
    await db.runAsync(
      "UPDATE products SET stock = ?, updated_at = ?, sync_status = 'pending' WHERE id = ?",
      stockAfter,
      now,
      product.id,
    );
    await insertMovement(db, {
      uuid: newUuid(),
      productId: product.id,
      type: input.type,
      quantity: delta,
      stockBefore: product.stock,
      stockAfter,
      reason,
      note: input.note ?? '',
      createdAt: now,
    });
  });
}

/** Atajo +1 / -1 desde el detalle o tras escanear. */
export async function quickAdjust(
  db: SQLiteDatabase,
  productId: number,
  delta: 1 | -1,
): Promise<void> {
  await applyMovement(db, {
    productId,
    type: delta > 0 ? 'entrada' : 'salida',
    quantity: 1,
    reason: delta > 0 ? 'Ingreso rápido (+1)' : 'Salida rápida (−1)',
  });
}

export async function deleteProduct(db: SQLiteDatabase, id: number): Promise<void> {
  const existing = await getProductById(db, id);
  if (!existing) throw new Error('Producto no encontrado.');
  await softDeleteProduct(db, id, nowIso());
}
