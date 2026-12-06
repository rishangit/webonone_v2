import { Check } from 'lucide-react'
import { ItemListContent, ItemListItem, cn, itemListRowActiveClassName } from '@webonone/ui-kit'
import { themeFontFamilyStyle } from '../../utils/themeFontPreview'
import type { ThemeTokenOption } from './ThemeTokenSelect'

export function ThemeFontTypeOptionPreview({
  option,
  sample,
  compact = false,
}: {
  option: ThemeTokenOption
  sample: string
  compact?: boolean
}) {
  const previewStyle = themeFontFamilyStyle(option.fontFamily)
  const previewText = option.previewText ?? sample
  return (
    <div className={cn('flex min-w-0 items-center gap-3', compact && 'gap-2')}>
      <span
        className={cn(
          'flex shrink-0 items-center justify-center rounded-md border border-[hsl(var(--glass-border))] bg-background leading-none',
          compact ? 'h-8 w-8 text-base' : 'h-10 w-10 text-lg',
        )}
        style={previewStyle}
        aria-hidden
      >
        Aa
      </span>
      <div className="min-w-0">
        <p className={cn('font-medium', compact && 'text-sm')}>{option.label}</p>
        {option.fontFamily ? (
          <p
            className={cn('truncate leading-snug text-muted-foreground', compact ? 'text-sm' : 'text-base')}
            style={previewStyle}
          >
            {previewText}
          </p>
        ) : null}
      </div>
    </div>
  )
}

export function ThemeFontTypeOptionRow({
  option,
  sample,
  selected,
  onSelect,
  disabled = false,
}: {
  option: ThemeTokenOption
  sample: string
  selected: boolean
  onSelect: () => void
  disabled?: boolean
}) {
  return (
    <ItemListItem
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-pressed={selected}
      aria-disabled={disabled}
      className={cn('cursor-pointer transition-colors', selected && itemListRowActiveClassName)}
      onClick={() => {
        if (disabled) return
        onSelect()
      }}
      onKeyDown={(event) => {
        if (disabled) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect()
        }
      }}
    >
      <ItemListContent>
        <ThemeFontTypeOptionPreview option={option} sample={sample} />
      </ItemListContent>
      {selected ? <Check className="h-5 w-5 shrink-0 self-center text-primary" aria-hidden /> : null}
    </ItemListItem>
  )
}