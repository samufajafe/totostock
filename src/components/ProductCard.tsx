import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { ProductWithCategory } from '../domain/types';
import { StockBadge } from './StockBadge';

export function ProductCard({ product }: { product: ProductWithCategory }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/products/[id]', params: { id: String(product.id) } })}
    >
      <Card style={styles.card} mode="outlined">
        <Card.Content style={styles.content}>
          <Text variant="titleSmall" numberOfLines={2} style={styles.name}>
            {product.name}
          </Text>
          <Text variant="bodySmall" style={styles.meta}>
            {product.brand ? `${product.brand} · ` : ''}
            {product.code}
          </Text>
          <Text variant="bodySmall" style={styles.meta}>
            Stock: <Text variant="titleSmall">{product.stock}</Text>
            {`  ·  mín. ${product.min_stock}`}
          </Text>
          <Card.Actions style={styles.actions}>
            <Chip compact icon="tag" style={styles.categoryChip}>
              {product.category_name}
            </Chip>
            <StockBadge stock={product.stock} minStock={product.min_stock} />
          </Card.Actions>
        </Card.Content>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginBottom: 10 },
  content: { paddingTop: 12 },
  name: { fontWeight: '600' },
  meta: { opacity: 0.7, marginTop: 2 },
  actions: { justifyContent: 'space-between', paddingHorizontal: 0, paddingBottom: 0 },
  categoryChip: { backgroundColor: '#E0F2F1' },
});
