export const SEED_CATEGORIES = [
  'Llantas/Neumáticos',
  'Frenos',
  'Transmisión',
  'Accesorios',
  'Bicicletas',
  'Herramientas',
  'Otros',
] as const;

export const MOVEMENT_TYPE_LABEL: Record<string, string> = {
  entrada: 'Entrada',
  salida: 'Salida',
  ajuste: 'Ajuste',
};

export const REASON_SUGGESTIONS: Record<string, string[]> = {
  entrada: ['Compra a proveedor', 'Devolución', 'Stock inicial'],
  salida: ['Uso en taller', 'Despacho', 'Merma / daño'],
  ajuste: ['Conteo físico', 'Corrección de inventario'],
};

export function isLowStock(stock: number, minStock: number): boolean {
  return stock <= minStock;
}
