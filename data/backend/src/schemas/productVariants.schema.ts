import { z } from 'zod'

export const createProductVariantBodySchema = z.object({
  name: z.string().trim().min(1).max(255),
  sku: z.string().trim().min(1).max(255),
  /** Omit or leave empty to auto-generate a unique EAN-13 on the server. */
  barcode: z.string().trim().max(32).optional(),
  kind: z.enum(['default', 'custom']),
  attribute_value_ids: z.array(z.string().length(21)).optional().default([]),
})

export type CreateProductVariantBody = z.infer<typeof createProductVariantBodySchema>

export const updateProductVariantBodySchema = z.object({
  name: z.string().trim().min(1).max(255),
  sku: z.string().trim().min(1).max(255),
  /** Omit to keep current; empty to auto-generate when missing on record. */
  barcode: z.string().trim().max(32).optional(),
})

export type UpdateProductVariantBody = z.infer<typeof updateProductVariantBodySchema>