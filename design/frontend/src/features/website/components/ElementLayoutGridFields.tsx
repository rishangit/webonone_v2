import { useTranslation } from 'react-i18next'
import { FormField, Input } from '@webonone/ui-kit'
import {
  layoutHeightFromRowSpan,
  layoutRowFromTop,
  layoutRowSpanFromHeight,
  layoutTopFromRow,
  rectFromGridCells,
  type LayoutLimits,
} from '../document/layout'
import type { LayoutRect } from '../types'

interface ElementLayoutGridFieldsProps {
  rect: LayoutRect
  limits: LayoutLimits
  onChange: (next: LayoutRect) => void
  idPrefix: string
  breakpointLabel?: string
}

function parseIntField(raw: string, fallback: number): number {
  const value = Number.parseInt(raw, 10)
  return Number.isFinite(value) ? value : fallback
}

export function ElementLayoutGridFields({
  rect,
  limits,
  onChange,
  idPrefix,
  breakpointLabel,
}: ElementLayoutGridFieldsProps) {
  const { t } = useTranslation('website')

  const row = layoutRowFromTop(rect.top)
  const rowSpan = layoutRowSpanFromHeight(rect.height, limits.minRowSpan)

  function applyGrid(cells: { col: number; row: number; colSpan: number; rowSpan: number }) {
    onChange(rectFromGridCells(cells, limits))
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-medium text-foreground">{t('elementLayoutSection')}</p>
        <p className="text-xs text-muted-foreground">
          {breakpointLabel
            ? t('elementLayoutParentHintBreakpoint', { breakpoint: breakpointLabel })
            : t('elementLayoutParentHint')}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label={t('elementLayoutX')} htmlFor={`${idPrefix}-layout-col`}>
          <Input
            id={`${idPrefix}-layout-col`}
            type="number"
            min={1}
            max={12}
            value={rect.col}
            onChange={(event) => {
              applyGrid({
                col: parseIntField(event.target.value, rect.col),
                row,
                colSpan: rect.colSpan,
                rowSpan,
              })
            }}
          />
        </FormField>
        <FormField label={t('elementLayoutY')} htmlFor={`${idPrefix}-layout-row`}>
          <Input
            id={`${idPrefix}-layout-row`}
            type="number"
            min={1}
            max={5000}
            value={row}
            onChange={(event) => {
              const nextRow = parseIntField(event.target.value, row)
              onChange({
                ...rect,
                top: layoutTopFromRow(nextRow),
              })
            }}
          />
        </FormField>
        <FormField label={t('elementLayoutWidth')} htmlFor={`${idPrefix}-layout-col-span`}>
          <Input
            id={`${idPrefix}-layout-col-span`}
            type="number"
            min={limits.minColSpan}
            max={12}
            value={rect.colSpan}
            onChange={(event) => {
              applyGrid({
                col: rect.col,
                row,
                colSpan: parseIntField(event.target.value, rect.colSpan),
                rowSpan,
              })
            }}
          />
        </FormField>
        <FormField label={t('elementLayoutHeight')} htmlFor={`${idPrefix}-layout-row-span`}>
          <Input
            id={`${idPrefix}-layout-row-span`}
            type="number"
            min={limits.minRowSpan}
            max={5000}
            value={rowSpan}
            onChange={(event) => {
              const nextSpan = parseIntField(event.target.value, rowSpan)
              onChange({
                ...rect,
                height: layoutHeightFromRowSpan(nextSpan, limits.minRowSpan, limits.minHeight),
              })
            }}
          />
        </FormField>
      </div>
    </div>
  )
}