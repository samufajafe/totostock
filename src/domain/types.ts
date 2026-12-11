export type MovementType = 'entrada' | 'salida' | 'ajuste';

export interface Category {
  id: number;
  name: string;
  sort_order: number;
  is_active: number;
}

export interface Product {
  id: number;
  uuid: string;
  code: string;
  name: string;
  brand: string;
  category_id: number;
  stock: number;
  min_stock: number;
  notes: string;
  image_uri: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: string;
}

export interface ProductWithCategory extends Product {
  category_name: string;
}

export interface StockMovement {
  id: number;
  uuid: string;
  product_id: number;
  type: MovementType;
  /** Con signo: entrada +n, salida -n, ajuste ±n */
  quantity: number;
  stock_before: number;
  stock_after: number;
  reason: string;
  note: string;
  created_at: string;
  sync_status: string;
}

export interface MovementWithProduct extends StockMovement {
  product_name: string;
  product_code: string;
}

export interface InventoryStats {
  totalProducts: number;
  totalUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface ProductInput {
  code: string;
  name: string;
  brand: string;
  categoryId: number;
  stock: number;
  minStock: number;
  notes: string;
}

export interface ProductListFilters {
  query?: string;
  categoryId?: number | null;
  lowStockOnly?: boolean;
}
