import { useCallback, useState } from 'react'
import { useToast } from '@webonone/mobile-ui'
import { useTranslation } from 'react-i18next'
import { dataAdminApi } from '@/shared/services/dataAdminApi'
import type { PosCartLine } from '@/features/sales/types/sales.types'

type UsePosBarcodeScanOptions = {
  onAddLine?: (line: PosCartLine) => void
}

/**
 * Resolves a scanned barcode via the Data catalog API.
 * Full company-catalog stock pricing is wired through the item picker; scan confirms identity first.
 */
export function usePosBarcodeScan({ onAddLine }: UsePosBarcodeScanOptions = {}) {
  const { t } = useTranslation('sales')
  const { toast } = useToast()
  const [scanOpen, setScanOpen] = useState(false)
  const [resolving, setResolving] = useState(false)

  const handleScan = useCallback(
    async (barcode: string) => {
      setResolving(true)
      try {
        const variant = await dataAdminApi.getProductVariantByBarcode(barcode)
        toast({
          title: t('pos.scanBarcodeFound', { name: variant.name, sku: variant.sku }),
        })
        if (onAddLine) {
          onAddLine({
            key: `scan-${variant.id}-${Date.now()}`,
            itemKind: 'product',
            catalogItemId: variant.productId,
            name: variant.name,
            quantity: 1,
            unitPrice: 0,
            imageUrl: null,
            libraryProductId: variant.productId,
            libraryVariantId: variant.id,
            libraryStockId: null,
            variantName: variant.name,
            availableQuantity: null,
          })
        }
      } catch {
        toast({ title: t('pos.scanBarcodeNotFound'), variant: 'destructive' })
      } finally {
        setResolving(false)
      }
    },
    [onAddLine, t, toast],
  )

  return {
    scanOpen,
    setScanOpen,
    resolving,
    handleScan,
  }
}