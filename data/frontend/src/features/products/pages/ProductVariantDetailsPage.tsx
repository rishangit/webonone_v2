import { useCallback, useEffect, useState } from 'react'
import { Printer } from 'lucide-react'
import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  AlertDescription,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FeaturePage,
  EditableSectionCard,
  ReadOnlyField,
  StatusTag,
  useToast,
} from '@webonone/ui-kit'
import { useAppSelector } from '@/app/store/hooks'
import { usePlatformLoading } from '@/features/auth/context/PlatformLoadingContext'
import { formatAttributeValueLabel } from '@/features/products/schemas/productVariantSchemas'
import { copyProductVariantToAi } from '@/features/shell/utils/copyProductVariantToAi'
import { useNavigateDataEntity } from '@/features/shell/utils/navigateDataEntity'
import { ProductVariantFormDialog } from '@/features/products/components/ProductVariantFormDialog'
import { parseProductVariantWizardStep } from '@/features/products/schemas/productVariantSchemas'
import { dataApi } from '@/shared/services/dataApi'
import type { CatalogAttributeValue, ProductVariant } from '@/shared/types/data.types'
import { formatDisplayDateTime } from '@/shared/utils/formatDisplayDate'
import { ProductVariantBarcodePrintDialog } from '@/features/products/components/ProductVariantBarcodePrintDialog'
import { BarcodeImage } from '@webonone/ui-kit'

export function ProductVariantDetailsPage() {
  const { t } = useTranslation('products')
  const { t: ts } = useTranslation('shell')
  const { toast } = useToast()
  const [searchParams] = useSearchParams()
  const { productId, variantId } = useParams<{ productId: string; variantId: string }>()
  const { goToDetail } = useNavigateDataEntity()
  const accessToken = useAppSelector((s) => s.auth.accessToken)
  const user = useAppSelector((s) => s.auth.user)
  const canEdit = user?.role === 'super_admin' || user?.role === 'company_admin'
  const [variant, setVariant] = useState<ProductVariant | null>(null)
  const [attributes, setAttributes] = useState<CatalogAttributeValue[]>([])
  const [existingVariants, setExistingVariants] = useState<ProductVariant[]>([])
  const [wizardOpen, setWizardOpen] = useState(false)
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(2)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [productName, setProductName] = useState('')
  const [printOpen, setPrintOpen] = useState(false)

  const load = useCallback(async () => {
    if (!productId || !variantId) return
    setLoading(true)
    setError(null)
    try {
      const [result, product, variantsPage] = await Promise.all([
        dataApi.getProductVariant(productId, variantId),
        dataApi.getProduct(productId).catch(() => null),
        dataApi.listProductVariants(productId).catch(() => ({ items: [] as ProductVariant[] })),
      ])
      setVariant(result)
      setExistingVariants(variantsPage.items)
      setAttributes(product?.attributes ?? [])
      setProductName(
        product && typeof product.name === 'string' && product.name.trim()
          ? product.name.trim()
          : '',
      )
    } catch (err) {
      setVariant(null)
      setError(err instanceof Error ? err.message : t('variant.loadDetailFailed'))
    } finally {
      setLoading(false)
    }
  }, [productId, variantId, t])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const step = parseProductVariantWizardStep(searchParams.get('step'))
    if (searchParams.get('edit') === '1' && canEdit) {
      setWizardStep(step)
      setWizardOpen(true)
    }
  }, [canEdit, searchParams])

  usePlatformLoading(loading && !variant ? t('loadingVariant') : null)

  if (!accessToken) return <Navigate to="/login" replace />
  if (!productId || !variantId) return <Navigate to="/products" replace />

  return (
    <FeaturePage
      title={variant?.name ?? t('variant.singular')}
      description={t('variantDetails')}
      onBack={() => goToDetail('products', productId, { tab: 'variants' })}
      backLabel={t('common:back')}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {variant?.barcode ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setPrintOpen(true)}>
              <Printer className="mr-2 h-4 w-4" aria-hidden />
              {t('variant.printBarcode')}
            </Button>
          ) : null}
          {variant ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const ok = copyProductVariantToAi(searchParams, {
                  productId,
                  productName: productName || variant.name,
                  variantId,
                  variantName: variant.name,
                })
                if (ok) {
                  toast({ title: ts('copyToAiSuccess') })
                  return
                }
                toast({ title: ts('copyToAiUnavailable'), variant: 'destructive' })
              }}
            >
              {ts('copyToAi')}
            </Button>
          ) : null}
        </div>
      }
    >
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {variant ? (
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-3">
          <div className="flex flex-col gap-3 lg:col-span-2">
            <EditableSectionCard
              title={t('variant.singular')}
              description={t('variant.sectionDescription')}
              canEdit={canEdit}
              onEdit={() => {
                setWizardStep(2)
                setWizardOpen(true)
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold">{variant.name}</h2>
                {variant.isDefault ? (
                  <StatusTag variant="verified" className="shrink-0">
                    {t('variant.default')}
                  </StatusTag>
                ) : null}
              </div>
              <ReadOnlyField label={t('variant.sku')} value={variant.sku} />
              {variant.barcode ? (
                <div className="space-y-2">
                  <ReadOnlyField label={t('variant.barcode')} value={variant.barcode} />
                  <BarcodeImage value={variant.barcode} className="h-14" />
                </div>
              ) : (
                <ReadOnlyField label={t('variant.barcode')} value={t('variant.noBarcode')} />
              )}
            </EditableSectionCard>
          </div>

          <div className="flex flex-col gap-3 lg:col-span-1">
            <EditableSectionCard
              title={t('variant.attributeValues')}
              description={t('variant.attributeValuesDescription')}
              canEdit={canEdit}
              onEdit={() => {
                setWizardStep(1)
                setWizardOpen(true)
              }}
            >
              {variant.values.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('variant.noAttributeValues')}</p>
              ) : (
                <div className="space-y-4">
                  {variant.values.map((value) => (
                    <ReadOnlyField
                      key={`${value.attributeId}-${value.attributeValueId}`}
                      label={value.attributeName}
                      value={formatAttributeValueLabel(value, value.unitSymbol)}
                    />
                  ))}
                </div>
              )}
            </EditableSectionCard>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{t('metadata')}</CardTitle>
                <CardDescription>{t('metadataTimestamps')}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <ReadOnlyField label={t('created')} value={formatDisplayDateTime(variant.createdAt)} />
                <ReadOnlyField label={t('updated')} value={formatDisplayDateTime(variant.updatedAt)} />
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {wizardOpen && variant && productId ? (
        <ProductVariantFormDialog
          open
          productId={productId}
          productName={productName || variant.name}
          attributes={attributes}
          hasDefaultVariant={existingVariants.some((item) => item.isDefault)}
          existingVariants={existingVariants}
          variantId={variant.id}
          initialStep={wizardStep}
          onOpenChange={setWizardOpen}
          onSaved={() => {
            setWizardOpen(false)
            void load()
          }}
        />
      ) : null}

      {variant?.barcode ? (
        <ProductVariantBarcodePrintDialog
          open={printOpen}
          onOpenChange={setPrintOpen}
          productName={productName || variant.name}
          variantName={variant.name}
          sku={variant.sku}
          barcode={variant.barcode}
        />
      ) : null}
    </FeaturePage>
  )
}
