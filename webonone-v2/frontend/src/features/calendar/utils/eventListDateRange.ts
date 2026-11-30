export const EVENT_LIST_RANGE_KEYS = [
  'all',
  'today',
  '7d',
  '30d',
  '90d',
  'year',
  'custom',
] as const

export type EventListRangeKey = (typeof EVENT_LIST_RANGE_KEYS)[number]

export type EventListPresetKey = Exclude<EventListRangeKey, 'all' | 'custom'>

function toYmd(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Inclusive calendar presets ending today (local). */
export function eventListPresetRange(key: EventListPresetKey): { from: string; to: string } {
  const to = new Date()
  const from = new Date()
  from.setHours(0, 0, 0, 0)
  to.setHours(0, 0, 0, 0)
  if (key === 'today') {
    return { from: toYmd(from), to: toYmd(to) }
  }
  if (key === '7d') from.setDate(from.getDate() - 6)
  else if (key === '30d') from.setDate(from.getDate() - 29)
  else if (key === '90d') from.setDate(from.getDate() - 89)
  else from.setFullYear(from.getFullYear() - 1)
  return { from: toYmd(from), to: toYmd(to) }
}

export function eventListYmdFromDate(date: Date | undefined): string | undefined {
  if (!date) return undefined
  return toYmd(date)
}