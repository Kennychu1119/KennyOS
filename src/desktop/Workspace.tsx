import { useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Icon } from './Icons'
import { useLocale } from '../locale/context'
import { appName } from '../locale/labels'
import type { AppId } from './registry'

const desktopShortcuts = ['showcase', 'intelligence', 'pitwall', 'atlas', 'skyrift', 'files', 'terminal', 'lab'] as const

export function Workspace({ open, active, layout }: { open: (id: AppId) => void; active?: AppId; layout: 'grid' | 'column' }) {
  const { language, t } = useLocale()
  const [tabStop, setTabStop] = useState(0)
  const buttons = useRef<Array<HTMLButtonElement | null>>([])

  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const key = event.key
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return
    event.preventDefault()
    const count = desktopShortcuts.length
    const next = key === 'Home' ? 0 : key === 'End' ? count - 1
      : (index + count + (key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1)) % count
    buttons.current[next]?.focus()
  }

  return <div className="workspace-shortcuts" data-layout={layout} role="group" aria-label={t("Desktop shortcuts", "桌面快捷方式")}>
    <span className="workspace-label" aria-hidden="true">{t("Open an app", "快捷启动")}</span>
    {desktopShortcuts.map((id, index) => <button key={id} type="button" ref={node => { buttons.current[index] = node }}
      aria-label={t('Open ' + appName(id, language), '打开 ' + appName(id, language))}
      data-active={active === id} data-shortcut={id} tabIndex={tabStop === index ? 0 : -1}
      onFocus={() => setTabStop(index)} onKeyDown={event => move(event, index)}
      onClick={event => { if (event.detail <= 1) open(id) }}>
      <span className="workspace-shortcut-icon app-glyph" data-icon={id}><Icon name={id} /></span>
      <span className="workspace-shortcut-label">{appName(id, language)}</span>
      <span className="workspace-shortcut-launch" aria-hidden="true"><Icon name="launch" /></span>
    </button>)}
  </div>
}
