export type ChipVariant = 'outline' | 'solid'

/** Classes of a chip, for links and buttons that look like one. */
export function chipClass(variant: ChipVariant = 'outline', mono = false) {
  const tone = variant === 'solid' ? 'border-ink bg-ink text-canvas' : 'border-ink text-ink'
  return `inline-flex h-5 items-center gap-1.5 border px-1.5 text-[11px] font-medium leading-none ${mono ? 'font-mono' : ''} ${tone}`
}
