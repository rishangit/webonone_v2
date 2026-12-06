import { useTranslation } from 'react-i18next'
import { ChevronDown } from 'lucide-react'
import { cn, inputGroupFocusRingClassName } from '@webonone/ui-kit'
import { ThemeFontTypeOptionPreview } from './ThemeFontTypeOptionRow'

export type ThemeTokenOption = {
  id: string
  label: string
  swatch?: string
  fontFamily?: string
  previewText?: string
  googleFontUrl?: string
}

type ThemeTokenSelectProps = {
  id: string
  value: string
  options: ThemeTokenOption[]
  noneLabel?: string
  placeholder?: string
  onChange: (id: string) => void
  disabled?: boolean
  pickerOpen: boolean
  onPickerOpenChange: (open: boolean) => void
  'aria-required'?: boolean
  'aria-invalid'?: boolean | 'true' | 'false'
  'aria-describedby'?: string
}

/** Opens {@link ThemeFontTypePickerDialog} via `onPickerOpenChange`; render that dialog as a sibling of the parent shell dialog. */
export function ThemeTokenSelect({
  id,
  value,
  options,
  noneLabel,
  placeholder,
  onChange: _onChange,
  disabled,
  pickerOpen,
  onPickerOpenChange,
  ...triggerProps
}: ThemeTokenSelectProps) {
  const { t } = useTranslation('website')
  const { t: tc } = useTranslation('common')
  const clearedLabel = noneLabel || tc('none')
  const selected = options.find((option) => option.id === value)
  const invalid = triggerProps['aria-invalid'] === true || triggerProps['aria-invalid'] === 'true'
  const sample = t('textPreviewSample')

  return (
    <>
      {selected?.googleFontUrl ? <link rel="stylesheet" href={selected.googleFontUrl} /> : null}
      <button
        type="button"
        id={id}
        disabled={disabled}
        className={cn(
          'ui-shape-control flex min-h-10 w-full items-center gap-2 border border-input bg-transparent px-3 py-2 text-left text-sm',
          inputGroupFocusRingClassName,
          invalid && 'border-destructive focus-visible:ring-destructive/30',
          disabled && 'cursor-not-allowed opacity-50',
        )}
        onClick={() => onPickerOpenChange(true)}
        aria-haspopup="dialog"
        aria-expanded={pickerOpen}
        aria-required={triggerProps['aria-required']}
        aria-invalid={invalid || undefined}
        aria-describedby={triggerProps['aria-describedby']}
      >
        {selected ? (
          selected.fontFamily ? (
            <ThemeFontTypeOptionPreview option={selected} sample={sample} compact />
          ) : (
            <span className="min-w-0 truncate font-medium">{selected.label}</span>
          )
        ) : (
          <span className="text-muted-foreground">{placeholder ?? clearedLabel}</span>
        )}
        <ChevronDown className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>
    </>
  )
}