import { Icon } from './Icon'
import { osPaths } from './osPaths'

interface OsIconProps {
  os: string | null
  size?: number
  className?: string
}

export function OsIcon({ os, size = 16, className }: OsIconProps) {
  const path = os ? osPaths[os] : undefined
  if (!path) return <Icon name="file" size={size} className={className} />
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true" className={className}>
      <path d={path} />
    </svg>
  )
}
