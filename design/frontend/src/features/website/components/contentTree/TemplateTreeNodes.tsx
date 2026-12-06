import { useEffect, type Dispatch, type SetStateAction } from 'react'
import { useTranslation } from 'react-i18next'
import { Box } from 'lucide-react'
import { DropdownMenuItem, DropdownMenuSeparator } from '@webonone/ui-kit'
import { getAddonModuleByType } from '../../addons/registry'
import {
  addonCollapseKey,
  elementTreeTitle,
  listSlideTemplateTreeChildren,
  templateCollapseKey,
} from '../../document/contentTreeModel'
import {
  addonDropMove,
  hintForAddonRow,
  type TreeDrag,
  type TreeDropHint,
  type TreeDropPlacement,
} from '../../document/treeDrop'
import { findBlockPath } from '../../document/blockTree'
import type { DesignerSelection, WebsiteAddon, WebsiteBlock, WebsiteDocumentV1 } from '../../types'
import { CopyCanvasElementToAiMenuItem } from '../CopyCanvasElementToAiMenuItem'
import {
  ADDON_ICONS,
  TREE_ROW_STACK_CLASS,
  TreeDropFrame,
  TreeExpandToggle,
  TreeNavRow,
  TreeRowLayout,
  TreeRowMenu,
} from './treeUi'
import { readHostTemplate, type TemplateHostAddon } from '../../document/templateHost'

export type TemplateTreeCallbacks = {
  onSelect: (selection: DesignerSelection) => void
  onOpenTemplateBlockSettings?: (
    hostBlockId: string,
    sliderAddonId: string,
    templateBlockId: string,
  ) => void
  onOpenTemplateAddonSettings?: (
    hostBlockId: string,
    sliderAddonId: string,
    templateBlockId: string,
    templateAddonId: string,
  ) => void
  onLayerTemplateBlock?: (
    hostBlockId: string,
    sliderAddonId: string,
    templateBlockId: string,
    direction: 'up' | 'down',
  ) => void
  onDeleteTemplateBlock?: (
    hostBlockId: string,
    sliderAddonId: string,
    templateBlockId: string,
  ) => void
  onDuplicateTemplateBlock?: (
    hostBlockId: string,
    sliderAddonId: string,
    templateBlockId: string,
  ) => void
  onLayerTemplateAddon?: (
    hostBlockId: string,
    sliderAddonId: string,
    templateBlockId: string,
    templateAddonId: string,
    direction: 'up' | 'down',
  ) => void
  onDeleteTemplateAddon?: (
    hostBlockId: string,
    sliderAddonId: string,
    templateBlockId: string,
    templateAddonId: string,
  ) => void
  onCopyToAi?: (selection: DesignerSelection) => void
}

type TemplateTreeContext = TemplateTreeCallbacks & {
  hostBlockId: string
  hostAddonId: string
  selection: DesignerSelection | null
  canManage: boolean
  collapsed: Record<string, boolean>
  setCollapsed: Dispatch<SetStateAction<Record<string, boolean>>>
}

/** Expandable branch under a slider slide template (shell hidden). */
export function SlideTemplateTreeBranch({
  slideTemplate,
  context,
  depth,
}: {
  slideTemplate: WebsiteBlock
  context: TemplateTreeContext
  depth: number
}) {
  const { legacyShellAddons, blocks } = listSlideTemplateTreeChildren(slideTemplate)

  return (
    <div className={TREE_ROW_STACK_CLASS}>
      {legacyShellAddons.map((shellAddon) => (
        <TemplateContextAddonTreeNode
          key={shellAddon.id}
          addon={shellAddon}
          parentTemplateBlockId={slideTemplate.id}
          context={context}
          depth={depth}
        />
      ))}
      {blocks.map((child) => (
        <TemplateBlockTreeNode key={child.id} block={child} depth={depth} context={context} />
      ))}
    </div>
  )
}

/** Addon row inside a slider slide template — expands nested sliders recursively. */
export function TemplateContextAddonTreeNode({
  addon,
  parentTemplateBlockId,
  context,
  depth,
  collapseKeyPrefix = 'template-slider',
}: {
  addon: WebsiteAddon
  parentTemplateBlockId: string
  context: TemplateTreeContext
  depth: number
  collapseKeyPrefix?: string
}) {
  const { t } = useTranslation('website')
  const {
    hostBlockId,
    hostAddonId,
    selection,
    canManage,
    collapsed,
    setCollapsed,
    onSelect,
    onOpenTemplateAddonSettings,
    onLayerTemplateAddon,
    onDeleteTemplateAddon,
    onCopyToAi,
  } = context

  const module = getAddonModuleByType(addon.type)
  const typeLabel = module ? t(module.labelKey) : addon.type
  const label = elementTreeTitle(addon.name, typeLabel)
  const AddonIcon = ADDON_ICONS[addon.type]
  const slideTemplate = readHostTemplate(addon)
  const hasTemplate = slideTemplate != null
  const collapseKey = `${collapseKeyPrefix}:${addon.id}`
  const open = !collapsed[collapseKey]

  const addonSelected =
    selection?.kind === 'templateAddon' &&
    selection.templateAddonId === addon.id &&
    selection.sliderAddonId === hostAddonId &&
    selection.templateBlockId === parentTemplateBlockId

  const templateSelected =
    hasTemplate &&
    (selection?.kind === 'templateBlock' || selection?.kind === 'templateAddon') &&
    selection.sliderAddonId === hostAddonId

  useEffect(() => {
    if ((!addonSelected && !templateSelected) || !hasTemplate || !slideTemplate) return
    setCollapsed((current) => ({
      ...current,
      [collapseKey]: false,
      [templateCollapseKey(slideTemplate.id)]: false,
    }))
  }, [addonSelected, collapseKey, hasTemplate, setCollapsed, slideTemplate, templateSelected])

  return (
    <div className={TREE_ROW_STACK_CLASS}>
      <TreeRowLayout
        depth={depth}
        toggle={
          hasTemplate ? (
            <TreeExpandToggle
              open={open}
              expandLabel={t('expand')}
              collapseLabel={t('collapse')}
              onToggle={() => setCollapsed((current) => ({ ...current, [collapseKey]: !current[collapseKey] }))}
            />
          ) : undefined
        }
      >
        <TreeNavRow
          treeId={`template-addon:${addon.id}`}
            icon={AddonIcon}
            label={label}
            subtitle={typeLabel}
            hoverTarget={
              hostBlockId && hostAddonId
                ? {
                    kind: 'templateAddon',
                    hostBlockId,
                    sliderAddonId: hostAddonId,
                    templateBlockId: parentTemplateBlockId,
                    templateAddonId: addon.id,
                  }
                : undefined
            }
            active={addonSelected}
            onSelect={() =>
              onSelect({
                kind: 'templateAddon',
                hostBlockId,
                sliderAddonId: hostAddonId,
                templateBlockId: parentTemplateBlockId,
                templateAddonId: addon.id,
              })
            }
            menu={
              canManage ? (
                <TreeRowMenu ariaLabel={t('actionsFor', { name: label })}>
                  <DropdownMenuItem
                    onClick={() => {
                      onSelect({
                        kind: 'templateAddon',
                        hostBlockId,
                        sliderAddonId: hostAddonId,
                        templateBlockId: parentTemplateBlockId,
                        templateAddonId: addon.id,
                      })
                      onOpenTemplateAddonSettings?.(
                        hostBlockId,
                        hostAddonId,
                        parentTemplateBlockId,
                        addon.id,
                      )
                    }}
                  >
                    {t('openSettings')}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() =>
                      onLayerTemplateAddon?.(hostBlockId, hostAddonId, parentTemplateBlockId, addon.id, 'up')
                    }
                  >
                    {t('layerUp')}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() =>
                      onLayerTemplateAddon?.(hostBlockId, hostAddonId, parentTemplateBlockId, addon.id, 'down')
                    }
                  >
                    {t('layerDown')}
                  </DropdownMenuItem>
                  {onCopyToAi ? (
                    <CopyCanvasElementToAiMenuItem
                      onCopy={() =>
                        onCopyToAi({
                          kind: 'templateAddon',
                          hostBlockId,
                          sliderAddonId: hostAddonId,
                          templateBlockId: parentTemplateBlockId,
                          templateAddonId: addon.id,
                        })
                      }
                    />
                  ) : null}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() =>
                      onDeleteTemplateAddon?.(hostBlockId, hostAddonId, parentTemplateBlockId, addon.id)
                    }
                  >
                    {t('deleteAddon')}
                  </DropdownMenuItem>
                </TreeRowMenu>
              ) : null
            }
        />
      </TreeRowLayout>
      {open && hasTemplate && slideTemplate ? (
        <SlideTemplateTreeBranch slideTemplate={slideTemplate} context={context} depth={depth + 1} />
      ) : null}
    </div>
  )
}

/** Nested content block inside a slider slide template. */
export function TemplateBlockTreeNode({
  block,
  depth,
  context,
}: {
  block: WebsiteBlock
  depth: number
  context: TemplateTreeContext
}) {
  const { t } = useTranslation('website')
  const {
    hostBlockId,
    hostAddonId,
    selection,
    canManage,
    collapsed,
    setCollapsed,
    onSelect,
    onOpenTemplateBlockSettings,
    onLayerTemplateBlock,
    onDeleteTemplateBlock,
    onDuplicateTemplateBlock,
    onCopyToAi,
  } = context

  const collapseKey = templateCollapseKey(block.id)
  const open = !collapsed[collapseKey]
  const blockSelected =
    selection?.kind === 'templateBlock' &&
    selection.templateBlockId === block.id &&
    selection.sliderAddonId === hostAddonId

  const addons = [...block.addons].sort((a, b) => a.zIndex - b.zIndex)
  const children = [...(block.children ?? [])].sort((a, b) => a.zIndex - b.zIndex)
  const hasNesting = addons.length > 0 || children.length > 0

  return (
    <div className={TREE_ROW_STACK_CLASS}>
      <TreeRowLayout
        depth={depth}
        toggle={
          hasNesting ? (
            <TreeExpandToggle
              open={open}
              expandLabel={t('expand')}
              collapseLabel={t('collapse')}
              onToggle={() => setCollapsed((current) => ({ ...current, [collapseKey]: !current[collapseKey] }))}
            />
          ) : undefined
        }
      >
        <TreeNavRow
          treeId={`template-block:${block.id}`}
            icon={Box}
            label={elementTreeTitle(block.name, block.groupName?.trim() || t('block'))}
            subtitle={t('block')}
            hoverTarget={
              context.hostBlockId && context.hostAddonId
                ? {
                    kind: 'templateBlock',
                    hostBlockId: context.hostBlockId,
                    sliderAddonId: context.hostAddonId,
                    templateBlockId: block.id,
                  }
                : { kind: 'block', blockId: block.id }
            }
            active={blockSelected}
            onSelect={() =>
              onSelect({
                kind: 'templateBlock',
                hostBlockId,
                sliderAddonId: hostAddonId,
                templateBlockId: block.id,
              })
            }
            menu={
              canManage ? (
                <TreeRowMenu ariaLabel={t('actionsFor', { name: t('block') })}>
                  <DropdownMenuItem
                    onClick={() => {
                      onSelect({
                        kind: 'templateBlock',
                        hostBlockId,
                        sliderAddonId: hostAddonId,
                        templateBlockId: block.id,
                      })
                      onOpenTemplateBlockSettings?.(hostBlockId, hostAddonId, block.id)
                    }}
                  >
                    {t('openSettings')}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      onSelect({
                        kind: 'templateBlock',
                        hostBlockId,
                        sliderAddonId: hostAddonId,
                        templateBlockId: block.id,
                      })
                      onDuplicateTemplateBlock?.(hostBlockId, hostAddonId, block.id)
                    }}
                  >
                    {t('duplicate')}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => onLayerTemplateBlock?.(hostBlockId, hostAddonId, block.id, 'up')}
                  >
                    {t('layerUp')}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => onLayerTemplateBlock?.(hostBlockId, hostAddonId, block.id, 'down')}
                  >
                    {t('layerDown')}
                  </DropdownMenuItem>
                  {onCopyToAi ? (
                    <CopyCanvasElementToAiMenuItem
                      onCopy={() =>
                        onCopyToAi({
                          kind: 'templateBlock',
                          hostBlockId,
                          sliderAddonId: hostAddonId,
                          templateBlockId: block.id,
                        })
                      }
                    />
                  ) : null}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => onDeleteTemplateBlock?.(hostBlockId, hostAddonId, block.id)}
                  >
                    {t('deleteBlock')}
                  </DropdownMenuItem>
                </TreeRowMenu>
              ) : null
            }
        />
      </TreeRowLayout>
      {open && hasNesting ? (
        <div className={TREE_ROW_STACK_CLASS}>
          {addons.map((addon) => (
            <TemplateContextAddonTreeNode
              key={addon.id}
              addon={addon}
              parentTemplateBlockId={block.id}
              context={context}
              depth={depth + 1}
            />
          ))}
          {children.map((child) => (
            <TemplateBlockTreeNode key={child.id} block={child} depth={depth + 1} context={context} />
          ))}
        </div>
      ) : null}
    </div>
  )
}

/** Page-level slider addon row — uses addon selection + shared slide template branch. */
export function PageSliderAddonTreeNode({
  document,
  addon,
  hostBlockId,
  addonIndex,
  depth,
  context,
  drag,
  setDrag,
  dropHint,
  setDropHint,
  onMoveAddon,
  onMoveBlock,
  onLayer,
  onDeleteAddon,
  onDuplicateAddon,
  onOpenAddonSettings,
}: {
  document: WebsiteDocumentV1
  addon: TemplateHostAddon
  hostBlockId: string
  addonIndex: number
  depth: number
  context: TemplateTreeContext
  drag: TreeDrag | null
  setDrag: (drag: TreeDrag | null) => void
  dropHint: TreeDropHint | null
  setDropHint: (hint: TreeDropHint | null) => void
  onMoveAddon: (fromBlockId: string, addonId: string, toBlockId: string, toIndex: number) => void
  onMoveBlock: (blockId: string, toParentId: string | null, toIndex: number) => void
  onLayer: (target: { blockId: string; addonId?: string }, direction: 'up' | 'down') => void
  onDeleteAddon: (blockId: string, addonId: string) => void
  onDuplicateAddon?: (blockId: string, addonId: string) => void
  onOpenAddonSettings: (blockId: string, addonId: string) => void
}) {
  const { t } = useTranslation('website')
  const { selection, canManage, collapsed, setCollapsed, onSelect } = context
  const slideTemplate = readHostTemplate(addon)
  const hasTemplate = slideTemplate != null
  const collapseKey = addonCollapseKey(addon.id)
  const open = !collapsed[collapseKey]
  const rowPlacement = dropHint?.treeId === `addon:${addon.id}` ? dropHint.placement : null
  const module = getAddonModuleByType(addon.type)
  const typeLabel = module ? t(module.labelKey) : addon.type
  const label = elementTreeTitle(addon.name, typeLabel)
  const AddonIcon = ADDON_ICONS[addon.type]

  const addonSelected = selection?.kind === 'addon' && selection.addonId === addon.id
  const templateSelected =
    (selection?.kind === 'templateBlock' || selection?.kind === 'templateAddon') &&
    selection.sliderAddonId === addon.id

  useEffect(() => {
    if ((!addonSelected && !templateSelected) || !hasTemplate || !slideTemplate) return
    setCollapsed((current) => ({
      ...current,
      [collapseKey]: false,
      [templateCollapseKey(slideTemplate.id)]: false,
    }))
  }, [addonSelected, collapseKey, hasTemplate, setCollapsed, slideTemplate, templateSelected])

  function hostIsInsideDrag() {
    return drag?.kind === 'block' && findBlockPath(document, hostBlockId).some((block) => block.id === drag.blockId)
  }

  function hoverAddon(zone: TreeDropPlacement) {
    if (!drag) return
    setDropHint(
      hintForAddonRow({
        drag,
        zone,
        addonId: addon.id,
        addonIndex,
        hostBlockId,
        hostIsInsideDrag: hostIsInsideDrag(),
      }),
    )
  }

  function dropAddon(zone: TreeDropPlacement) {
    const move = drag
      ? addonDropMove({
          drag,
          zone,
          addonId: addon.id,
          addonIndex,
          hostBlockId,
          hostIsInsideDrag: hostIsInsideDrag(),
        })
      : null
    if (move?.kind === 'addon') {
      onMoveAddon(move.fromBlockId, move.addonId, move.toBlockId, move.toIndex)
      setCollapsed((current) => ({ ...current, [move.toBlockId]: false }))
    } else if (move?.kind === 'block') {
      onMoveBlock(move.blockId, move.toParentId, move.toIndex)
      if (move.toParentId) {
        const parentId = move.toParentId
        setCollapsed((current) => ({ ...current, [parentId]: false }))
      }
    }
    setDrag(null)
    setDropHint(null)
  }

  return (
    <div className={TREE_ROW_STACK_CLASS}>
      <TreeDropFrame
        placement={rowPlacement === 'inside' ? null : rowPlacement}
        onDragHover={canManage && drag ? hoverAddon : undefined}
        onDrop={canManage && drag ? dropAddon : undefined}
      >
        <TreeRowLayout
          depth={depth}
          toggle={
            hasTemplate ? (
              <TreeExpandToggle
                open={open}
                expandLabel={t('expand')}
                collapseLabel={t('collapse')}
                onToggle={() => setCollapsed((current) => ({ ...current, [collapseKey]: !current[collapseKey] }))}
              />
            ) : undefined
          }
        >
          <TreeNavRow
            treeId={`addon:${addon.id}`}
            icon={AddonIcon}
            label={label}
            subtitle={typeLabel}
            hoverTarget={{ kind: 'addon', blockId: hostBlockId, addonId: addon.id }}
            active={addonSelected}
            draggable={canManage}
            onSelect={() => onSelect({ kind: 'addon', blockId: hostBlockId, addonId: addon.id })}
            onDragStart={() => setDrag({ kind: 'addon', blockId: hostBlockId, addonId: addon.id, index: addonIndex })}
            onDragEnd={() => {
              setDrag(null)
              setDropHint(null)
            }}
            menu={
              canManage ? (
                <TreeRowMenu ariaLabel={t('actionsFor', { name: label })}>
                  <DropdownMenuItem
                    onClick={() => {
                      onSelect({ kind: 'addon', blockId: hostBlockId, addonId: addon.id })
                      onOpenAddonSettings(hostBlockId, addon.id)
                    }}
                  >
                    {t('openSettings')}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      onSelect({ kind: 'addon', blockId: hostBlockId, addonId: addon.id })
                      onDuplicateAddon?.(hostBlockId, addon.id)
                    }}
                  >
                    {t('duplicate')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onLayer({ blockId: hostBlockId, addonId: addon.id }, 'up')}>
                    {t('layerUp')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onLayer({ blockId: hostBlockId, addonId: addon.id }, 'down')}>
                    {t('layerDown')}
                  </DropdownMenuItem>
                  {context.onCopyToAi ? (
                    <CopyCanvasElementToAiMenuItem
                      onCopy={() =>
                        context.onCopyToAi?.({ kind: 'addon', blockId: hostBlockId, addonId: addon.id })
                      }
                    />
                  ) : null}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => onDeleteAddon(hostBlockId, addon.id)}
                  >
                    {t('deleteAddon')}
                  </DropdownMenuItem>
                </TreeRowMenu>
              ) : null
            }
          />
        </TreeRowLayout>
      </TreeDropFrame>
      {open && hasTemplate && slideTemplate ? (
        <SlideTemplateTreeBranch slideTemplate={slideTemplate} context={context} depth={depth + 1} />
      ) : null}
    </div>
  )
}
