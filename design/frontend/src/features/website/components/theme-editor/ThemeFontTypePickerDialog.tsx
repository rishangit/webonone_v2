import type { ReactNode } from 'react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, CustomDialog, ItemList, ItemListEmpty } from '@webonone/ui-kit'
import { WEBSITE_FONT_TYPE_PICKER_DIALOG_SIZE } from '../../utils/websiteFontTypePickerSession'
import { THEME_TOKEN_NONE } from './types'
import { ThemeFontTypeOptionRow } from './ThemeFontTypeOptionRow'
import type { ThemeTokenOption } from './ThemeTokenSelect'

/** @deprecated Use WEBSITE_FONT_TYPE_PICKER_DIALOG_SIZE */
export const THEME_FONT_TYPE_PICKER_SIZE = WEBSITE_FONT_TYPE_PICKER_DIALOG_SIZE

export function ThemeFontTypePickerDialog({
  open,
  onOpenChange,
  value,
  options,
  allowNone = true,
  noneLabel,
  onChange,
  stackLevel = 1,
  chrome = 'dialog',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  value: string
  options: ThemeTokenOption[]
  allowNone?: boolean
  noneLabel?: string
  onChange: (id: string) => void
  stackLevel?: number
  chrome?: 'dialog' | 'embed-page'
}) {
  const { t } = useTranslation('website')
  const { t: tc } = useTranslation('common')
  const sample = t('textPreviewSample')
  const clearedLabel = noneLabel ?? tc('none')

  const fontUrls = useMemo(() => {
    const urls = new Set<string>()
    for (const option of options) {
      const url = option.googleFontUrl?.trim()
      if (url) urls.add(url)
    }
    return [...urls]
  }, [options])

  function select(id: string) {
    onChange(id)
    onOpenChange(false)
  }

  let listBody: ReactNode
  if (options.length === 0 && !allowNone) {
    listBody = <ItemListEmpty>{t('emptyFonts')}</ItemListEmpty>
  } else {
    listBody = (
      <ItemList>
        {allowNone ? (
          <ThemeFontTypeOptionRow
            option={{ id: THEME_TOKEN_NONE, label: clearedLabel }}
            sample={sample}
            selected={!value}
            onSelect={() => select('')}
          />
        ) : null}
        {options.map((option) => (
          <ThemeFontTypeOptionRow
            key={option.id}
            option={option}
            sample={sample}
            selected={value === option.id}
            onSelect={() => select(option.id)}
          />
        ))}
      </ItemList>
    )
  }

  const body = (
    <div className="space-y-3">
      {fontUrls.map((url) => (
        <link key={url} rel="stylesheet" href={url} />
      ))}
      {listBody}
    </div>
  )

  if (chrome === 'embed-page') {
    return <div className="flex w-full min-h-0 flex-col gap-4 p-4 sm:p-6">{body}</div>
  }

  return (
    <CustomDialog
      open={open}
      onOpenChange={onOpenChange}
      stackLevel={stackLevel}
      title={t('selectFontTypeTitle')}
      description={t('selectFontTypeDescription')}
      sizeWidth={WEBSITE_FONT_TYPE_PICKER_DIALOG_SIZE.sizeWidth}
      sizeHeight={WEBSITE_FONT_TYPE_PICKER_DIALOG_SIZE.sizeHeight}
      footer={
        <Button
          type="button"
          variant="outline"
          className="h-10 px-4 border-[hsl(var(--glass-border))] text-foreground hover:bg-accent"
          onClick={() => onOpenChange(false)}
        >
          {tc('cancel')}
        </Button>
      }
    >
      {body}
    </CustomDialog>
  )
}