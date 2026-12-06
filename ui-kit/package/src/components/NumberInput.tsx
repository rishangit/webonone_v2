import * as React from 'react'
import { cn } from '../lib/utils'
import { Input, numberInputChromeClassName, type InputProps } from './Input'

function clampNumber(value: number, min?: number, max?: number): number {
  let next = value
  if (min != null) next = Math.max(min, next)
  if (max != null) next = Math.min(max, next)
  return next
}

function partialNumberPattern(allowDecimal: boolean): RegExp {
  return allowDecimal ? /^-?\d*\.?\d*$/ : /^\d*$/
}

export interface NumberInputProps
  extends Omit<InputProps, 'type' | 'value' | 'defaultValue' | 'onChange' | 'aiAssist' | 'min' | 'max' | 'step'> {
  value: number
  onChange?: (value: number) => void
  min?: number
  max?: number
  step?: number
  /** Applied when the value is empty or not a finite number on blur. */
  emptyFallback?: number
}

const NumberInput = React.forwardRef<HTMLInputElement, NumberInputProps>(
  (
    {
      value,
      onChange,
      min,
      max,
      step = 1,
      emptyFallback = 0,
      onBlur,
      onFocus,
      className,
      ...props
    },
    ref,
  ) => {
    const allowDecimal = !Number.isInteger(step)
    const partialPattern = partialNumberPattern(allowDecimal)
    const [editing, setEditing] = React.useState(false)
    const [draft, setDraft] = React.useState('')

    function commit(raw: string) {
      const trimmed = raw.trim()
      if (!trimmed) {
        onChange?.(emptyFallback)
        return
      }
      const parsed = Number(trimmed)
      if (!Number.isFinite(parsed)) return
      onChange?.(clampNumber(parsed, min, max))
    }

    function beginEdit() {
      setEditing(true)
      setDraft(String(value))
    }

    return (
      <Input
        ref={ref}
        type="text"
        inputMode={allowDecimal ? 'decimal' : 'numeric'}
        autoComplete="off"
        value={editing ? draft : String(value)}
        aiAssist={false}
        className={cn(numberInputChromeClassName, className)}
        onFocus={(event) => {
          beginEdit()
          onFocus?.(event)
        }}
        onChange={(event) => {
          const raw = event.target.value
          if (!partialPattern.test(raw)) return
          setDraft(raw)
          const trimmed = raw.trim()
          if (!trimmed) return
          const parsed = Number(trimmed)
          if (!Number.isFinite(parsed)) return
          onChange?.(clampNumber(parsed, min, max))
        }}
        onBlur={(event) => {
          if (editing) commit(draft)
          setEditing(false)
          onBlur?.(event)
        }}
        {...props}
      />
    )
  },
)
NumberInput.displayName = 'NumberInput'

export { NumberInput }