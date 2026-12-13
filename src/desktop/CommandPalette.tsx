import { useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { useLocale } from '../locale/context'
import { Icon } from './Icons'

export type Command = { id: string; label: string; group: string; keywords?: string; run: () => void }

export function CommandPalette({ commands }: { commands: Command[] }) {
  const { t } = useLocale()
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  const terms = query.trim().toLowerCase().split(/\s+/)
  const matching = commands.filter(command => terms.every(term => (command.label + ' ' + command.group + ' ' + (command.keywords ?? '')).toLowerCase().includes(term)))
  const index = Math.min(cursor, Math.max(0, matching.length - 1))

  function navigate(event: KeyboardEvent<HTMLInputElement>) {
    if (!matching.length) return
    if (event.key === 'Enter') {
      event.preventDefault()
      matching[index].run()
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = (index + (event.key === 'ArrowDown' ? 1 : matching.length - 1)) % matching.length
      setCursor(next)
      list.current?.children[next]?.scrollIntoView({ block: 'nearest' })
    }
  }

  return (
    <>
      <div className="os-command-input">
        <Icon name="search" />
        <input data-autofocus type="text" role="combobox" aria-autocomplete="list" aria-expanded="true"
          aria-controls="os-command-results" aria-activedescendant={matching[index] && 'command-' + matching[index].id}
          aria-label={t("Search commands", "搜索命令")} placeholder={t("Search commands", "搜索命令")} autoComplete="off" spellCheck="false"
          value={query} onKeyDown={navigate} onChange={event => { setQuery(event.target.value); setCursor(0) }}
        />
        <kbd>Esc</kbd>
      </div>
      <div className="os-command-results" id="os-command-results" role="listbox" aria-label={t("Commands", "命令")} ref={list}>
        {matching.map((command, i) => (
          <button key={command.id} type="button" role="option" id={'command-' + command.id} aria-selected={i === index}
            tabIndex={-1} onPointerMove={event => { if (event.movementX || event.movementY) setCursor(i) }} onClick={command.run}>
            <span>{command.label}</span> <small>{command.group}</small>
          </button>
        ))}
        {!matching.length && <p role="status">{t("No matching commands.", "未找到匹配的命令。")}</p>}
      </div>
      <footer className="os-command-footer"><span>{t("↑ ↓ Navigate", "↑ ↓ 选择")}</span><span>{t("↵ Run", "↵ 执行")}</span></footer>
    </>
  )
}
