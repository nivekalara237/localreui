interface StepperProps {
  steps: string[]
  current: number
  /** Steps that can be opened: the ones before the first invalid step. */
  reachable: number
  onSelect: (step: number) => void
}

export function Stepper({ steps, current, reachable, onSelect }: StepperProps) {
  return (
    <ol className="grid gap-2 sm:grid-cols-4">
      {steps.map((label, i) => {
        const state = i === current ? 'current' : i < current ? 'done' : 'todo'
        return (
          <li key={label}>
            <button
              type="button"
              disabled={i > reachable}
              onClick={() => onSelect(i)}
              aria-current={state === 'current' ? 'step' : undefined}
              className={`flex w-full items-center gap-2.5 border-t-4 pt-2 text-left text-sm disabled:cursor-not-allowed ${
                state === 'todo' ? 'border-line text-subtle' : 'border-ink text-ink'
              }`}
            >
              <span
                className={`grid size-6 shrink-0 place-items-center border text-xs font-medium ${
                  state === 'current' ? 'border-ink bg-ink text-canvas' : 'border-line-strong'
                }`}
              >
                {state === 'done' ? '✓' : i + 1}
              </span>
              <span className={state === 'current' ? 'font-semibold' : ''}>{label}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
