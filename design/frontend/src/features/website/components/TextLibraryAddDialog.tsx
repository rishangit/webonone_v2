import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { nanoid } from 'nanoid'
import { Save } from 'lucide-react'
import {
  PLATFORM_EMBED_QUERY,
  resolvePlatformEmbedParentOrigin,
  sendPlatformPeerDialogBusy,
  sendPlatformPeerDialogComplete,
  usePlatformPeerDialogSubmit,
  useRequestPlatformPeerDialog,
} from '@webonone/platform-embed'
import { Button, CustomDialog, LoadingState, mapZodIssuesToFieldErrors, useToast } from '@webonone/ui-kit'
import { useAppDispatch, useAppSelector } from '@/app/store/hooks'
import { isAllowedParentOrigin } from '@/features/auth/utils/identityConfig'
import { createTextLibrarySchema } from '../schemas/websiteThemeSchemas'
import { usableLibraryItems, WebsitePublishStatusField } from './WebsitePublishStatus'
import {
  websiteColorLibraryActions,
  websiteFontLibraryActions,
  websiteTextLibraryCreateActions,
  websiteTextLibraryUpdateActions,
} from '../store'
import { fallbackTextSize, resolveFontSize } from '../document/theme'
import { WEBSITE_BREAKPOINTS, type WebsiteBreakpoint, type WebsiteTextLibraryItem } from '../types'
import { defaultSizeByBreakpoint } from './theme-editor/textStyleDefaults'
import {
  flattenColorLibraryPalettes,
  formatPaletteScopedColorLabel,
  colorLibraryPaletteSelectOptions,
  libraryPreviewPaletteValues,
  remapLibraryColorOptionId,
} from '../utils/colorLibraryPalette'
import {
  buildTextLibraryFormFromItem,
  isTextLibraryFormHydrated,
} from '../utils/libraryElementDialogForm'
import { themeFontFamilyStyle } from '../utils/themeFontPreview'
import {
  defaultElementHtml,
  emptyWebsiteElementCustomization,
  finalizeElementCustomization,
  hasElementCustomization,
  normalizeWebsiteElementCustomization,
  withPaletteColors,
} from '../utils/websiteElementCustomization'
import { mapThemeFontTokenOptions } from './theme-editor/fontTypeOptions'
import { useWebsiteFontTypePicker } from '../hooks/useWebsiteFontTypePicker'
import { TextStyleBasicSettingsFields } from './TextStyleBasicSettingsFields'
import { WebsiteTextElementPreview } from './WebsiteTextElementPreview'
import { WebsiteTextStylePreviewPane } from './WebsiteTextStylePreviewPane'
import {
  WebsiteElementEditorTabs,
  type WebsiteElementEditorTab,
} from './WebsiteElementEditorTabs'
import { WEBSITE_PAGE_DIALOG_SIZE } from './WebsiteEntityDialogs'

function textLibraryDialogPath(itemId?: string, tab?: WebsiteElementEditorTab) {
  const path = itemId
    ? `/embed/dialogs/website/text-library/${itemId}`
    : '/embed/dialogs/website/text-library/create'
  return tab ? `${path}?tab=${encodeURIComponent(tab)}` : path
}

export function TextLibraryAddDialog({
  open,
  onOpenChange,
  item = null,
  initialTab,
  onSaved,
  chrome = 'dialog',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  item?: WebsiteTextLibraryItem | null
  initialTab?: WebsiteElementEditorTab
  onSaved?: () => void
  chrome?: 'dialog' | 'embed-page'
}) {
  const { t } = useTranslation('website')
  const { t: tc } = useTranslation('common')
  const { toast } = useToast()
  const dispatch = useAppDispatch()
  const [searchParams] = useSearchParams()
  const parentOrigin = resolvePlatformEmbedParentOrigin(searchParams, isAllowedParentOrigin)
  const create = useAppSelector((state) => state.websiteTextLibraryCreate)
  const update = useAppSelector((state) => state.websiteTextLibraryUpdate)
  const fonts = useAppSelector((state) => state.websiteFontLibrary)
  const colors = useAppSelector((state) => state.websiteColorLibrary)
  const isEdit = Boolean(item)
  const saving = isEdit ? update.status === 'saving' : create.status === 'saving'
  const colorOptions = useMemo(() => flattenColorLibraryPalettes(colors.items), [colors.items])
  const [name, setName] = useState('')
  const [publishStatus, setPublishStatus] = useState<'draft' | 'published'>('draft')
  const [fontId, setFontId] = useState('')
  const [elementStyleColorPaletteId, setElementStyleColorPaletteId] = useState('')
  const [fontColorPaletteId, setFontColorPaletteId] = useState('')
  const [colorOptionId, setColorOptionId] = useState('')
  const libraryPaletteOptions = useMemo(
    () => colorLibraryPaletteSelectOptions(colors.items, [elementStyleColorPaletteId, fontColorPaletteId]),
    [colors.items, elementStyleColorPaletteId, fontColorPaletteId],
  )
  const libraryStyleDefaultPaletteId = colors.items[0]?.id ?? ''
  const libraryStyleEffectivePaletteId = elementStyleColorPaletteId.trim() || libraryStyleDefaultPaletteId
  const libraryInheritPaletteName = colors.items.find((entry) => entry.id === libraryStyleEffectivePaletteId)?.name
  const libraryPerColorPaletteNoneLabel = libraryInheritPaletteName
    ? t('inheritColorPaletteNamed', { name: libraryInheritPaletteName })
    : t('inheritColorPalette')
  const libraryColorFieldOptions = colorOptions.map((color) => ({
    id: color.optionId,
    label: formatPaletteScopedColorLabel(color, t('paletteColorSlot', { index: color.slot })),
    swatch: color.value,
    paletteId: color.paletteId,
  }))
  const catalogsPending =
    open &&
    ((colors.listStatus === 'loading' && colors.items.length === 0) ||
      (fonts.listStatus === 'loading' && fonts.items.length === 0))
  const [editFormHydrating, setEditFormHydrating] = useState(false)
  const generalTabLoading = catalogsPending || editFormHydrating
  const [size, setSize] = useState(16)
  const [sizeByBreakpoint, setSizeByBreakpoint] = useState(() => defaultSizeByBreakpoint(16))
  const [previewBreakpoint, setPreviewBreakpoint] = useState<WebsiteBreakpoint>('lg')
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<string, string>>>({})
  const [customization, setCustomization] = useState(emptyWebsiteElementCustomization())
  const [elementTab, setElementTab] = useState<WebsiteElementEditorTab>(initialTab ?? 'preview')
  const [fontPickerOpen, setFontPickerOpen] = useState(false)
  const [draftId, setDraftId] = useState(() => nanoid())
  const scopeId = item?.id ?? draftId
  const title = isEdit ? t('editTextLibraryTitle') : t('addTextToLibraryTitle')
  const description = isEdit ? t('editTextLibraryDescription') : t('addTextToLibraryDescription')
  const dialogRequestId =
    chrome === 'embed-page'
      ? (searchParams.get(PLATFORM_EMBED_QUERY.DIALOG_REQUEST_ID)?.trim() ?? null)
      : null

  const { isHosted } = useRequestPlatformPeerDialog({
    parentOrigin: chrome === 'dialog' ? parentOrigin : null,
    open: chrome === 'dialog' && open,
    path: textLibraryDialogPath(item?.id, initialTab),
    title,
    description,
    submitLabel: tc('save'),
    ...WEBSITE_PAGE_DIALOG_SIZE,
    onResult: () => {
      onOpenChange(false)
      onSaved?.()
    },
    onCancel: () => onOpenChange(false),
  })

  const editSessionRef = useRef<string | null>(null)

  useLayoutEffect(() => {
    if (!open && chrome === 'dialog') return
    if (!open) {
      editSessionRef.current = null
      setEditFormHydrating(false)
      setFontPickerOpen(false)
      return
    }

    const sessionKey = `${item?.id ?? 'create'}:${initialTab ?? 'preview'}`
    if (editSessionRef.current === sessionKey) return
    editSessionRef.current = sessionKey

    const next = item?.definition
    const hydrated =
      item != null ? buildTextLibraryFormFromItem(item, fonts.items, colors.items, colorOptions) : null

    if (hydrated) {
      setName(hydrated.name)
      setPublishStatus(hydrated.publishStatus)
      setFontId(hydrated.fontId)
      setElementStyleColorPaletteId(hydrated.elementStyleColorPaletteId)
      setFontColorPaletteId(hydrated.fontColorPaletteId)
      setColorOptionId(hydrated.colorOptionId)
      setSize(hydrated.size)
      setSizeByBreakpoint(hydrated.sizeByBreakpoint)
      setPreviewBreakpoint('lg')
      setEditFormHydrating(false)
    } else {
      setEditFormHydrating(Boolean(item))
      setName(item?.name ?? '')
      setPublishStatus(item?.publishStatus ?? 'draft')
      setFontId('')
      setElementStyleColorPaletteId('')
      setFontColorPaletteId('')
      setColorOptionId('')
      setSize(next?.size ?? 16)
      setSizeByBreakpoint(
        next?.sizeByBreakpoint ? { ...defaultSizeByBreakpoint(next.size), ...next.sizeByBreakpoint } : defaultSizeByBreakpoint(next?.size ?? 16),
      )
      setPreviewBreakpoint('lg')
    }
    setCustomization(
      next ? normalizeWebsiteElementCustomization(next.customization) : emptyWebsiteElementCustomization(),
    )
    setElementTab(initialTab ?? 'preview')
    if (!item) setDraftId(nanoid())
    setFieldErrors({})
    dispatch(websiteTextLibraryCreateActions.createReset())
    dispatch(websiteTextLibraryUpdateActions.updateReset())
    if (fonts.items.length === 0) {
      dispatch(websiteFontLibraryActions.loadListRequested({ page: 1, pageSize: 48, force: true }))
    }
    if (colors.items.length === 0) {
      dispatch(websiteColorLibraryActions.loadListRequested({ page: 1, pageSize: 48, force: true }))
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the edit session opens, not when the list refreshes the same item
  }, [chrome, dispatch, initialTab, item?.id, open])

  useEffect(() => {
    if (!open || !item?.id) return
    if (editSessionRef.current !== `${item.id}:${initialTab ?? 'preview'}`) return
    if (isTextLibraryFormHydrated({ colorOptionId })) {
      setEditFormHydrating(false)
      return
    }
    const hydrated = buildTextLibraryFormFromItem(item, fonts.items, colors.items, colorOptions)
    if (!hydrated) {
      if (
        fonts.items.length > 0 &&
        colors.items.length > 0 &&
        fonts.listStatus !== 'loading' &&
        colors.listStatus !== 'loading'
      ) {
        setEditFormHydrating(false)
      }
      return
    }
    setName(hydrated.name)
    setPublishStatus(hydrated.publishStatus)
    setFontId(hydrated.fontId)
    setElementStyleColorPaletteId(hydrated.elementStyleColorPaletteId)
    setFontColorPaletteId(hydrated.fontColorPaletteId)
    setColorOptionId(hydrated.colorOptionId)
    setSize(hydrated.size)
    setSizeByBreakpoint(hydrated.sizeByBreakpoint)
    setEditFormHydrating(false)
  }, [
    colorOptionId,
    colorOptions,
    colors.items,
    colors.listStatus,
    fonts.items,
    fonts.listStatus,
    initialTab,
    item,
    open,
  ])

  useEffect(() => {
    if (!dialogRequestId || !parentOrigin) return
    sendPlatformPeerDialogBusy(parentOrigin, dialogRequestId, saving)
  }, [dialogRequestId, parentOrigin, saving])

  useEffect(() => {
    const status = isEdit ? update.status : create.status
    const error = isEdit ? update.error : create.error
    if (status === 'succeeded') {
      toast({ title: isEdit ? t('textLibraryUpdated') : t('textLibraryAdded') })
      dispatch(websiteTextLibraryCreateActions.createReset())
      dispatch(websiteTextLibraryUpdateActions.updateReset())
      if (dialogRequestId && parentOrigin) {
        sendPlatformPeerDialogComplete(parentOrigin, dialogRequestId)
      }
      onOpenChange(false)
      onSaved?.()
    }
    if (status === 'error') {
      toast({
        title: t('textLibrarySaveFailed'),
        description: error ?? undefined,
        variant: 'destructive',
      })
      dispatch(websiteTextLibraryCreateActions.createReset())
      dispatch(websiteTextLibraryUpdateActions.updateReset())
    }
  }, [
    create.error,
    create.status,
    dialogRequestId,
    dispatch,
    isEdit,
    onOpenChange,
    onSaved,
    parentOrigin,
    t,
    toast,
    update.error,
    update.status,
  ])

  function submit() {
    const font = fonts.items.find((entry) => entry.id === fontId)
    const color = colorOptions.find((entry) => entry.optionId === colorOptionId)
    if (!font || !color) {
      setFieldErrors({ library: t('pickFontAndColorRequired') })
      return
    }
    const finalizedCustomization = finalizeElementCustomization(
      customization,
      defaultElementHtml('text', scopeId, {
        color: color.value,
        fontFamily: font.family,
        fontSize: resolveFontSize({ size, sizeByBreakpoint }, previewBreakpoint),
      }),
      scopeId,
    )
    const savedSize = fallbackTextSize(sizeByBreakpoint)
    const hasDistinctBreakpointSizes = WEBSITE_BREAKPOINTS.some(
      (breakpoint) => sizeByBreakpoint[breakpoint] !== savedSize,
    )
    const parsed = createTextLibrarySchema.safeParse({
      name: name.trim(),
      publishStatus,
      definition: {
        fontName: font.name,
        googleFontUrl: font.googleFontUrl,
        family: font.family,
        colorName: `${color.paletteName} (${t('paletteColorSlot', { index: color.slot })})`,
        colorValue: color.value,
        size: savedSize,
        ...(hasDistinctBreakpointSizes ? { sizeByBreakpoint } : {}),
        ...(hasElementCustomization(finalizedCustomization) ? { customization: finalizedCustomization } : {}),
      },
    })
    if (!parsed.success) {
      setFieldErrors(mapZodIssuesToFieldErrors(parsed.error.issues))
      return
    }
    setFieldErrors({})
    if (item) {
      dispatch(websiteTextLibraryUpdateActions.updateRequested({ id: item.id, ...parsed.data }))
      return
    }
    dispatch(websiteTextLibraryCreateActions.createRequested(parsed.data))
  }

  usePlatformPeerDialogSubmit({
    parentOrigin: dialogRequestId ? parentOrigin : null,
    requestId: dialogRequestId,
    onSubmit: submit,
  })

  const previewSample = t('textPreviewSample')
  const font = fonts.items.find((entry) => entry.id === fontId)
  const color = colorOptions.find((entry) => entry.optionId === colorOptionId)
  const previewFontSize = resolveFontSize({ size, sizeByBreakpoint }, previewBreakpoint)
  const previewBaseStyle = {
    ...themeFontFamilyStyle(font?.family ?? ''),
    fontSize: previewFontSize,
    color: color?.value ?? '#111827',
  }
  const elementVisual = withPaletteColors(
    {
      color: previewBaseStyle.color,
      fontFamily: themeFontFamilyStyle(font?.family ?? '')?.fontFamily ?? font?.family ?? 'inherit',
      fontSize: previewBaseStyle.fontSize,
    },
    libraryPreviewPaletteValues(colors.items, colorOptions, [colorOptionId]),
  )
  const defaultHtml = defaultElementHtml('text', scopeId, elementVisual)
  const libraryFontOptions = mapThemeFontTokenOptions(
    usableLibraryItems(fonts.items, [fontId]),
    previewSample,
  )
  const { fontPickerDialog } = useWebsiteFontTypePicker({
    chrome,
    open: fontPickerOpen,
    onOpenChange: setFontPickerOpen,
    value: fontId,
    options: libraryFontOptions,
    allowNone: false,
    onChange: setFontId,
    peerDialogRequestId: dialogRequestId,
  })

  const generalFields = generalTabLoading ? (
    <LoadingState label={t('loadingTextLibrary')} />
  ) : (
    <>
    <WebsitePublishStatusField
      id="library-text-publish"
      value={publishStatus}
      disabled={saving}
      onChange={setPublishStatus}
    />
    <TextStyleBasicSettingsFields
      mode="edit"
      idPrefix="library-text"
      values={{
        name,
        fontId,
        styleColorPaletteId: elementStyleColorPaletteId,
        fontColorPaletteId,
        colorId: colorOptionId,
        size,
        sizeByBreakpoint,
      }}
      styleDefaultPaletteId={libraryStyleDefaultPaletteId}
      stylePaletteNoneLabel={tc('none')}
      perColorPaletteNoneLabel={libraryPerColorPaletteNoneLabel}
      getColorOptionsForPalette={(paletteId) => {
        const effective = paletteId.trim() || libraryStyleEffectivePaletteId
        return libraryColorFieldOptions.filter((entry) => entry.paletteId === effective)
      }}
      onRemapColorForPalette={({ toPaletteId, colorId }) =>
        remapLibraryColorOptionId(colorOptions, toPaletteId, colorId)
      }
      fontPickerOpen={fontPickerOpen}
      onFontPickerOpenChange={setFontPickerOpen}
      onChange={(next) => {
        const previousStyleEffective = libraryStyleEffectivePaletteId
        const nextStyleEffective = next.styleColorPaletteId.trim() || libraryStyleDefaultPaletteId
        const stylePaletteChanged = nextStyleEffective !== previousStyleEffective
        setName(next.name)
        setFontId(next.fontId)
        setElementStyleColorPaletteId(next.styleColorPaletteId)
        const fontPaletteUi =
          !next.fontColorPaletteId.trim() || next.fontColorPaletteId === previousStyleEffective
            ? ''
            : next.fontColorPaletteId
        setFontColorPaletteId(fontPaletteUi)
        if (
          stylePaletteChanged &&
          (!next.fontColorPaletteId.trim() || next.fontColorPaletteId === previousStyleEffective)
        ) {
          setColorOptionId(remapLibraryColorOptionId(colorOptions, nextStyleEffective, next.colorId))
        } else {
          setColorOptionId(next.colorId)
        }
        setSize(next.size)
        setSizeByBreakpoint(
          next.sizeByBreakpoint
            ? { ...defaultSizeByBreakpoint(next.size), ...next.sizeByBreakpoint }
            : defaultSizeByBreakpoint(next.size),
        )
      }}
      fieldErrors={{
        name: fieldErrors.name,
        fontId: fieldErrors.fontId,
        colorId: fieldErrors.colorId,
        size: fieldErrors.size ?? fieldErrors['definition.size'],
        ...Object.fromEntries(
          WEBSITE_BREAKPOINTS.map((breakpoint) => [
            `sizeByBreakpoint.${breakpoint}`,
            fieldErrors[`definition.sizeByBreakpoint.${breakpoint}`] ??
              fieldErrors[`sizeByBreakpoint.${breakpoint}`],
          ]),
        ),
      }}
      extraError={fieldErrors.library}
      fontOptions={libraryFontOptions}
      paletteOptions={libraryPaletteOptions}
      colorOptions={libraryColorFieldOptions}
      fontPlaceholder={t('pickFontRequired')}
      colorPlaceholder={t('pickColorRequired')}
    />
    </>
  )

  const body = (
    <WebsiteElementEditorTabs
      tab={elementTab}
      onTabChange={setElementTab}
      kind="text"
      scopeId={scopeId}
      customization={customization}
      defaultHtml={defaultHtml}
      visual={elementVisual}
      onCustomizationChange={setCustomization}
      preview={
        <WebsiteTextStylePreviewPane
          previewBreakpoint={previewBreakpoint}
          onPreviewBreakpointChange={setPreviewBreakpoint}
        >
          <WebsiteTextElementPreview
            scopeId={scopeId}
            customization={customization}
            defaultHtml={defaultHtml}
            visual={elementVisual}
            baseStyle={previewBaseStyle}
            previewSample={previewSample}
            remountKey={`${scopeId}-${fontId}-${colorOptionId}-${previewFontSize}-${previewBreakpoint}`}
            fontStylesheetUrl={font?.googleFontUrl}
            fontFamily={font?.family}
          />
        </WebsiteTextStylePreviewPane>
      }
      general={generalFields}
    />
  )

  if (chrome === 'embed-page') {
    return (
      <>
        <div className="flex w-full flex-col gap-4 p-4 sm:p-6">{body}</div>
        {fontPickerDialog}
      </>
    )
  }
  if (isHosted) return null

  return (
    <>
      <CustomDialog
        open={open}
        onOpenChange={onOpenChange}
        title={title}
        description={description}
        sizeWidth={WEBSITE_PAGE_DIALOG_SIZE.sizeWidth}
        sizeHeight={WEBSITE_PAGE_DIALOG_SIZE.sizeHeight}
        nestedDismissGuard={fontPickerOpen}
        footer={
          <>
            <Button type="button" variant="outline" className="h-10 px-4" onClick={() => onOpenChange(false)}>
              {tc('cancel')}
            </Button>
            <Button type="button" className="h-10 px-4" onClick={submit} disabled={saving}>
              <Save className="mr-2 h-4 w-4" aria-hidden />
              {saving ? (isEdit ? t('saving') : t('creating')) : tc('save')}
            </Button>
          </>
        }
      >
        {body}
      </CustomDialog>
      {fontPickerDialog}
    </>
  )
}
