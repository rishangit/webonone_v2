import {
  formatDelayedByLabel,
  formatDueInLabel,
  SessionTimingText,
} from '@webonone/ui-kit'
import type { TFunction } from 'i18next'
import type { SessionControlTimingDisplay } from '@/features/calendar/utils/sessionControlTiming'

type SessionControlTimingFieldProps = {
  label: string
  display: SessionControlTimingDisplay
  t: TFunction<'calendar'>
}

export function SessionControlTimingField({
  label,
  display,
  t,
}: SessionControlTimingFieldProps) {
  let value: string
  let variant: 'default' | 'destructive' | 'muted' = 'default'

  switch (display.kind) {
    case 'empty':
      value = '—'
      variant = 'muted'
      break
    case 'actual':
      value = display.text
      break
    case 'due':
      value = formatDueInLabel(display.duration, (duration) =>
        t('sessionDetail.controls.dueIn', { duration }),
      )
      break
    case 'delayed':
      value = formatDelayedByLabel(display.duration, (duration) =>
        t('sessionDetail.controls.delayedBy', { duration }),
      )
      variant = 'destructive'
      break
  }

  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <SessionTimingText variant={variant}>{value}</SessionTimingText>
    </div>
  )
}
