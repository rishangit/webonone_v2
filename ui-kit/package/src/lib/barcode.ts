/** EAN-13 check digit for a 12-digit payload (matches Data service generator). */
export function ean13CheckDigit(twelveDigits: string): string {
  let sum = 0
  for (let i = 0; i < 12; i++) {
    const n = Number(twelveDigits[i])
    sum += i % 2 === 0 ? n : n * 3
  }
  return String((10 - (sum % 10)) % 10)
}

export function generateVariantBarcodeSeed(): string {
  const randomPart = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10)).join('')
  const payload = `29${randomPart}`
  return payload + ean13CheckDigit(payload)
}