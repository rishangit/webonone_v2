import type { ReactNode } from 'react'
import { cn } from '../lib/utils'
import { ImagePreview } from '../components/ImagePreview'
import { ItemListCard } from './ItemListCard'
import { itemListMenuClassName } from '../components/ItemList'
import { shapeImageFlushClassName } from '../lib/shape'

/** Pass to `ImagePreview` (or similar) inside collection card media — fills the top band. */
export const itemListCardImageClassName = cn(
  shapeImageFlushClassName,
  'h-full w-full max-h-none rounded-none border-0 shadow-none',
)

export function ItemListCardPlaceholderImage({ alt = '' }: { alt?: string }) {
  return <ImagePreview src={null} alt={alt} className={itemListCardImageClassName} />
}

export const itemListCardMediaClassName =
  'item-list-card-media aspect-[5/4] w-full overflow-hidden bg-muted sm:aspect-[4/3] [&_img]:object-cover [&>*]:h-full [&>*]:w-full [&>*]:max-h-none'

/** Title inside collection card body (below hero image). */
export const itemListCardTitleClassName =
  'line-clamp-2 text-[0.9375rem] font-semibold leading-snug tracking-tight text-foreground'

/** Supporting copy under card title. */
export const itemListCardSubtitleClassName =
  'line-clamp-2 text-sm leading-relaxed text-muted-foreground'

export const itemListCardBodyClassName = 'flex min-h-0 min-w-0 flex-1 flex-col gap-1.5 px-4 py-3.5'

export const itemListCardMenuOverlayClassName = cn(
  'absolute right-2 top-2 z-10 rounded-lg bg-background/85 p-0.5 shadow-sm backdrop-blur-sm',
  itemListMenuClassName,
)

export interface ItemListCollectionCardProps {
  /** Full-width media (usually `ImagePreview` with `itemListCardImageClassName`). */
  image: ReactNode
  /** Row actions — rendered in the top-right over the image. */
  menu?: ReactNode
  /** Detail block below the image. */
  children: ReactNode
  onBodyClick?: () => void
  className?: string
}

export function ItemListCollectionCard({
  image,
  menu,
  children,
  onBodyClick,
  className,
}: ItemListCollectionCardProps) {
  const navigableClassName =
    'flex w-full flex-col items-stretch cursor-pointer border-0 bg-transparent p-0 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring'

  const body = onBodyClick ? (
    <button type="button" className={cn(navigableClassName, 'rounded-md')} onClick={onBodyClick}>
      {children}
    </button>
  ) : (
    children
  )

  const media = onBodyClick ? (
    <button type="button" className={navigableClassName} onClick={onBodyClick}>
      <div className={itemListCardMediaClassName}>{image}</div>
    </button>
  ) : (
    <div className={itemListCardMediaClassName}>{image}</div>
  )

  return (
    <ItemListCard className={className}>
      <div className="relative w-full shrink-0">
        {media}
        {menu ? <div className={itemListCardMenuOverlayClassName}>{menu}</div> : null}
      </div>
      <div className={itemListCardBodyClassName}>{body}</div>
    </ItemListCard>
  )
}
