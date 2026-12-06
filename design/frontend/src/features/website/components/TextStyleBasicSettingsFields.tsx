import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ColorPaletteSelect,
  Form,
  FormField,
  Input,
  NumberInput,
  PaletteColorSelect,
  ReadOnlyField,
} from '@webonone/ui-kit'
import { fallbackTextSize } from '../document/theme'
import { WEBSITE_BREAKPOINTS, type WebsiteBreakpoint } from '../types'
import { toColorPaletteSelectOptions } from '../utils/colorSelect'
import { paletteDisplayName } from '../utils/paletteDisplay'
import type { ThemePaletteSelectOption } from '../utils/websitePalette'
import { ThemeTokenSelect, type ThemeTokenOption } from './theme-editor/ThemeTokenSelect'
import { defaultSizeByBreakpoint, SIZE_LABEL_KEYS } from './theme-editor/textStyleDefaults'

export type TextStyleBasicSettingsValues = {
  name: string
  fontId: string
  styleColorPaletteId: string
  fontColorPaletteId: string
  colorId: string
  size: number
  sizeByBreakpoint?: Partial<Record<WebsiteBreakpoint, number>>
}

export type TextStyleBasicSettingsOption = ThemeTokenOption & { paletteId?: string }
export type TextStylePaletteOption = ThemePaletteSelectOption

function colorReadout(options: TextStyleBasicSettingsOption[], id: string) {
  const color = options.find((entry) => entry.id === id)
  if (!color) return '—'
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className="h-4 w-4 shrink-0 rounded-sm border border-[hsl(var(--glass-border))]"
        style={{ backgroundColor: color.swatch }}
        aria-hidden
      />
      {color.label}
    </span>
  )
}

export function TextStyleBasicSettingsFields({
  mode,
  values,
  onChange,
  fieldErrors = {},
  extraError,
  fontOptions,
  paletteOptions = [],
  colorOptions,
  styleDefaultPaletteId = '',
  idPrefix,
  noneLabel,
  stylePaletteNoneLabel,
  perColorPaletteNoneLabel,
  fontPlaceholder,
  colorPlaceholder,
  showSize = true,
  getColorOptionsForPalette,
  onRemapColorForPalette,
  fontPickerOpen,
  onFontPickerOpenChange,
  children,
}: {
  mode: 'edit' | 'view'
  values: TextStyleBasicSettingsValues
  onChange?: (next: TextStyleBasicSettingsValues) => void
  fieldErrors?: Partial<Record<string, string>>
  extraError?: string
  fontOptions: TextStyleBasicSettingsOption[]
  paletteOptions?: TextStylePaletteOption[]
  colorOptions: TextStyleBasicSettingsOption[]
  styleDefaultPaletteId?: string
  idPrefix: string
  noneLabel?: string
  stylePaletteNoneLabel?: string
  perColorPaletteNoneLabel?: string
  fontPlaceholder?: string
  colorPlaceholder?: string
  showSize?: boolean
  getColorOptionsForPalette?: (paletteId: string) => TextStyleBasicSettingsOption[]
  onRemapColorForPalette?: (args: {
    fromPaletteId: string
    toPaletteId: string
    colorId: string
  }) => string
  fontPickerOpen?: boolean
  onFontPickerOpenChange?: (open: boolean) => void
  children?: ReactNode
}) {
  const { t } = useTranslation('website')
  const { t: tc } = useTranslation('common')
  const none = noneLabel ?? tc('none')
  const paletteSelectOptions = toColorPaletteSelectOptions(paletteOptions)
  const hasPaletteList = paletteOptions.length > 0
  const styleEffectivePaletteId = values.styleColorPaletteId.trim() || styleDefaultPaletteId
  const selectedPaletteId = values.fontColorPaletteId
  const fieldColorOptions = (() => {
    const effective = selectedPaletteId.trim() || styleEffectivePaletteId
    if (getColorOptionsForPalette) return getColorOptionsForPalette(effective)
    return colorOptions.filter((entry) => !entry.paletteId || entry.paletteId === effective)
  })()

  function patch(partial: Partial<TextStyleBasicSettingsValues>) {
    onChange?.({ ...values, ...partial })
  }

  function breakpointSizeDisplay(breakpoint: WebsiteBreakpoint): number {
    return values.sizeByBreakpoint?.[breakpoint] ?? values.size
  }

  function onBreakpointSizeChange(breakpoint: WebsiteBreakpoint, nextSize: number) {
    const sizeByBreakpoint = {
      ...defaultSizeByBreakpoint(values.size),
      ...values.sizeByBreakpoint,
      [breakpoint]: nextSize,
    }
    patch({
      sizeByBreakpoint,
      size: fallbackTextSize(sizeByBreakpoint),
    })
  }

  const breakpointSizesView = showSize ? (
    <div className="grid grid-cols-5 gap-2">
      {WEBSITE_BREAKPOINTS.map((breakpoint) => (
        <ReadOnlyField
          key={breakpoint}
          label={t(SIZE_LABEL_KEYS[breakpoint])}
          value={String(breakpointSizeDisplay(breakpoint))}
        />
      ))}
    </div>
  ) : null

  const breakpointSizesEdit = showSize ? (
    <div className="grid grid-cols-5 gap-2">
      {WEBSITE_BREAKPOINTS.map((breakpoint) => (
        <FormField
          key={breakpoint}
          label={t(SIZE_LABEL_KEYS[breakpoint])}
          htmlFor={`${idPrefix}-size-${breakpoint}`}
          error={fieldErrors[`sizeByBreakpoint.${breakpoint}`] ?? fieldErrors.size}
        >
          <NumberInput
            id={`${idPrefix}-size-${breakpoint}`}
            min={8}
            max={200}
            emptyFallback={16}
            value={breakpointSizeDisplay(breakpoint)}
            onChange={(nextSize) => onBreakpointSizeChange(breakpoint, nextSize)}
          />
        </FormField>
      ))}
    </div>
  ) : null

  function onStyleColorPaletteChange(nextPaletteId: string) {
    const previousStyleEffective = styleEffectivePaletteId
    const nextStyleEffective = nextPaletteId.trim() || styleDefaultPaletteId
    const stylePaletteChanged = nextStyleEffective !== previousStyleEffective

    let fontColorPaletteId = values.fontColorPaletteId
    if (stylePaletteChanged) {
      if (!fontColorPaletteId.trim() || fontColorPaletteId === previousStyleEffective) {
        fontColorPaletteId = ''
      } else if (fontColorPaletteId === nextStyleEffective) {
        fontColorPaletteId = ''
      }
    }

    let colorId = values.colorId
    if (
      stylePaletteChanged &&
      onRemapColorForPalette &&
      (!values.fontColorPaletteId.trim() || values.fontColorPaletteId === previousStyleEffective)
    ) {
      colorId = onRemapColorForPalette({
        fromPaletteId: previousStyleEffective,
        toPaletteId: nextStyleEffective,
        colorId: values.colorId,
      })
    }

    onChange?.({
      ...values,
      styleColorPaletteId: nextPaletteId,
      fontColorPaletteId,
      colorId,
    })
  }

  function onFontPaletteChange(nextPaletteId: string) {
    if (nextPaletteId === selectedPaletteId) return
    const previousEffective = selectedPaletteId.trim() || styleEffectivePaletteId
    const nextEffective = nextPaletteId.trim() || styleEffectivePaletteId
    const remapped =
      onRemapColorForPalette?.({
        fromPaletteId: previousEffective,
        toPaletteId: nextEffective,
        colorId: values.colorId,
      }) ?? values.colorId
    patch({ fontColorPaletteId: nextPaletteId, colorId: remapped })
  }

  if (mode === 'view') {
    const fontLabel = fontOptions.find((entry) => entry.id === values.fontId)?.label ?? '—'
    const stylePaletteLabel = paletteDisplayName(
      paletteOptions,
      values.styleColorPaletteId,
      stylePaletteNoneLabel ?? none,
    )
    return (
      <div className="space-y-4">
        <ReadOnlyField label={t('styleName')} value={values.name} />
        <ReadOnlyField label={t('fontType')} value={fontLabel} />
        {hasPaletteList ? (
          <ReadOnlyField label={t('buttonColorPalette')} value={stylePaletteLabel} />
        ) : null}
        <ReadOnlyField
          label={t('fontColor')}
          value={
            hasPaletteList ? (
              <span className="flex flex-col gap-1">
                <span>
                  {paletteDisplayName(
                    paletteOptions,
                    selectedPaletteId,
                    perColorPaletteNoneLabel ?? stylePaletteNoneLabel ?? none,
                  )}
                </span>
                <span>{colorReadout(fieldColorOptions, values.colorId)}</span>
              </span>
            ) : (
              colorReadout(fieldColorOptions, values.colorId)
            )
          }
        />
        {breakpointSizesView}
        {children}
      </div>
    )
  }

  return (
    <Form className="space-y-4">
      <FormField label={t('styleName')} htmlFor={`${idPrefix}-name`} required error={fieldErrors.name}>
        <Input
          id={`${idPrefix}-name`}
          value={values.name}
          onChange={(event) => patch({ name: event.target.value })}
        />
      </FormField>
      {extraError ? (
        <p className="text-sm text-destructive" role="alert">
          {extraError}
        </p>
      ) : null}
      <FormField label={t('fontType')} htmlFor={`${idPrefix}-font`} required error={fieldErrors.fontId}>
        <ThemeTokenSelect
          id={`${idPrefix}-font`}
          value={values.fontId}
          options={fontOptions}
          noneLabel={none}
          placeholder={fontPlaceholder}
          onChange={(fontId) => patch({ fontId })}
          pickerOpen={fontPickerOpen ?? false}
          onPickerOpenChange={onFontPickerOpenChange ?? (() => undefined)}
          aria-required
          aria-invalid={Boolean(fieldErrors.fontId)}
        />
      </FormField>

      {hasPaletteList ? (
        <FormField
          label={t('buttonColorPalette')}
          htmlFor={`${idPrefix}-style-palette`}
          error={fieldErrors.colorPaletteId}
        >
          <ColorPaletteSelect
            id={`${idPrefix}-style-palette`}
            value={values.styleColorPaletteId}
            options={paletteSelectOptions}
            noneLabel={stylePaletteNoneLabel ?? tc('none')}
            placeholder={t('pickColorPaletteRequired')}
            onChange={onStyleColorPaletteChange}
          />
        </FormField>
      ) : null}

      <FormField
        label={t('fontColor')}
        htmlFor={`${idPrefix}-font-color`}
        error={fieldErrors.fontColorPaletteId || fieldErrors.colorId}
      >
        {hasPaletteList ? (
          <PaletteColorSelect
            idPrefix={`${idPrefix}-font-color`}
            paletteId={selectedPaletteId}
            colorId={values.colorId}
            paletteOptions={paletteSelectOptions}
            colorOptions={fieldColorOptions}
            paletteNoneLabel={perColorPaletteNoneLabel ?? stylePaletteNoneLabel}
            palettePlaceholder={t('pickColorPaletteRequired')}
            colorNoneLabel={none}
            colorPlaceholder={colorPlaceholder ?? t('pickColorRequired')}
            onChange={({ paletteId: nextPaletteId, colorId: nextColorId }) => {
              if (nextPaletteId !== selectedPaletteId) {
                onFontPaletteChange(nextPaletteId)
                return
              }
              patch({ colorId: nextColorId })
            }}
            aria-invalid={Boolean(fieldErrors.fontColorPaletteId || fieldErrors.colorId)}
          />
        ) : (
          <PaletteColorSelect
            idPrefix={`${idPrefix}-font-color`}
            paletteId=""
            colorId={values.colorId}
            paletteOptions={[]}
            colorOptions={fieldColorOptions}
            hidePalette
            colorNoneLabel={none}
            colorPlaceholder={colorPlaceholder ?? t('pickColorRequired')}
            onChange={({ colorId: nextColorId }) => patch({ colorId: nextColorId })}
            aria-invalid={Boolean(fieldErrors.colorId)}
          />
        )}
      </FormField>

      {breakpointSizesEdit}
      {children}
    </Form>
  )
}
