import type { ThemeTokenOption } from '../components/theme-editor/ThemeTokenSelect'

export const WEBSITE_FONT_TYPE_PICKER_EMBED_PATH = '/embed/dialogs/website/font-type-picker'

export const WEBSITE_FONT_TYPE_PICKER_DIALOG_SIZE = {
  sizeWidth: 'medium' as const,
  sizeHeight: 'large' as const,
}

const SESSION_PREFIX = 'website:font-type-picker:'

export type WebsiteFontTypePickerSession = {
  value: string
  options: ThemeTokenOption[]
  allowNone?: boolean
  noneLabel?: string
}

export function createFontTypePickerNestedRequestId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `font-picker-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function writeWebsiteFontTypePickerSession(
  requestId: string,
  session: WebsiteFontTypePickerSession,
): void {
  try {
    sessionStorage.setItem(`${SESSION_PREFIX}${requestId}`, JSON.stringify(session))
  } catch {
    /* ignore quota / private mode */
  }
}

export function readWebsiteFontTypePickerSession(requestId: string): WebsiteFontTypePickerSession | null {
  try {
    const raw = sessionStorage.getItem(`${SESSION_PREFIX}${requestId}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return null
    const value = (parsed as WebsiteFontTypePickerSession).value
    const options = (parsed as WebsiteFontTypePickerSession).options
    if (typeof value !== 'string' || !Array.isArray(options)) return null
    return parsed as WebsiteFontTypePickerSession
  } catch {
    return null
  }
}

export function clearWebsiteFontTypePickerSession(requestId: string): void {
  try {
    sessionStorage.removeItem(`${SESSION_PREFIX}${requestId}`)
  } catch {
    /* ignore */
  }
}