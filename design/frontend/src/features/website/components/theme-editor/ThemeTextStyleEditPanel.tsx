import { useTranslation } from 'react-i18next'
import { resolveTextStyle } from '../../document/theme'
import { type WebsiteBreakpoint, type WebsiteTextStyle, type WebsiteTheme } from '../../types'
import { colorSlotId, colorSlotIndex } from '../../utils/colorSelect'
import {
  migrateLegacyTextStylePalette,
  paletteOverrideForSave,
  remapColorIndex,
  stylePaletteId,
  themeColorOptionsForPalette,
  themePaletteColorValues,
  themePaletteSelectOptions,
} from '../../utils/websitePalette'
import {
  defaultElementHtml,
  normalizeWebsiteElementCustomization,
  withPaletteColors,
} from '../../utils/websiteElementCustomization'
import {
  TextStyleBasicSettingsFields,
  type TextStyleBasicSettingsOption,
} from '../TextStyleBasicSettingsFields'
import { WebsiteTextElementPreview } from '../WebsiteTextElementPreview'
import type { WebsiteElementEditorLayout, WebsiteElementEditorMode, WebsiteElementEditorTab } from '../WebsiteElementEditorTabs'
import { themeFontFamilyStyle } from '../../utils/themeFontPreview'
import { mapThemeFontTokenOptions } from './fontTypeOptions'
import { ThemeTextStyleDialogEditorTabs } from './ThemeTextStyleDialogEditorTabs'
import { ThemeTextStyleDetailViewTabs } from './ThemeTextStyleDetailViewTabs'

type ThemeTextStyleEditPanelProps = {
  theme: WebsiteTheme
  values: WebsiteTextStyle
  onValuesChange: (next: WebsiteTextStyle) => void
  fieldErrors: Record<string, string>
  elementTab: WebsiteElementEditorTab
  onElementTabChange: (tab: WebsiteElementEditorTab) => void
  previewBreakpoint?: WebsiteBreakpoint
  onPreviewBreakpointChange?: (breakpoint: WebsiteBreakpoint) => void
  layout?: WebsiteElementEditorLayout
  mode?: WebsiteElementEditorMode
  onEdit?: (tab: WebsiteElementEditorTab) => void
  fontPickerOpen?: boolean
  onFontPickerOpenChange?: (open: boolean) => void
}

export function ThemeTextStyleEditPanel({
  theme,
  values,
  onValuesChange,
  fieldErrors,
  elementTab,
  onElementTabChange,
  previewBreakpoint = 'lg',
  onPreviewBreakpointChange,
  layout = 'dialog',
  mode = 'edit',
  onEdit,
  fontPickerOpen,
  onFontPickerOpenChange,
}: ThemeTextStyleEditPanelProps) {
  const { t } = useTranslation('website')
  const { t: tc } = useTranslation('common')
  const styleValues = migrateLegacyTextStylePalette(theme, values)
  const snap = resolveTextStyle(theme, styleValues, previewBreakpoint)
  const previewSample = t('textPreviewSample')
  const customization = normalizeWebsiteElementCustomization(values.customization)
  const previewBaseStyle = {
    ...themeFontFamilyStyle(snap.fontFamily),
    fontSize: snap.size,
    color: snap.color,
    backgroundColor: theme.pageBackground,
  }
  const themePaletteId = stylePaletteId(theme, null)
  const stylePaletteEffective = stylePaletteId(theme, styleValues.colorPaletteId)
  const stylePaletteName = theme.colorPalettes.find((palette) => palette.id === stylePaletteEffective)?.name
  const previewPaletteId =
    stylePaletteId(theme, styleValues.fontColorPaletteId) || stylePaletteEffective
  const previewFontFamily = themeFontFamilyStyle(snap.fontFamily)?.fontFamily ?? snap.fontFamily
  const elementVisual = withPaletteColors(
    {
      color: snap.color,
      fontFamily: previewFontFamily,
      fontSize: snap.size,
    },
    themePaletteColorValues(theme, previewPaletteId),
  )
  const defaultHtml = defaultElementHtml('text', values.id, elementVisual)
  const paletteOptions = themePaletteSelectOptions(theme)
  function uiPaletteOverride(stored: string | null | undefined, inheritFromPaletteId: string): string {
    const trimmed = stored?.trim() || ''
    if (!trimmed || trimmed === inheritFromPaletteId) return ''
    return trimmed
  }

  const styleColorPaletteUi = uiPaletteOverride(styleValues.colorPaletteId, themePaletteId)
  const fontColorPaletteUi = uiPaletteOverride(styleValues.fontColorPaletteId, stylePaletteEffective)
  const perColorPaletteNoneLabel = stylePaletteName
    ? t('inheritColorPaletteNamed', { name: stylePaletteName })
    : t('inheritColorPalette')
  const missingTokenLabel = t('themeTokenMissing')
  const withTokenFallback = (options: TextStyleBasicSettingsOption[], id: string) =>
    id && !options.some((entry) => entry.id === id)
      ? [...options, { id, label: missingTokenLabel }]
      : options
  const fontOptions = withTokenFallback(
    mapThemeFontTokenOptions(theme.fonts, previewSample),
    styleValues.fontId,
  )
  const previewFontUrl =
    snap.googleFontUrl ?? fontOptions.find((entry) => entry.id === styleValues.fontId)?.googleFontUrl
  const colorSlot = colorSlotId(styleValues.colorIndex)

  function remapSingleColor(paletteId: string, colorId: string) {
    return colorSlotId(
      remapColorIndex(theme, paletteId || stylePaletteEffective, colorSlotIndex(colorId)),
    )
  }

  function storedPaletteOverride(inheritFromPaletteId: string, perColorUi: string): string | null {
    const trimmed = perColorUi.trim()
    if (!trimmed) return null
    return paletteOverrideForSave(inheritFromPaletteId, trimmed)
  }

  const textBasicValues = {
    name: styleValues.name,
    fontId: styleValues.fontId,
    styleColorPaletteId: styleColorPaletteUi,
    fontColorPaletteId: fontColorPaletteUi,
    colorId: colorSlot,
    size: styleValues.size,
    sizeByBreakpoint: values.sizeByBreakpoint,
  }

  const textBasicProps = {
    idPrefix: 'theme-text' as const,
    values: textBasicValues,
    styleDefaultPaletteId: themePaletteId,
    stylePaletteNoneLabel: tc('none'),
    perColorPaletteNoneLabel,
    getColorOptionsForPalette: (paletteId: string) =>
      withTokenFallback(themeColorOptionsForPalette(theme, paletteId || stylePaletteEffective), colorSlot),
    onRemapColorForPalette: ({ toPaletteId, colorId }: { toPaletteId: string; colorId: string }) =>
      remapSingleColor(toPaletteId, colorId),
    fieldErrors,
    fontOptions,
    paletteOptions,
    colorOptions: themeColorOptionsForPalette(theme, themePaletteId),
    noneLabel: tc('none'),
    fontPlaceholder: t('pickFontRequired'),
    colorPlaceholder: t('pickColorRequired'),
  }

  const textElementPreview = (
    <WebsiteTextElementPreview
      scopeId={values.id}
      customization={customization}
      defaultHtml={defaultHtml}
      visual={elementVisual}
      baseStyle={previewBaseStyle}
      previewSample={previewSample}
      remountKey={`${values.id}-${styleValues.fontId}-${styleValues.colorIndex}-${snap.size}-${previewBreakpoint}`}
      fontStylesheetUrl={previewFontUrl}
      fontFamily={snap.fontFamily}
    />
  )

  const generalFields = (
    <TextStyleBasicSettingsFields
      mode="edit"
      {...textBasicProps}
      fontPickerOpen={fontPickerOpen}
      onFontPickerOpenChange={onFontPickerOpenChange}
      onChange={(next) => {
        const nextStylePaletteId = storedPaletteOverride(themePaletteId, next.styleColorPaletteId)
        const nextStyleEffective = stylePaletteId(theme, nextStylePaletteId)
        const previousStyleEffective = stylePaletteEffective
        const stylePaletteChanged = nextStyleEffective !== previousStyleEffective
        let colorIndex = colorSlotIndex(next.colorId)
        if (stylePaletteChanged && !storedPaletteOverride(previousStyleEffective, next.fontColorPaletteId)) {
          colorIndex = remapColorIndex(theme, nextStyleEffective, colorIndex)
        }
        onValuesChange(
          migrateLegacyTextStylePalette(theme, {
            ...styleValues,
            name: next.name,
            fontId: next.fontId,
            colorPaletteId: nextStylePaletteId,
            fontColorPaletteId: storedPaletteOverride(nextStyleEffective, next.fontColorPaletteId),
            colorIndex,
            size: next.size,
            sizeByBreakpoint: next.sizeByBreakpoint,
          }),
        )
      }}
    />
  )

  if (layout === 'detail') {
    return (
      <ThemeTextStyleDetailViewTabs
        tab={elementTab}
        onTabChange={onElementTabChange}
        kind="text"
        mode={mode}
        onEdit={onEdit}
        scopeId={values.id}
        customization={customization}
        defaultHtml={defaultHtml}
        visual={elementVisual}
        onCustomizationChange={(next) => onValuesChange({ ...values, customization: next })}
        preview={textElementPreview}
        previewBreakpoint={previewBreakpoint}
        onPreviewBreakpointChange={onPreviewBreakpointChange}
      />
    )
  }

  return (
    <ThemeTextStyleDialogEditorTabs
      tab={elementTab}
      onTabChange={onElementTabChange}
      kind="text"
      scopeId={values.id}
      customization={customization}
      defaultHtml={defaultHtml}
      visual={elementVisual}
      onCustomizationChange={(next) => onValuesChange({ ...values, customization: next })}
      general={generalFields}
      preview={textElementPreview}
      previewBreakpoint={previewBreakpoint}
      onPreviewBreakpointChange={(next) => onPreviewBreakpointChange?.(next)}
    />
  )
}
