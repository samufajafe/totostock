import { useLocalSearchParams, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ProductForm } from '../../../src/components/ProductForm';
import { useCategories } from '../../../src/hooks/useDbData';
import { createProduct } from '../../../src/services/inventoryService';
import { normalizeCode } from '../../../src/utils/barcode';

export default function NewProductScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ code?: string }>();
  const categories = useCategories();

  const initialCode = params.code ? normalizeCode(String(params.code)) : '';

  return (
    <ProductForm
      categories={categories}
      mode="create"
      submitLabel="Crear producto"
      initial={{
        code: initialCode,
        name: '',
        brand: '',
        categoryId: categories[0]?.id ?? 0,
        stock: 0,
        minStock: 2,
        notes: '',
      }}
      onSubmit={async (values) => {
        const id = await createProduct(db, values);
        router.replace({ pathname: '/products/[id]', params: { id: String(id) } });
      }}
    />
  );
}
