import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Tabs, TabsContent, TabsList, TabsTrigger, tabsPageClassName, tabsPageContentClassName } from '@webonone/ui-kit'
import type { WebsiteBreakpoint } from '../../types'
import type { ElementVisualStyle, WebsiteElementCustomization, WebsiteElementKind } from '../../utils/websiteElementCustomization'
import {
  WebsiteElementCodeSection,
  type WebsiteElementEditorTab,
} from '../WebsiteElementEditorTabs'
import { WebsiteTextStyleInlinePreviewCard } from '../WebsiteTextStyleInlinePreviewCard'

/** Theme text style edit dialog — basic settings (with inline preview) + HTML/styles/scripts. */
export function ThemeTextStyleDialogEditorTabs({
  tab,
  onTabChange,
  kind,
  customization,
  onCustomizationChange,
  scopeId,
  defaultHtml,
  visual,
  general,
  previewBreakpoint,
  onPreviewBreakpointChange,
  preview,
}: {
  tab: WebsiteElementEditorTab
  onTabChange: (tab: WebsiteElementEditorTab) => void
  kind: WebsiteElementKind
  customization: WebsiteElementCustomization
  onCustomizationChange: (next: WebsiteElementCustomization) => void
  scopeId: string
  defaultHtml: string
  visual?: ElementVisualStyle
  general: ReactNode
  previewBreakpoint: WebsiteBreakpoint
  onPreviewBreakpointChange: (breakpoint: WebsiteBreakpoint) => void
  preview: ReactNode
}) {
  const { t } = useTranslation('website')

  const tabList = (
    <TabsList aria-label={t('elementEditorTabsLabel')}>
      <TabsTrigger value="general">{t('basicSettings')}</TabsTrigger>
      <TabsTrigger value="html">{t('elementTabHtml')}</TabsTrigger>
      <TabsTrigger value="styles">{t('elementTabStyles')}</TabsTrigger>
      <TabsTrigger value="scripts">{t('elementTabScripts')}</TabsTrigger>
    </TabsList>
  )

  const codeSectionProps = {
    kind,
    customization,
    onCustomizationChange,
    scopeId,
    defaultHtml,
    visual,
  }

  return (
    <Tabs
      value={tab === 'preview' ? 'general' : tab}
      onValueChange={(value) => onTabChange(value as WebsiteElementEditorTab)}
      className={tabsPageClassName}
    >
      {tabList}
      <TabsContent value="general" className={tabsPageContentClassName}>
        <div className="flex flex-col gap-3">
          {general}
          <WebsiteTextStyleInlinePreviewCard
            title={t('preview')}
            description={t('elementPreviewHint')}
            previewBreakpoint={previewBreakpoint}
            onPreviewBreakpointChange={onPreviewBreakpointChange}
          >
            {preview}
          </WebsiteTextStyleInlinePreviewCard>
        </div>
      </TabsContent>
      <TabsContent value="html" className={tabsPageContentClassName}>
        <WebsiteElementCodeSection section="html" {...codeSectionProps} />
      </TabsContent>
      <TabsContent value="styles" className={tabsPageContentClassName}>
        <WebsiteElementCodeSection section="styles" {...codeSectionProps} />
      </TabsContent>
      <TabsContent value="scripts" className={tabsPageContentClassName}>
        <WebsiteElementCodeSection section="scripts" {...codeSectionProps} />
      </TabsContent>
    </Tabs>
  )
}