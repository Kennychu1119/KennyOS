import { useEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { useLocale } from '../locale/context'
import { site } from '../site'
import { runCommand } from './terminalCommands'
import type { TerminalControls } from './terminalCommands'

export type TerminalEntry = { command: string; result: string; links?: ReadonlyArray<readonly [string, string]> }

export function Terminal({ entries, setEntries, controls }: {
  entries: TerminalEntry[]
  setEntries: (entries: TerminalEntry[]) => void
  controls: TerminalControls
}) {
  const { language, t } = useLocale()
  const [input, setInput] = useState('')
  const [history, setHistory] = useState<number | null>(null)
  const transcript = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = transcript.current
    if (element) element.scrollTop = element.scrollHeight
  }, [entries])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const command = input.trim()
    if (!command) return
    setInput('')
    setHistory(null)
    const reply = runCommand(command, controls, language)
    if (reply.clear) setEntries([])
    else setEntries([...entries.slice(-39), { command, result: reply.text, links: reply.links }])
    reply.act?.()
  }

  function recall(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    if (!entries.length) return
    event.preventDefault()
    const next = Math.max(0, Math.min(entries.length, (history ?? entries.length) + (event.key === 'ArrowUp' ? -1 : 1)))
    setHistory(next === entries.length ? null : next)
    setInput(entries[next]?.command ?? '')
  }

  return (
    <section className="workbench workbench-terminal" aria-label={t("Workspace terminal", "工作区终端")}>
      <p className="terminal-banner">{site.name} Console Host [Version {site.version}]</p>
      <p>{language === 'en' ? <>Workspace commands. Type <code>help</code> to get started.</> : <>工作区命令行，输入 <code>help</code> 查看可用命令。</>}</p>
      <div className="terminal-transcript" ref={transcript} role="log" aria-label={t("Command output", "命令输出")}>
        {entries.map(({ command, result, links }, index) => (
          <div key={index} className="terminal-entry"><div><span aria-hidden="true">› </span>{command}</div><p>{result}</p>{links?.map(([label, url]) => <p key={url}><a href={url} target={url.startsWith('https:') ? '_blank' : undefined} rel="noopener noreferrer">{label}</a></p>)}</div>
        ))}
      </div>
      <form onSubmit={submit}>
        <label htmlFor="workspace-command">PS KennyOS:&gt;</label>
        <input id="workspace-command" autoComplete="off" spellCheck={false} maxLength={120} placeholder="open files"
          value={input} onChange={event => { setInput(event.target.value); setHistory(null) }} onKeyDown={recall} />
        <button type="submit" className="os-secondary">{t("Run", "运行")}</button>
      </form>
    </section>
  )
}
