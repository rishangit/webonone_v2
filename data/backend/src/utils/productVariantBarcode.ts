/** EAN-13 check digit for a 12-digit payload. */
export function ean13CheckDigit(twelveDigits: string): string {
  if (!/^\d{12}$/.test(twelveDigits)) {
    throw new Error('EAN payload must be exactly 12 digits')
  }
  let sum = 0
  for (let i = 0; i < 12; i++) {
    const n = Number(twelveDigits[i])
    sum += i % 2 === 0 ? n : n * 3
  }
  return String((10 - (sum % 10)) % 10)
}

/** Platform-internal EAN-13 (prefix 29 — reserved for in-store assignment). */
export function generateProductVariantBarcode(): string {
  const randomPart = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10)).join('')
  const payload = `29${randomPart}`
  return payload + ean13CheckDigit(payload)
}

export function normalizeBarcodeInput(value: string | undefined | null): string | null {
  const trimmed = (value ?? '').trim()
  if (!trimmed) return null
  return trimmed
}

export function assertValidBarcodeFormat(barcode: string): void {
  if (barcode.length < 4 || barcode.length > 32) {
    throw new Error('VALIDATION: Barcode must be between 4 and 32 characters')
  }
  if (!/^[0-9A-Za-z\-]+$/.test(barcode)) {
    throw new Error('VALIDATION: Barcode may only contain letters, digits, and hyphens')
  }
}