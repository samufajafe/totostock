import { getApps } from '@react-native-firebase/app';
import { getAuth, signInAnonymously } from '@react-native-firebase/auth';
import {
  collection,
  doc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';
import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { MovementType } from '../domain/types';
import {
  getMovementByUuid,
  insertSyncedMovement,
  listPendingMovements,
  markMovementSynced,
} from '../repositories/movementRepository';
import {
  getProductByCode,
  getProductById,
  getProductByUuid,
  insertRemoteProduct,
  listCategories,
  listPendingProducts,
  markProductSynced,
  setProductStockSynced,
  updateProductFromRemote,
} from '../repositories/productRepository';
import { getSetting, setSetting } from '../repositories/settingsRepository';

const KEY_WORKSHOP = 'workshop_id';
const KEY_LAST_SYNC = 'last_sync_at';
const KEY_PULL_PRODUCTS = 'last_pull_products_at';
const KEY_PULL_MOVEMENTS = 'last_pull_movements_at';
const EPOCH = '1970-01-01T00:00:00.000Z';

export interface CloudStatus {
  configured: boolean;
  workshopId: string | null;
  lastSyncAt: string | null;
  pendingProducts: number;
  pendingMovements: number;
}

export interface SyncResult {
  pushedProducts: number;
  pushedMovements: number;
  pulledProducts: number;
  pulledMovements: number;
  workshopId: string;
}

interface RemoteProduct {
  uuid: string;
  code: string;
  name: string;
  brand: string;
  category_name: string;
  min_stock: number;
  notes: string;
  image_uri?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

interface RemoteMovement {
  uuid: string;
  product_uuid: string;
  type: MovementType;
  quantity: number;
  reason: string;
  note: string;
  created_at: string;
}

/**
 * Firebase solo está disponible en compilaciones que incluyen
 * google-services.json válido (APK de CI / dev build). En Expo Go el módulo
 * nativo no existe: getApps() lanza y lo tratamos como "no configurado".
 */
export function isFirebaseConfigured(): boolean {
  try {
    return getApps().length > 0;
  } catch {
    return false;
  }
}

async function generateWorkshopId(): Promise<string> {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = await Crypto.getRandomBytesAsync(8);
  const suffix = Array.from(bytes)
    .map((b) => alphabet[b % alphabet.length])
    .join('');
  return `TALLER-${suffix}`;
}

export async function getOrCreateWorkshopId(db: SQLiteDatabase): Promise<string> {
  const existing = await getSetting(db, KEY_WORKSHOP);
  if (existing) return existing;
  const created = await generateWorkshopId();
  await setSetting(db, KEY_WORKSHOP, created);
  return created;
}

/** Un segundo teléfono puede unirse al mismo inventario usando el código del primero. */
export async function joinWorkshop(db: SQLiteDatabase, rawCode: string): Promise<string> {
  const code = rawCode.trim().toUpperCase().replace(/\s+/g, '');
  if (!/^[A-Z0-9-]{4,32}$/.test(code)) {
    throw new Error('El código del taller no es válido. Revisa que esté completo.');
  }
  await setSetting(db, KEY_WORKSHOP, code);
  await setSetting(db, KEY_PULL_PRODUCTS, EPOCH);
  await setSetting(db, KEY_PULL_MOVEMENTS, EPOCH);
  await setSetting(db, KEY_LAST_SYNC, EPOCH);
  return code;
}

export async function getCloudStatus(db: SQLiteDatabase): Promise<CloudStatus> {
  const [workshopId, lastSyncAt, pendingProducts, pendingMovements] = await Promise.all([
    getSetting(db, KEY_WORKSHOP),
    getSetting(db, KEY_LAST_SYNC),
    listPendingProducts(db),
    listPendingMovements(db),
  ]);
  return {
    configured: isFirebaseConfigured(),
    workshopId,
    lastSyncAt: lastSyncAt && lastSyncAt !== EPOCH ? lastSyncAt : null,
    pendingProducts: pendingProducts.length,
    pendingMovements: pendingMovements.length,
  };
}

async function ensureSignedIn(): Promise<void> {
  const auth = getAuth();
  if (!auth.currentUser) {
    await signInAnonymously(auth);
  }
}

/**
 * Sincronización offline-first:
 * - SQLite sigue siendo la fuente de verdad local; sin red la app funciona igual.
 * - Productos: última escritura gana por updated_at (campos generales, no el stock).
 * - Movimientos: registro que se fusiona por uuid; el stock local se ajusta con cada
 *   movimiento remoto nuevo, así entradas/salidas de dos teléfonos suman correctamente.
 * - Todo push usa el uuid como id de documento: reintentar es idempotente.
 */
export async function syncNow(db: SQLiteDatabase): Promise<SyncResult> {
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase no está configurado en esta compilación. Usa el APK generado por GitHub Actions con google-services.json real.',
    );
  }

  const firestore = getFirestore();
  const result: SyncResult = {
    pushedProducts: 0,
    pushedMovements: 0,
    pulledProducts: 0,
    pulledMovements: 0,
    workshopId: await getOrCreateWorkshopId(db),
  };
  const wid = result.workshopId;
  const productsRef = collection(firestore, 'workshops', wid, 'products');
  const movementsRef = collection(firestore, 'workshops', wid, 'movements');

  await ensureSignedIn();

  // ---------- BAJAR productos ----------
  const lastPullProducts = (await getSetting(db, KEY_PULL_PRODUCTS)) ?? EPOCH;
  const productSnapshot = await getDocs(
    query(productsRef, where('updated_at', '>', lastPullProducts), orderBy('updated_at', 'asc')),
  );
  const categories = await listCategories(db);
  const fallbackCategoryId =
    categories.find((c) => c.name === 'Otros')?.id ?? categories[0]?.id ?? 1;
  let newestProductAt = lastPullProducts;

  for (const docSnap of productSnapshot.docs) {
    const remote = docSnap.data() as RemoteProduct;
    if (!remote.uuid || !remote.code) continue;
    newestProductAt = remote.updated_at > newestProductAt ? remote.updated_at : newestProductAt;
    const categoryId =
      categories.find((c) => c.name === remote.category_name)?.id ?? fallbackCategoryId;
    const remoteData = {
      code: remote.code,
      name: remote.name ?? '',
      brand: remote.brand ?? '',
      categoryId,
      minStock: remote.min_stock ?? 0,
      notes: remote.notes ?? '',
      imageUri: remote.image_uri ?? null,
      createdAt: remote.created_at ?? remote.updated_at,
      updatedAt: remote.updated_at,
      deletedAt: remote.deleted_at ?? null,
    };
    try {
      const localByUuid = await getProductByUuid(db, remote.uuid);
      if (!localByUuid) {
        const localByCode = await getProductByCode(db, remote.code);
        if (!localByCode) {
          await insertRemoteProduct(db, { uuid: remote.uuid, ...remoteData });
          result.pulledProducts++;
        }
      } else if (remote.updated_at > localByUuid.updated_at) {
        await updateProductFromRemote(db, localByUuid.id, remoteData);
        result.pulledProducts++;
      }
    } catch {
      // Colisión de código único u otro conflicto: se omite este registro y se sigue.
    }
  }
  await setSetting(db, KEY_PULL_PRODUCTS, newestProductAt);

  // ---------- BAJAR movimientos ----------
  const lastPullMovements = (await getSetting(db, KEY_PULL_MOVEMENTS)) ?? EPOCH;
  const movementSnapshot = await getDocs(
    query(movementsRef, where('created_at', '>', lastPullMovements), orderBy('created_at', 'asc')),
  );
  let newestMovementAt = lastPullMovements;

  for (const docSnap of movementSnapshot.docs) {
    const remote = docSnap.data() as RemoteMovement;
    if (!remote.uuid || !remote.product_uuid) continue;
    newestMovementAt = remote.created_at > newestMovementAt ? remote.created_at : newestMovementAt;
    const alreadyHere = await getMovementByUuid(db, remote.uuid);
    if (alreadyHere) continue;
    const product = await getProductByUuid(db, remote.product_uuid);
    if (!product) continue; // el producto aún no llegó; se reintentará en la próxima sync completa
    const stockAfter = Math.max(0, product.stock + remote.quantity);
    await db.withTransactionAsync(async () => {
      await insertSyncedMovement(db, {
        uuid: remote.uuid,
        productId: product.id,
        type: remote.type,
        quantity: remote.quantity,
        stockBefore: product.stock,
        stockAfter,
        reason: remote.reason ?? '',
        note: remote.note ?? '',
        createdAt: remote.created_at,
      });
      await setProductStockSynced(db, product.id, stockAfter, new Date().toISOString());
    });
    result.pulledMovements++;
  }
  await setSetting(db, KEY_PULL_MOVEMENTS, newestMovementAt);

  // ---------- SUBIR productos pendientes ----------
  const pendingProducts = await listPendingProducts(db);
  for (let i = 0; i < pendingProducts.length; i += 400) {
    const chunk = pendingProducts.slice(i, i + 400);
    const batch = writeBatch(firestore);
    for (const product of chunk) {
      batch.set(doc(productsRef, product.uuid), {
        uuid: product.uuid,
        code: product.code,
        name: product.name,
        brand: product.brand,
        category_id: product.category_id,
        category_name: product.category_name,
        stock: product.stock,
        min_stock: product.min_stock,
        notes: product.notes,
        image_uri: product.image_uri,
        created_at: product.created_at,
        updated_at: product.updated_at,
        deleted_at: product.deleted_at,
      });
    }
    await batch.commit();
    for (const product of chunk) await markProductSynced(db, product.uuid);
    result.pushedProducts += chunk.length;
  }

  // ---------- SUBIR movimientos pendientes ----------
  const pendingMovements = await listPendingMovements(db);
  for (let i = 0; i < pendingMovements.length; i += 400) {
    const chunk = pendingMovements.slice(i, i + 400);
    const batch = writeBatch(firestore);
    for (const movement of chunk) {
      const product = await getProductById(db, movement.product_id);
      batch.set(doc(movementsRef, movement.uuid), {
        uuid: movement.uuid,
        product_uuid: product?.uuid ?? null,
        type: movement.type,
        quantity: movement.quantity,
        stock_before: movement.stock_before,
        stock_after: movement.stock_after,
        reason: movement.reason,
        note: movement.note,
        created_at: movement.created_at,
      });
    }
    await batch.commit();
    for (const movement of chunk) await markMovementSynced(db, movement.uuid);
    result.pushedMovements += chunk.length;
  }

  await setSetting(db, KEY_LAST_SYNC, new Date().toISOString());
  return result;
}
