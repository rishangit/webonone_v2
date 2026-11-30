import type { AnalyticsRangeKey } from '../types/analytics.types'

export const ANALYTICS_RANGE_KEYS = ['today', '7d', '30d', '90d', 'year'] as const satisfies readonly AnalyticsRangeKey[]

export type AnalyticsFilterRangeKey = AnalyticsRangeKey | 'custom'

export const ANALYTICS_FILTER_RANGE_KEYS = [
  ...ANALYTICS_RANGE_KEYS,
  'custom',
] as const satisfies readonly AnalyticsFilterRangeKey[]
