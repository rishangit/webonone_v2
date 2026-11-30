import { useCallback, useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera'
import { Body, Button, CustomDialog } from '@webonone/mobile-ui'

type BarcodeScannerSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onScan: (barcode: string) => void
}

export function BarcodeScannerSheet({ open, onOpenChange, onScan }: BarcodeScannerSheetProps) {
  const { t } = useTranslation('sales')
  const { t: tc } = useTranslation('common')
  const [permission, requestPermission] = useCameraPermissions()
  const [lastCode, setLastCode] = useState<string | null>(null)

  const handleBarcode = useCallback(
    (result: BarcodeScanningResult) => {
      const value = result.data?.trim()
      if (!value || value === lastCode) return
      setLastCode(value)
      onScan(value)
      onOpenChange(false)
    },
    [lastCode, onOpenChange, onScan],
  )

  return (
    <CustomDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('pos.scanBarcodeTitle')}
      description={t('pos.scanBarcodeDescription')}
      sizeWidth="large"
      sizeHeight="large"
      footer={
        <Button variant="outline" onPress={() => onOpenChange(false)}>
          {tc('cancel')}
        </Button>
      }
    >
      <View className="min-h-[280px] overflow-hidden rounded-lg">
        {!permission?.granted ? (
          <View className="items-center justify-center gap-3 py-12">
            <Body className="text-center text-muted">{t('pos.scanBarcodePermission')}</Body>
            <Button onPress={() => void requestPermission()}>{t('pos.scanBarcodeEnableCamera')}</Button>
          </View>
        ) : (
          <CameraView
            style={{ flex: 1, minHeight: 280 }}
            facing="back"
            barcodeScannerSettings={{
              barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'qr'],
            }}
            onBarcodeScanned={handleBarcode}
          />
        )}
      </View>
    </CustomDialog>
  )
}