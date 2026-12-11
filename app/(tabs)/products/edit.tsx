import { useFocusEffect, useLocalSearchParams, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { EmptyState } from '../../../src/components/EmptyState';
import { ProductForm } from '../../../src/components/ProductForm';
import { useCategories } from '../../../src/hooks/useDbData';
import type { ProductWithCategory } from '../../../src/domain/types';
import { getProductById } from '../../../src/repositories/productRepository';
import { updateProductData } from '../../../src/services/inventoryService';

export default function EditProductScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ id: string }>();
  const categories = useCategories();
  const [product, setProduct] = useState<ProductWithCategory | null>(null);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getProductById(db, Number(params.id))
        .then((row) => {
          if (!cancelled) {
            setProduct(row);
            setLoaded(true);
          }
        })
        .catch(() => {
          if (!cancelled) setLoaded(true);
        });
      return () => {
        cancelled = true;
      };
    }, [db, params.id]),
  );

  if (!loaded) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0F766E" />
      </View>
    );
  }
  if (!product) {
    return <EmptyState icon="package-variant" title="Producto no encontrado" message="Puede que haya sido eliminado." />;
  }

  return (
    <View style={styles.container}>
      <Text variant="bodyMedium" style={styles.stockNote}>
        Stock actual: {product.stock} (se ajusta solo con movimientos de entrada/salida)
      </Text>
      <ProductForm
        categories={categories}
        mode="edit"
        submitLabel="Guardar cambios"
        initial={{
          code: product.code,
          name: product.name,
          brand: product.brand,
          categoryId: product.category_id,
          stock: product.stock,
          minStock: product.min_stock,
          notes: product.notes,
        }}
        onSubmit={async (values) => {
          await updateProductData(db, product.id, values);
          router.back();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stockNote: { paddingHorizontal: 16, paddingTop: 14, opacity: 0.75 },
});
