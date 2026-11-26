import { z } from 'zod';

export const SHOP_SORTS = ['newest', 'price_asc', 'price_desc', 'distance_asc', 'distance_desc', 'title'];
export const shopId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Formato de ID inválido');
export const shopSlug = z.string().trim().min(1).max(300);
const currency = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, 'La moneda debe tener tres letras').default('EUR');
const distance = z.string().trim().regex(/^\d+(\.\d+)?$/, 'Introduce una distancia no negativa')
  .transform(Number).pipe(z.number().finite().nonnegative());
const price = z.string().trim().max(34).regex(/^\d+(\.\d+)?$/, 'Introduce un precio no negativo');
const positiveInteger = (maximum) => z.string().regex(/^[1-9]\d*$/, 'Introduce un entero positivo')
  .transform(Number).pipe(z.number().int().max(maximum));

// Compara importes sin convertir dinero a Number ni perder precisión decimal.
function comparePrices(left, right) {
  const [leftInteger, leftFraction = ''] = left.split('.');
  const [rightInteger, rightFraction = ''] = right.split('.');
  const scale = Math.max(leftFraction.length, rightFraction.length);
  const first = BigInt(leftInteger + leftFraction.padEnd(scale, '0'));
  const second = BigInt(rightInteger + rightFraction.padEnd(scale, '0'));
  return first > second;
}

export const shopCategoriesQuery = z.object({}).strict();
export const shopCurrencyQuery = z.object({ currency }).strict();
export const shopLocationsQuery = z.object({ categoryId: shopId.optional(), currency }).strict();
export const shopProductsQuery = z.object({
  q: z.string().trim().min(1).max(120).optional(),
  categoryId: shopId.optional(),
  locationId: shopId.optional(),
  minDistance: distance.optional(),
  maxDistance: distance.optional(),
  minPrice: price.optional(),
  maxPrice: price.optional(),
  currency,
  page: positiveInteger(100000).default('1'),
  limit: positiveInteger(100).default('12'),
  sort: z.enum(SHOP_SORTS).default('newest')
}).strict().superRefine((query, context) => {
  if (query.minDistance !== undefined && query.maxDistance !== undefined && query.minDistance > query.maxDistance) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['maxDistance'], message: 'La distancia máxima no puede ser menor que la mínima' });
  }
  if (query.minPrice !== undefined && query.maxPrice !== undefined &&
      price.safeParse(query.minPrice).success && price.safeParse(query.maxPrice).success &&
      comparePrices(query.minPrice, query.maxPrice)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['maxPrice'], message: 'El precio máximo no puede ser menor que el mínimo' });
  }
});
