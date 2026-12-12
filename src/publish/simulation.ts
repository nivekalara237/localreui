import { partsCount, sendMode, uploadOrder, type StagedFile } from './files'

/**
 * The requests a real publish would send, in order. Shown to the user, and the plan the
 * API client will follow once the interface is wired to the server.
 */
export interface PlannedRequest {
  method: 'PUT' | 'POST'
  path: string
  note?: { key: string; vars?: Record<string, string | number> }
}

export function requestPlan(product: string, version: string, files: StagedFile[], latest: boolean): PlannedRequest[] {
  const base = `/${product}/artifacts/${version}`
  const plan: PlannedRequest[] = [{ method: 'PUT', path: `${base}/files/registry.yaml` }]
  for (const f of uploadOrder(files)) {
    if (sendMode(f.file.size) === 'parts') {
      plan.push({
        method: 'POST',
        path: `${base}/uploads`,
        note: { key: 'publish.plan.parts', vars: { name: f.file.name, parts: partsCount(f.file.size) } },
      })
    } else {
      plan.push({ method: 'PUT', path: `${base}/files/${f.file.name}` })
    }
  }
  plan.push({ method: 'POST', path: `${base}/publish${latest ? '?latest=true' : ''}` })
  return plan
}

export type Progress = { step: number; total: number; percent: number }

/** Plays the plan locally, with timers: nothing leaves the browser. */
export function simulatePublish(plan: PlannedRequest[], onProgress: (p: Progress) => void, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    let step = 0
    let percent = 0
    const timer = setInterval(() => {
      if (signal.aborted) {
        clearInterval(timer)
        reject(new DOMException('aborted', 'AbortError'))
        return
      }
      percent += 25
      if (percent > 100) {
        step++
        percent = 0
      }
      if (step >= plan.length) {
        clearInterval(timer)
        onProgress({ step: plan.length, total: plan.length, percent: 100 })
        resolve()
        return
      }
      onProgress({ step, total: plan.length, percent })
    }, 120)
  })
}
