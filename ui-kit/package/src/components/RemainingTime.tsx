import { cva } from 'class-variance-authority'
import { cn } from '../lib/utils'
import { formatRemainingDuration } from '../lib/formatRemainingDuration'
import { formatDelayedByLabel } from '../lib/sessionTimingLabel'

const remainingTimeVariants = cva(
  'inline-flex shrink-0 self-center items-center text-xs font-semibold tabular-nums',
  {
    variants: {
      appearance: {
        chip: 'ui-tag',
        plain: 'border-0 bg-transparent px-0 py-0 font-medium',
      },
      kind: {
        upcoming: '',
        current: '',
        delayed: '',
        ended: '',
      },
    },
    compoundVariants: [
      {
        appearance: 'chip',
        kind: 'upcoming',
        className: 'text-warning',
      },
      {
        appearance: 'chip',
        kind: 'current',
        className: 'text-success',
      },
      {
        appearance: 'chip',
        kind: 'delayed',
        className: 'text-destructive',
      },
      {
        appearance: 'chip',
        kind: 'ended',
        className: 'font-normal text-muted-foreground',
      },
      {
        appearance: 'plain',
        kind: 'upcoming',
        className: 'text-primary',
      },
      {
        appearance: 'plain',
        kind: 'current',
        className: 'text-primary',
      },
      {
        appearance: 'plain',
        kind: 'delayed',
        className: 'font-semibold text-destructive',
      },
      {
        appearance: 'plain',
        kind: 'ended',
        className: 'font-normal text-muted-foreground',
      },
    ],
    defaultVariants: {
      appearance: 'chip',
      kind: 'upcoming',
    },
  },
)

export type RemainingTimeKind = 'upcoming' | 'current' | 'delayed' | 'ended'

export type RemainingTimeRunStatus = 'pending' | 'scheduled' | 'started' | 'ended'

export type RemainingTimeState = {
  kind: RemainingTimeKind
  label: string
}

export type RemainingTimeLabels = {
  ended?: string
  /** Generic label when start passed but run not started (window / default lists). */
  due?: string
  /** Full label when `pastStartUnstarted` is `delayed`; receives duration e.g. `12min`. */
  delayedBy?: (duration: string) => string
}

export type RemainingTimeProps = {
  start: string
  end: string
  now?: Date
  /**
   * Session run status. When `scheduled`, clock-past-start does **not** count as
   * in-progress (avoids showing time-until-end while status is still "Not started").
   */
  runStatus?: RemainingTimeRunStatus
  labels?: RemainingTimeLabels
  /**
   * When the run is still not started but the scheduled start has passed:
   * - `due` — show generic Due label (default)
   * - `delayed` — show overdue duration (duration appointments)
   */
  pastStartUnstarted?: 'due' | 'delayed'
  /** `chip` = semantic colored tag text; `plain` = primary/muted text without variant hues. */
  appearance?: 'chip' | 'plain'
  className?: string
}

export function resolveRemainingTime(
  startIso: string,
  endIso: string,
  now: Date = new Date(),
  labels?: RemainingTimeLabels,
  runStatus?: RemainingTimeRunStatus,
  pastStartUnstarted: 'due' | 'delayed' = 'due',
): RemainingTimeState {
  const endedLabel = labels?.ended ?? 'Ended'
  const dueLabel = labels?.due ?? 'Due'
  const start = new Date(startIso)
  const end = new Date(endIso)
  const nowMs = now.getTime()

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { kind: 'ended', label: endedLabel }
  }

  if (runStatus === 'ended') {
    return { kind: 'ended', label: endedLabel }
  }

  const notStarted = runStatus === 'pending' || runStatus === 'scheduled'

  if (notStarted) {
    if (nowMs < start.getTime()) {
      const remaining = formatRemainingDuration(start.getTime() - nowMs)
      return { kind: 'upcoming', label: remaining || dueLabel }
    }
    if (pastStartUnstarted === 'delayed') {
      const overdue = formatRemainingDuration(nowMs - start.getTime())
      return {
        kind: 'delayed',
        label: formatDelayedByLabel(overdue || '1min', labels?.delayedBy),
      }
    }
    if (nowMs < end.getTime()) {
      return { kind: 'upcoming', label: dueLabel }
    }
    return { kind: 'ended', label: endedLabel }
  }

  if (nowMs >= start.getTime() && nowMs < end.getTime()) {
    const remaining = formatRemainingDuration(end.getTime() - nowMs)
    return { kind: 'current', label: remaining || endedLabel }
  }

  if (nowMs < start.getTime()) {
    const remaining = formatRemainingDuration(start.getTime() - nowMs)
    return { kind: 'upcoming', label: remaining || endedLabel }
  }

  return { kind: 'ended', label: endedLabel }
}

function RemainingTime({
  start,
  end,
  now,
  runStatus,
  labels,
  pastStartUnstarted = 'due',
  appearance = 'chip',
  className,
}: RemainingTimeProps) {
  const timing = resolveRemainingTime(
    start,
    end,
    now,
    labels,
    runStatus,
    pastStartUnstarted,
  )

  return (
    <span
      data-tag-variant={appearance === 'chip' ? timing.kind : undefined}
      className={cn(
        remainingTimeVariants({ appearance, kind: timing.kind }),
        className,
      )}
    >
      {timing.label}
    </span>
  )
}

export { RemainingTime }