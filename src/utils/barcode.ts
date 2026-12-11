/**
 * Normalización de códigos para evitar duplicados entre formatos:
 * un UPC-A (12 dígitos) y su equivalente EAN-13 (13 dígitos con 0 inicial)
 * son el mismo producto, así que se guardan y buscan en forma canónica.
 */
export function normalizeCode(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, '');
  // UPC-A de 12 dígitos -> EAN-13 agregando 0 al inicio
  if (/^\d{12}$/.test(cleaned)) return `0${cleaned}`;
  return cleaned;
}

/** Variantes a probar al buscar un código (incluye la forma digitada tal cual). */
export function codeLookupVariants(raw: string): string[] {
  const cleaned = raw.trim().replace(/\s+/g, '');
  const variants = new Set<string>();
  if (!cleaned) return [];
  variants.add(normalizeCode(cleaned));
  variants.add(cleaned);
  // EAN-13 que empieza en 0 -> su UPC-A sin el 0
  if (/^0\d{12}$/.test(cleaned)) variants.add(cleaned.slice(1));
  // SKU alfanumérico en mayúsculas/minúsculas
  variants.add(cleaned.toUpperCase());
  variants.add(cleaned.toLowerCase());
  return [...variants];
}
