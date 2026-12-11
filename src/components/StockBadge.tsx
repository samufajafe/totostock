import { Chip } from 'react-native-paper';
import { isLowStock } from '../domain/constants';

export function StockBadge({ stock, minStock }: { stock: number; minStock: number }) {
  if (stock === 0) {
    return (
      <Chip compact icon="close-circle" textStyle={{ color: '#fff' }} style={{ backgroundColor: '#C62828' }}>
        Agotado
      </Chip>
    );
  }
  if (isLowStock(stock, minStock)) {
    return (
      <Chip compact icon="alert" textStyle={{ color: '#fff' }} style={{ backgroundColor: '#E65100' }}>
        Stock bajo
      </Chip>
    );
  }
  return (
    <Chip compact icon="check-circle" textStyle={{ color: '#fff' }} style={{ backgroundColor: '#2E7D32' }}>
      En stock
    </Chip>
  );
}
