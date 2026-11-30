import { cn } from '../lib/utils'
import { BarcodeImage } from './BarcodeImage'
import { PrintableSheet } from './PrintChrome'

export type ProductBarcodeLabelProps = {
  productName: string
  variantName: string
  sku: string
  barcode: string
  className?: string
}

/** Standard shelf label: name, SKU, and scannable barcode (for window.print). */
export function ProductBarcodeLabel({
  productName,
  variantName,
  sku,
  barcode,
  className,
}: ProductBarcodeLabelProps) {
  return (
    <PrintableSheet className={cn('mx-auto w-[min(100%,280px)] text-center', className)}>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{productName}</p>
      <p className="mt-1 text-base font-semibold text-foreground">{variantName}</p>
      <p className="mt-1 text-xs text-muted-foreground">SKU: {sku}</p>
      <div className="mt-4 flex justify-center">
        <BarcodeImage value={barcode} format={barcode.length === 13 && /^\d+$/.test(barcode) ? 'EAN13' : 'CODE128'} />
      </div>
    </PrintableSheet>
  )
}