import { useTranslation } from 'react-i18next'
import { cn, FormField, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@webonone/ui-kit'
import {
  formatAttributeValueLabel,
  multiValueAttributes,
  type ProductVariantWizardFormValues,
} from '@/features/products/schemas/productVariantSchemas'
import type { CatalogAttributeValue } from '@/shared/types/data.types'

type ProductVariantWizardStepTypeProps = {
  values: ProductVariantWizardFormValues
  attributes: CatalogAttributeValue[]
  hasDefaultVariant: boolean
  fieldErrors: Record<string, string>
  isSubmitting: boolean
  onChange: (patch: Partial<ProductVariantWizardFormValues>) => void
  /** Edit mode — attribute combination cannot change. */
  readOnly?: boolean
}

export function ProductVariantWizardStepType({
  values,
  attributes,
  hasDefaultVariant,
  fieldErrors,
  isSubmitting,
  onChange,
  readOnly = false,
}: ProductVariantWizardStepTypeProps) {
  const { t } = useTranslation('products')
  const multi = multiValueAttributes(attributes)
  const disabled = isSubmitting || readOnly

  return (
    <div className="space-y-6">
      {readOnly ? (
        <p className="text-sm text-muted-foreground">{t('variant.editTypeReadOnly')}</p>
      ) : null}
      <fieldset className="space-y-3" disabled={disabled}>
        <legend className="text-sm font-medium text-foreground">{t('variant.typeLegend')}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={hasDefaultVariant || disabled}
            aria-pressed={values.kind === 'default'}
            className={cn(
              'rounded-lg border p-4 text-left transition-colors',
              values.kind === 'default'
                ? 'border-primary bg-primary/5'
                : 'border-[hsl(var(--glass-border))] bg-[hsl(var(--glass-bg))]',
              (hasDefaultVariant || disabled) && 'cursor-not-allowed opacity-60',
            )}
            onClick={() => onChange({ kind: 'default' })}
          >
            <p className="font-medium text-foreground">{t('variant.default')}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('variant.defaultHint')}
            </p>
            {hasDefaultVariant ? (
              <p className="mt-2 text-xs text-muted-foreground">
                {t('variant.defaultExists')}
              </p>
            ) : null}
          </button>

          <button
            type="button"
            disabled={disabled}
            aria-pressed={values.kind === 'custom'}
            className={cn(
              'rounded-lg border p-4 text-left transition-colors',
              values.kind === 'custom'
                ? 'border-primary bg-primary/5'
                : 'border-[hsl(var(--glass-border))] bg-[hsl(var(--glass-bg))]',
            )}
            onClick={() => onChange({ kind: 'custom' })}
          >
            <p className="font-medium text-foreground">{t('variant.custom')}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('variant.customHint')}
            </p>
          </button>
        </div>
        {fieldErrors.kind ? (
          <p className="text-sm text-destructive">{fieldErrors.kind}</p>
        ) : null}
      </fieldset>

      {values.kind === 'custom' ? (
        <div className="space-y-4">
          {multi.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('variant.noMultiValues')}
            </p>
          ) : (
            multi.map((attr) => {
              const errorKey = `selectedValueByAttributeId.${attr.attributeId}`
              const selected = values.selectedValueByAttributeId[attr.attributeId] ?? ''
              return (
                <FormField
                  key={attr.attributeId}
                  label={attr.name}
                  htmlFor={`variant-attr-${attr.attributeId}`}
                  required
                  error={fieldErrors[errorKey] ?? fieldErrors[attr.attributeId]}
                >
                  <Select
                    value={selected || undefined}
                    onValueChange={(valueId) =>
                      onChange({
                        selectedValueByAttributeId: {
                          ...values.selectedValueByAttributeId,
                          [attr.attributeId]: valueId,
                        },
                      })
                    }
                    disabled={disabled}
                  >
                    <SelectTrigger id={`variant-attr-${attr.attributeId}`} className="w-full">
                      <SelectValue placeholder={t('variant.selectValue')} />
                    </SelectTrigger>
                    <SelectContent>
                      {attr.values.map((value) => (
                        <SelectItem key={value.id} value={value.id}>
                          {formatAttributeValueLabel(value, attr.unit?.symbol)}
                          {value.isDefault ? t('variant.defaultSuffix') : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              )
            })
          )}
        </div>
      ) : null}
    </div>
  )
}
