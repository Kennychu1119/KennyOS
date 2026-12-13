import { useCallback, useState } from 'react'

type Level = 'info' | 'success' | 'warning' | 'error'
export type BootLine = { text: string; level: Level }
export type ReportBoot = (id: string, text: string, level?: Level) => void

export function useBoot() {
  const [visit, setVisit] = useState(() => ({ id: 1, started: performance.now() }))
  const [active, setActive] = useState(true)
  const [lines, setLines] = useState<Record<string, BootLine>>({})
  const report = useCallback<ReportBoot>((id, text, level = 'info') => {
    setLines(current => current[id]?.text === text && current[id]?.level === level
      ? current : { ...current, [id]: { text, level } })
  }, [])

  const replay = useCallback(() => {
    setVisit(current => ({ id: current.id + 1, started: performance.now() }))
    setActive(true)
  }, [])

  function complete() {
    setActive(false)
  }

  return { visit, active, lines, report, replay, complete }
}
