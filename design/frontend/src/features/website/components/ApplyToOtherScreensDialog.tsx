import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Save } from 'lucide-react'
import { Button, Checkbox, CustomDialog } from '@webonone/ui-kit'
import { SIZE_LABEL_KEYS } from './theme-editor/textStyleDefaults'
import { WEBSITE_BREAKPOINTS, type WebsiteBreakpoint } from '../types'

interface ApplyToOtherScreensDialogProps {
  open: boolean
  sourceBreakpoint: WebsiteBreakpoint
  onOpenChange: (open: boolean) => void
  onApply: (targets: WebsiteBreakpoint[]) => void
}

export function ApplyToOtherScreensDialog({
  open,
  sourceBreakpoint,
  onOpenChange,
  onApply,
}: ApplyToOtherScreensDialogProps) {
  const { t } = useTranslation('website')
  const { t: tc } = useTranslation('common')
  const [selected, setSelected] = useState<Set<WebsiteBreakpoint>>(() => new Set())

  useEffect(() => {
    if (!open) return
    setSelected(new Set(WEBSITE_BREAKPOINTS.filter((bp) => bp !== sourceBreakpoint)))
  }, [open, sourceBreakpoint])

  function toggle(breakpoint: WebsiteBreakpoint, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (checked) next.add(breakpoint)
      else next.delete(breakpoint)
      return next
    })
  }

  function submit() {
    onApply([...selected])
    onOpenChange(false)
  }

  return (
    <CustomDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('applyToOtherScreensTitle')}
      description={t('applyToOtherScreensDescription', { breakpoint: sourceBreakpoint })}
      sizeWidth="small"
      sizeHeight="auto"
      maxWidth="max-w-md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-10 border-[hsl(var(--glass-border))] px-4 text-foreground hover:bg-accent"
            onClick={() => onOpenChange(false)}
          >
            {tc('cancel')}
          </Button>
          <Button type="button" className="h-10 px-4" disabled={selected.size === 0} onClick={submit}>
            <Save className="mr-2 h-4 w-4" aria-hidden />
            {t('apply')}
          </Button>
        </>
      }
    >
      <ul className="space-y-2">
        {WEBSITE_BREAKPOINTS.map((breakpoint) => {
          const isSource = breakpoint === sourceBreakpoint
          return (
            <li key={breakpoint}>
              <label
                className={
                  isSource
                    ? 'flex cursor-not-allowed items-center gap-2 rounded-md border border-[hsl(var(--glass-border))] bg-muted/40 px-3 py-2 text-sm text-muted-foreground'
                    : 'flex cursor-pointer items-center gap-2 rounded-md border border-[hsl(var(--glass-border))] px-3 py-2 text-sm'
                }
              >
                <Checkbox
                  checked={isSource ? false : selected.has(breakpoint)}
                  disabled={isSource}
                  onCheckedChange={(value) => toggle(breakpoint, value === true)}
                />
                <span className="font-medium">{t(SIZE_LABEL_KEYS[breakpoint])}</span>
                {isSource ? (
                  <span className="ml-auto text-xs text-muted-foreground">{t('applyToOtherScreensSource')}</span>
                ) : null}
              </label>
            </li>
          )
        })}
      </ul>
    </CustomDialog>
  )
}