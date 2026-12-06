import type { ThemeTokenOption } from './ThemeTokenSelect'

type FontLike = {
  id: string
  name: string
  family: string
  googleFontUrl?: string
}

export function mapThemeFontTokenOptions(fonts: FontLike[], previewText?: string): ThemeTokenOption[] {
  return fonts.map((font) => ({
    id: font.id,
    label: font.name || font.family,
    fontFamily: font.family,
    googleFontUrl: font.googleFontUrl,
    previewText,
  }))
}

export function themeFontPickerOptions(
  fonts: FontLike[],
  selectedFontId: string,
  previewSample: string,
  missingTokenLabel: string,
): ThemeTokenOption[] {
  const options = mapThemeFontTokenOptions(fonts, previewSample)
  if (selectedFontId && !options.some((entry) => entry.id === selectedFontId)) {
    return [...options, { id: selectedFontId, label: missingTokenLabel }]
  }
  return options
}