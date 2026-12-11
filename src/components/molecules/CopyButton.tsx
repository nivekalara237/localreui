import { useClipboard } from '@/hooks/useClipboard'
import { useI18n } from '@/i18n'
import { Button } from '../atoms/Button'

interface CopyButtonProps {
  text: string
  label?: string
  size?: 'sm' | 'md'
}

export function CopyButton({ text, label, size = 'sm' }: CopyButtonProps) {
  const { t } = useI18n()
  const { copied, copy } = useClipboard()
  const status = copied ? t('common.copied') : t('common.copy')
  return (
    <Button
      variant="ghost"
      size={size}
      icon={copied ? 'check' : 'copy'}
      iconOnly={!label}
      onClick={() => copy(text)}
      aria-label={copied ? status : (label ?? status)}
      title={status}
    >
      {label && (copied ? status : label)}
    </Button>
  )
}
