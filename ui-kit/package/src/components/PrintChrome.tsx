import type { ReactNode } from 'react'
import { Printer } from 'lucide-react'
import { cn } from '../lib/utils'
import { Button } from './Button'
import { useBrowserPrint } from '../hooks/useBrowserPrint'

/** Tailwind class: hide this node when printing (toolbar, back buttons, etc.). */
export const printHiddenClassName = 'print:hidden'

type PrintToolbarProps = {
  printLabel?: string
  className?: string
  children?: ReactNode
}

/** Screen-only print trigger; aligns with sale bill / barcode label flows. */
export function PrintToolbar({ printLabel = 'Print', className, children }: PrintToolbarProps) {
  const { print } = useBrowserPrint()
  return (
    <div className={cn('flex flex-wrap items-center gap-2', printHiddenClassName, className)}>
      <Button type="button" variant="outline" size="sm" onClick={print}>
        <Printer className="mr-2 h-4 w-4" aria-hidden />
        {printLabel}
      </Button>
      {children}
    </div>
  )
}

type PrintableSheetProps = {
  children: ReactNode
  className?: string
}

/** Wrapper for print-friendly content (labels, bills). */
export function PrintableSheet({ children, className }: PrintableSheetProps) {
  return (
    <div
      className={cn(
        'rounded-lg border border-[hsl(var(--glass-border))] bg-background p-6 text-foreground',
        className,
      )}
    >
      {children}
    </div>
  )
}