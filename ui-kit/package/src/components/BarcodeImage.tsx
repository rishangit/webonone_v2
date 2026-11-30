import { useEffect, useId, useRef } from 'react'
import { cn } from '../lib/utils'

export type BarcodeImageProps = {
  value: string
  format?: 'CODE128' | 'EAN13' | 'EAN8' | 'UPC'
  className?: string
  /** Height of bars in px */
  height?: number
  displayValue?: boolean
}

/**
 * Renders a barcode into an inline SVG (print-safe). Uses JsBarcode when available.
 */
export function BarcodeImage({
  value,
  format = 'CODE128',
  className,
  height = 48,
  displayValue = true,
}: BarcodeImageProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const labelId = useId()

  useEffect(() => {
    const svg = svgRef.current
    if (!svg || !value.trim()) return
    let cancelled = false

    void import('jsbarcode').then((mod) => {
      if (cancelled) return
      const JsBarcode = mod.default
      try {
        JsBarcode(svg, value.trim(), {
          format,
          height,
          displayValue,
          margin: 4,
          fontSize: 12,
          textMargin: 2,
        })
      } catch {
        svg.innerHTML = ''
      }
    })

    return () => {
      cancelled = true
    }
  }, [value, format, height, displayValue])

  if (!value.trim()) return null

  return (
    <svg
      ref={svgRef}
      role="img"
      aria-labelledby={labelId}
      className={cn('max-w-full text-foreground', className)}
    />
  )
}