import { useFocusEffect, useLocalSearchParams, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { Chip, FAB, Searchbar, Switch, Text } from 'react-native-paper';
import { EmptyState } from '../../../src/components/EmptyState';
import { ProductCard } from '../../../src/components/ProductCard';
import { useCategories } from '../../../src/hooks/useDbData';
import { listProducts } from '../../../src/repositories/productRepository';
import type { ProductWithCategory } from '../../../src/domain/types';

export default function ProductsScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ low?: string }>();
  const categories = useCategories();
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [products, setProducts] = useState<ProductWithCategory[]>([]);
  const [loaded, setLoaded] = useState(false);

  // deep-link desde Inicio: /products?low=1
  useFocusEffect(
    useCallback(() => {
      if (params.low === '1') setLowStockOnly(true);
    }, [params.low]),
  );

  const reload = useCallback(async () => {
    const rows = await listProducts(db, { query, categoryId, lowStockOnly });
    setProducts(rows);
    setLoaded(true);
  }, [db, query, categoryId, lowStockOnly]);

  // Búsqueda con debounce simple
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const timer = setTimeout(() => {
        reload().catch(() => {
          if (!cancelled) setLoaded(true);
        });
      }, query ? 250 : 0);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }, [reload, query]),
  );

  const resultCount = useMemo(() => products.length, [products]);

  return (
    <View style={styles.container}>
      <Searchbar
        placeholder="Buscar por nombre, marca o código"
        value={query}
        onChangeText={setQuery}
        style={styles.search}
        icon="magnify"
        clearIcon="close"
        onClearIconPress={() => setQuery('')}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
        <Chip selected={categoryId === null} onPress={() => setCategoryId(null)} showSelectedOverlay>
          Todas
        </Chip>
        {categories.map((category) => (
          <Chip
            key={category.id}
            selected={categoryId === category.id}
            onPress={() => setCategoryId(categoryId === category.id ? null : category.id)}
            showSelectedOverlay
          >
            {category.name}
          </Chip>
        ))}
      </ScrollView>

      <View style={styles.lowRow}>
        <Text variant="bodyMedium">Solo stock bajo / agotados</Text>
        <Switch value={lowStockOnly} onValueChange={setLowStockOnly} color="#0F766E" />
      </View>

      <Text variant="bodySmall" style={styles.count}>
        {loaded ? `${resultCount} producto${resultCount === 1 ? '' : 's'}` : ''}
      </Text>

      {loaded && products.length === 0 ? (
        <EmptyState
          icon="package-variant"
          title="Sin resultados"
          message="No hay productos con esos criterios. Prueba otra búsqueda o crea el producto."
          actionLabel="Nuevo producto"
          onAction={() => router.push({ pathname: '/products/new', params: {} })}
        />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => <ProductCard product={item} />}
          contentContainerStyle={styles.list}
        />
      )}

      <FAB icon="plus" label="Nuevo" style={styles.fab} onPress={() => router.push({ pathname: '/products/new', params: {} })} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F8F7' },
  search: { margin: 16, marginBottom: 8 },
  chipScroll: { paddingHorizontal: 16, gap: 8, paddingBottom: 4 },
  lowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  count: { paddingHorizontal: 16, opacity: 0.65, marginBottom: 4 },
  list: { paddingBottom: 96 },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    backgroundColor: '#EA580C',
  },
});
