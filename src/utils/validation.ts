import { z } from 'zod';

export const productFormSchema = z.object({
  code: z.string().trim().min(1, 'El código es obligatorio').max(64, 'Máximo 64 caracteres'),
  name: z.string().trim().min(2, 'El nombre es obligatorio').max(120),
  brand: z.string().trim().max(80),
  categoryId: z.number({ message: 'Selecciona una categoría' }).int().positive(),
  stock: z.number().int().min(0).max(999999),
  minStock: z.number().int().min(0).max(999999),
  notes: z.string().trim().max(500),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;
