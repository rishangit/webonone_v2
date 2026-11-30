import { useTranslation } from 'react-i18next'
import { Button, CustomDialog, PrintToolbar, ProductBarcodeLabel } from '@webonone/ui-kit'

type ProductVariantBarcodePrintDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  productName: string
  variantName: string
  sku: string
  barcode: string
}

export function ProductVariantBarcodePrintDialog({
  open,
  onOpenChange,
  productName,
  variantName,
  sku,
  barcode,
}: ProductVariantBarcodePrintDialogProps) {
  const { t } = useTranslation('products')
  const { t: tc } = useTranslation('common')

  return (
    <CustomDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('variant.printBarcodeTitle')}
      description={t('variant.printBarcodeDescription')}
      sizeWidth="small"
      sizeHeight="auto"
      maxWidth="max-w-md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-10 px-4 border-[hsl(var(--glass-border))] text-foreground hover:bg-accent"
            onClick={() => onOpenChange(false)}
          >
            {tc('cancel')}
          </Button>
          <PrintToolbar printLabel={t('variant.printBarcode')} />
        </>
      }
    >
      <ProductBarcodeLabel
        productName={productName}
        variantName={variantName}
        sku={sku}
        barcode={barcode}
      />
    </CustomDialog>
  )
}