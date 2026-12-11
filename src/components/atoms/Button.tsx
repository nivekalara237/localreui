import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { Icon, type IconName } from './Icon'

type Variant = 'solid' | 'outline' | 'ghost'
type Size = 'sm' | 'md'

interface Look {
  variant?: Variant
  size?: Size
  icon?: IconName
  iconOnly?: boolean
}

const variants: Record<Variant, string> = {
  solid: 'bg-btn text-btn-ink border border-transparent hover:opacity-90',
  outline: 'border border-line-strong text-ink hover:border-ink hover:bg-surface-2',
  ghost: 'border border-transparent text-muted hover:bg-surface-2 hover:text-ink',
}

const sizes: Record<Size, string> = {
  sm: 'h-8 text-[13px]',
  md: 'h-9 text-sm',
}

function look({ variant = 'outline', size = 'md', iconOnly }: Look, className = '') {
  const width = iconOnly ? (size === 'sm' ? 'w-8' : 'w-9') : size === 'sm' ? 'px-3' : 'px-4'
  return `inline-flex shrink-0 items-center justify-center gap-2 rounded font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${width} ${className}`
}

function Content({ icon, children }: { icon?: IconName; children?: ReactNode }) {
  return (
    <>
      {icon && <Icon name={icon} />}
      {children}
    </>
  )
}

type ButtonProps = Look & ButtonHTMLAttributes<HTMLButtonElement>

export function Button({ variant, size, icon, iconOnly, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={look({ variant, size, iconOnly }, className)} {...rest}>
      <Content icon={icon}>{children}</Content>
    </button>
  )
}

type LinkButtonProps = Look & LinkProps

export function LinkButton({ variant, size, icon, iconOnly, className, children, ...rest }: LinkButtonProps) {
  return (
    <Link className={look({ variant, size, iconOnly }, className)} {...rest}>
      <Content icon={icon}>{children}</Content>
    </Link>
  )
}

type AnchorButtonProps = Look & AnchorHTMLAttributes<HTMLAnchorElement>

export function AnchorButton({ variant, size, icon, iconOnly, className, children, ...rest }: AnchorButtonProps) {
  return (
    <a className={look({ variant, size, iconOnly }, className)} {...rest}>
      <Content icon={icon}>{children}</Content>
    </a>
  )
}
