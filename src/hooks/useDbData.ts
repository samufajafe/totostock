import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import type { Category } from '../domain/types';
import { listCategories } from '../repositories/productRepository';

/** Categorías activas; se recargan cada vez que la pantalla toma foco. */
export function useCategories(): Category[] {
  const db = useSQLiteContext();
  const [categories, setCategories] = useState<Category[]>([]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      listCategories(db)
        .then((rows) => {
          if (!cancelled) setCategories(rows);
        })
        .catch(() => undefined);
      return () => {
        cancelled = true;
      };
    }, [db]),
  );

  return categories;
}
