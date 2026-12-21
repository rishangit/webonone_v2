import { Avatar, AvatarGroup, type AvatarProps } from '@webonone/ui-kit'

export type AvatarDemoUser = {
  src: string
  fallback: string
  alt: string
}

const AVATAR_SIZES: {
  size: NonNullable<AvatarProps['size']>
  label: string
  pixels: string
}[] = [
  { size: 'xs', label: 'xs', pixels: '24px' },
  { size: 'sm', label: 'sm', pixels: '32px' },
  { size: 'md', label: 'md', pixels: '40px' },
  { size: 'lg', label: 'lg', pixels: '48px' },
  { size: 'xl', label: 'xl', pixels: '64px' },
]

const GROUP_SIZES: NonNullable<AvatarProps['size']>[] = ['sm', 'md', 'lg']

type AvatarDemoProps = {
  users: readonly AvatarDemoUser[]
}

export function AvatarDemo({ users }: AvatarDemoProps) {
  return (
    <div className="space-y-8">
      <div>
        <p className="mb-4 text-sm font-medium text-foreground">Sizes (initials fallback)</p>
        <div className="flex flex-wrap items-end gap-6">
          {AVATAR_SIZES.map(({ size, label, pixels }) => (
            <div key={size} className="flex flex-col items-center gap-2">
              <Avatar size={size} fallback="JD" />
              <span className="text-center text-xs leading-tight text-muted-foreground">
                <span className="block font-medium text-foreground">{label}</span>
                <span>{pixels}</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-4 text-sm font-medium text-foreground">Sizes with photo</p>
        <div className="flex flex-wrap items-end gap-6">
          {AVATAR_SIZES.map(({ size, label, pixels }) => (
            <div key={size} className="flex flex-col items-center gap-2">
              <Avatar
                size={size}
                src={users[0]?.src}
                alt={users[0]?.alt ?? 'Demo user'}
                fallback={users[0]?.fallback ?? 'JD'}
              />
              <span className="text-center text-xs leading-tight text-muted-foreground">
                <span className="block font-medium text-foreground">{label}</span>
                <span>{pixels}</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-4 text-sm font-medium text-foreground">
          AvatarGroup — hover to expand (+N when more than max)
        </p>
        <div className="flex flex-wrap items-end gap-8">
          {GROUP_SIZES.map((size) => {
            const meta = AVATAR_SIZES.find((row) => row.size === size)
            return (
              <div key={size} className="flex flex-col items-center gap-2">
                <AvatarGroup users={[...users]} size={size} max={4} />
                <span className="text-center text-xs leading-tight text-muted-foreground">
                  <span className="block font-medium text-foreground">{meta?.label ?? size}</span>
                  <span>{meta?.pixels ?? ''}</span>
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}