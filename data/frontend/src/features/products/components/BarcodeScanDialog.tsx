import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, AlertDescription, Button, CustomDialog } from '@webonone/ui-kit'

type BarcodeScanDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onScan: (barcode: string) => void
}

export function BarcodeScanDialog({ open, onOpenChange, onScan }: BarcodeScanDialogProps) {
  const { t } = useTranslation('products')
  const { t: tc } = useTranslation('common')
  const videoId = useId().replace(/:/g, '')
  const stopRef = useRef<(() => void) | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)

  const close = useCallback(() => {
    stopRef.current?.()
    stopRef.current = null
    onOpenChange(false)
  }, [onOpenChange])

  useEffect(() => {
    if (!open) {
      stopRef.current?.()
      stopRef.current = null
      setError(null)
      setStarting(false)
      return
    }

    let cancelled = false
    setStarting(true)
    setError(null)

    void import('@zxing/browser')
      .then(({ BrowserMultiFormatReader }) => {
        if (cancelled) return
        const reader = new BrowserMultiFormatReader()
        return reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } } },
          videoId,
          (result) => {
            if (!result) return
            const text = result.getText()?.trim()
            if (!text) return
            onScan(text)
            close()
          },
        )
      })
      .then((controls) => {
        if (cancelled) {
          controls?.stop()
          return
        }
        if (controls) {
          stopRef.current = () => controls.stop()
        }
        setStarting(false)
      })
      .catch(() => {
        if (!cancelled) {
          setError(t('variant.scanBarcodeFailed'))
          setStarting(false)
        }
      })

    return () => {
      cancelled = true
      stopRef.current?.()
      stopRef.current = null
    }
  }, [close, onScan, open, t, videoId])

  return (
    <CustomDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close()
      }}
      stackLevel={1}
      title={t('variant.scanBarcodeTitle')}
      description={t('variant.scanBarcodeDescription')}
      sizeWidth="medium"
      sizeHeight="auto"
      maxWidth="max-w-md"
      footer={
        <Button
          type="button"
          variant="outline"
          className="h-10 px-4 border-[hsl(var(--glass-border))] text-foreground hover:bg-accent"
          onClick={close}
        >
          {tc('cancel')}
        </Button>
      }
    >
      <div className="space-y-3">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <BarcodeScanVideo starting={starting} videoId={videoId} />
      </div>
    </CustomDialog>
  )
}

function BarcodeScanVideo({ starting, videoId }: { starting: boolean; videoId: string }) {
  const { t } = useTranslation('products')
  return (
    <div className="relative overflow-hidden rounded-lg border border-[hsl(var(--glass-border))] bg-black">
      <video
        id={videoId}
        className="aspect-[4/3] w-full object-cover"
        muted
        playsInline
        aria-label={t('variant.scanBarcodeVideoAria')}
      />
      {starting ? (
        <p className="absolute inset-x-0 bottom-2 text-center text-xs text-white/90">
          {t('variant.scanBarcodeStarting')}
        </p>
      ) : null}
    </div>
  )
}