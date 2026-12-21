import { cn } from '../lib/utils'

export type SessionTimingTextVariant = 'default' | 'destructive' | 'muted'

export type SessionTimingTextProps = {
  children: string
  variant?: SessionTimingTextVariant
  className?: string
}

const VARIANT_CLASS: Record<SessionTimingTextVariant, string> = {
  default: 'text-foreground',
  destructive: 'text-destructive',
  muted: 'text-muted-foreground',
}

/** Formatted session timing line (due in / delayed by / actual time) for details and lists. */
export function SessionTimingText({
  children,
  variant = 'default',
  className,
}: SessionTimingTextProps) {
  return (
    <span className={cn('text-sm tabular-nums', VARIANT_CLASS[variant], className)}>{children}</span>
  )
}