import { useTranslation } from 'react-i18next'
import {
  EditableSectionCard,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  tabsPageClassName,
  tabsPageContentClassName,
} from '@webonone/ui-kit'
import type { WebsiteBreakpoint } from '../../types'
import type {
  ElementVisualStyle,
  WebsiteElementCustomization,
  WebsiteElementKind,
} from '../../utils/websiteElementCustomization'
import {
  defaultElementHtml,
  defaultElementStyles,
  effectiveElementHtml,
  effectiveElementStyles,
} from '../../utils/websiteElementCustomization'
import { WebsiteTextStyleInlinePreviewCard } from '../WebsiteTextStyleInlinePreviewCard'
import type { WebsiteElementEditorMode, WebsiteElementEditorTab } from '../WebsiteElementEditorTabs'

function CodeBlock({ value }: { value: string }) {
  return (
    <pre className="max-h-[320px] overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 font-mono text-xs text-foreground">
      {value.trim() ? value : '—'}
    </pre>
  )
}

function SectionCard({
  title,
  description,
  canEdit,
  onEdit,
  children,
}: {
  title: string
  description?: string
  canEdit: boolean
  onEdit?: () => void
  children: React.ReactNode
}) {
  return (
    <EditableSectionCard title={title} description={description} canEdit={canEdit} onEdit={onEdit}>
      {children}
    </EditableSectionCard>
  )
}

function elementHtmlPlaceholder(kind: WebsiteElementKind, t: (key: string) => string): string {
  if (kind === 'button') return t('elementHtmlPlaceholderButton')
  if (kind === 'block') return t('elementHtmlPlaceholderBlock')
  return t('elementHtmlPlaceholderText')
}

/** Theme text style detail page — preview + HTML/styles/scripts; basic settings open in the edit dialog only. */
export function ThemeTextStyleDetailViewTabs({
  tab,
  onTabChange,
  kind,
  customization,
  onCustomizationChange,
  scopeId,
  defaultHtml,
  visual,
  preview,
  previewBreakpoint,
  onPreviewBreakpointChange,
  mode = 'view',
  onEdit,
}: {
  tab: WebsiteElementEditorTab
  onTabChange: (tab: WebsiteElementEditorTab) => void
  kind: WebsiteElementKind
  customization: WebsiteElementCustomization
  onCustomizationChange: (next: WebsiteElementCustomization) => void
  scopeId: string
  defaultHtml: string
  visual?: ElementVisualStyle
  preview: React.ReactNode
  previewBreakpoint: WebsiteBreakpoint
  onPreviewBreakpointChange?: (breakpoint: WebsiteBreakpoint) => void
  mode?: WebsiteElementEditorMode
  onEdit?: (tab: WebsiteElementEditorTab) => void
}) {
  const { t } = useTranslation('website')
  const isView = mode === 'view'
  const canEditSection = isView && Boolean(onEdit)
  const htmlPlaceholder = elementHtmlPlaceholder(kind, t)
  const scopedDefaultHtml = defaultHtml || defaultElementHtml(kind, scopeId)
  const scopedDefaultStyles = defaultElementStyles(scopeId)
  const currentHtml = effectiveElementHtml(customization, scopedDefaultHtml, visual)
  const currentStyles = effectiveElementStyles(customization, scopedDefaultStyles, scopeId)

  const previewCard = (
    <WebsiteTextStyleInlinePreviewCard
      title={t('preview')}
      description={t('elementLivePreviewHint')}
      previewBreakpoint={previewBreakpoint}
      onPreviewBreakpointChange={onPreviewBreakpointChange}
      breakpointPlacement="titleTrailing"
      canEdit={canEditSection}
      onEdit={onEdit ? () => onEdit('general') : undefined}
    >
      {preview}
    </WebsiteTextStyleInlinePreviewCard>
  )

  const htmlBody = isView ? (
    <CodeBlock value={currentHtml} />
  ) : (
    <>
      <p className="text-xs text-muted-foreground">{htmlPlaceholder}</p>
      <Textarea
        id="element-html"
        aria-label={t('elementTabHtml')}
        className="min-h-[220px] font-mono text-sm"
        value={currentHtml}
        onChange={(event) => onCustomizationChange({ ...customization, html: event.target.value })}
        placeholder={htmlPlaceholder}
        readOnly={isView}
      />
    </>
  )

  const stylesBody = isView ? (
    <CodeBlock value={currentStyles} />
  ) : (
    <Textarea
      id="element-styles"
      aria-label={t('elementTabStyles')}
      className="min-h-[220px] font-mono text-sm"
      value={currentStyles}
      onChange={(event) => onCustomizationChange({ ...customization, styles: event.target.value })}
      placeholder={scopedDefaultStyles}
      readOnly={isView}
    />
  )

  const scriptsBody = isView ? (
    <CodeBlock value={customization.scripts} />
  ) : (
    <Textarea
      id="element-scripts"
      aria-label={t('elementTabScripts')}
      className="min-h-[160px] font-mono text-sm"
      value={customization.scripts}
      onChange={(event) => onCustomizationChange({ ...customization, scripts: event.target.value })}
      placeholder={t('elementScriptsHint')}
      readOnly={isView}
    />
  )

  const tabList = (
    <TabsList aria-label={t('elementEditorTabsLabel')}>
      <TabsTrigger value="preview">{t('preview')}</TabsTrigger>
      <TabsTrigger value="html">{t('elementTabHtml')}</TabsTrigger>
      <TabsTrigger value="styles">{t('elementTabStyles')}</TabsTrigger>
      <TabsTrigger value="scripts">{t('elementTabScripts')}</TabsTrigger>
    </TabsList>
  )

  const tabWithPreview = (content: React.ReactNode) => (
    <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-3">
      <div className="flex flex-col gap-3 lg:col-span-2">{content}</div>
      <div className="flex flex-col gap-3 lg:col-span-1">{previewCard}</div>
    </div>
  )

  const resolvedTab = tab === 'general' ? 'preview' : tab

  return (
    <Tabs
      value={resolvedTab}
      onValueChange={(value) => onTabChange(value as WebsiteElementEditorTab)}
      className={tabsPageClassName}
    >
      {tabList}
      <TabsContent value="preview" className={tabsPageContentClassName}>
        {previewCard}
      </TabsContent>
      <TabsContent value="html" className={tabsPageContentClassName}>
        {tabWithPreview(
          <SectionCard
            title={t('elementTabHtml')}
            description={t('elementHtmlCurrentHint')}
            canEdit={canEditSection}
            onEdit={onEdit ? () => onEdit('html') : undefined}
          >
            {htmlBody}
          </SectionCard>,
        )}
      </TabsContent>
      <TabsContent value="styles" className={tabsPageContentClassName}>
        {tabWithPreview(
          <SectionCard
            title={t('elementTabStyles')}
            description={t('elementStylesHint')}
            canEdit={canEditSection}
            onEdit={onEdit ? () => onEdit('styles') : undefined}
          >
            {stylesBody}
          </SectionCard>,
        )}
      </TabsContent>
      <TabsContent value="scripts" className={tabsPageContentClassName}>
        {tabWithPreview(
          <SectionCard
            title={t('elementTabScripts')}
            description={t('elementScriptsHint')}
            canEdit={canEditSection}
            onEdit={onEdit ? () => onEdit('scripts') : undefined}
          >
            {scriptsBody}
          </SectionCard>,
        )}
      </TabsContent>
    </Tabs>
  )
}