import { useTranslation } from 'react-i18next'
import { ScanLine } from 'lucide-react'
import { Button, FormField, Input } from '@webonone/ui-kit'
import {
  generateVariantBarcode,
  generateVariantSku,
  suggestVariantName,
  type ProductVariantWizardFormValues,
} from '@/features/products/schemas/productVariantSchemas'
import type { CatalogAttributeValue } from '@/shared/types/data.types'

const fieldActionRowClassName = 'flex flex-nowrap items-center gap-2'
const fieldInputClassName = 'h-10 min-w-0 flex-1'
const fieldButtonClassName = 'h-10 shrink-0 whitespace-nowrap px-3'

type ProductVariantWizardStepIdentityProps = {
  values: ProductVariantWizardFormValues
  productName: string
  attributes: CatalogAttributeValue[]
  fieldErrors: Partial<Record<'name' | 'sku' | 'barcode', string>>
  isSubmitting: boolean
  onChange: (patch: Partial<ProductVariantWizardFormValues>) => void
  onOpenBarcodeScan?: () => void
}

export function ProductVariantWizardStepIdentity({
  values,
  productName,
  attributes,
  fieldErrors,
  isSubmitting,
  onChange,
  onOpenBarcodeScan,
}: ProductVariantWizardStepIdentityProps) {
  const { t } = useTranslation('products')
  return (
    <div className="space-y-4">
      <FormField label={t('variant.nameLabel')} htmlFor="variant-wizard-name" required error={fieldErrors.name}>
        <div className={fieldActionRowClassName}>
          <Input
            id="variant-wizard-name"
            value={values.name}
            onChange={(e) => onChange({ name: e.target.value })}
            disabled={isSubmitting}
            className={fieldInputClassName}
          />
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            className={fieldButtonClassName}
            onClick={() => onChange({ name: suggestVariantName(values, attributes) })}
          >
            {t('variant.suggest')}
          </Button>
        </div>
      </FormField>

      <FormField label={t('variant.sku')} htmlFor="variant-wizard-sku" required error={fieldErrors.sku}>
        <div className={fieldActionRowClassName}>
          <Input
            id="variant-wizard-sku"
            value={values.sku}
            onChange={(e) => onChange({ sku: e.target.value })}
            disabled={isSubmitting}
            className={fieldInputClassName}
          />
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            className={fieldButtonClassName}
            onClick={() => onChange({ sku: generateVariantSku(productName) })}
          >
            {t('variant.generate')}
          </Button>
        </div>
      </FormField>

      <FormField label={t('variant.barcode')} htmlFor="variant-wizard-barcode" error={fieldErrors.barcode}>
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">{t('variant.barcodeHint')}</p>
          <div className={fieldActionRowClassName}>
            <Input
              id="variant-wizard-barcode"
              value={values.barcode}
              onChange={(e) => onChange({ barcode: e.target.value })}
              disabled={isSubmitting}
              placeholder={t('variant.barcodePlaceholder')}
              className={fieldInputClassName}
            />
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              className={fieldButtonClassName}
              onClick={() => onChange({ barcode: generateVariantBarcode() })}
            >
              {t('variant.generateBarcode')}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting || !onOpenBarcodeScan}
              className={fieldButtonClassName}
              onClick={() => onOpenBarcodeScan?.()}
            >
              <ScanLine className="mr-1.5 h-4 w-4 shrink-0" aria-hidden />
              {t('variant.scanBarcode')}
            </Button>
          </div>
        </div>
      </FormField>
    </div>
  )
}