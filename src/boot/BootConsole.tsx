import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent } from 'react'
import type { BootLine } from './useBoot'
import { useAudio } from '../audio/context'
import { SoundToggle } from '../audio/SoundControls'
import { useLocale } from '../locale/context'
import { LanguageSwitch } from '../locale/LanguageSwitch'
import { localizeOutput } from './outputLanguage'
import { site } from '../site'
import './boot.css'

const prompt = 'PS KennyOS:>'
const commands = [
  'Get-Date', 'Initialize-StudioRuntime', 'Test-Renderer', 'Import-StudioAssets',
  'Register-InteractionModules', 'Mount-DesktopShell', 'Sync-MonitorSurface', 'Start-KennyStudio',
]
const intervals = [13, 9, 17, 11, 8, 14, 10]
const typing = commands.flatMap((command, group) => [
  ...Array.from({ length: command.length }, (_, index) => ({ group, chars: index + 1, wait: intervals[(index + group * 3) % intervals.length] })),
  { group: group + 1, chars: 0, wait: 115 },
])
let scheduled = 160
const timeline = typing.map(step => ({ ...step, at: scheduled += step.wait }))
const info = (text: string): BootLine => ({ text, level: 'info' })

type Props = {
  lines: Record<string, BootLine>; ready: boolean; direct: boolean; desktopTarget: boolean; reduced: boolean
  started: number; replay: boolean; complete: () => void; openDesktop: () => void
}

export function BootConsole({ lines, ready, direct, desktopTarget, reduced, started, replay, complete, openDesktop }: Props) {
  const { language, t } = useLocale()
  const audio = useAudio()
  const alreadyEnabled = useSyncExternalStore(audio.subscribe, () => audio.snapshot().enabled)
  const [date] = useState(() => new Date())
  const [step, setStep] = useState({ group: 0, chars: 0 })
  const [skip, setSkip] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [fade, setFade] = useState(false)
  const [slow, setSlow] = useState(false)
  const fast = skip || reduced
  const [elapsedReady, setElapsedReady] = useState<number | null>(null)
  const typedAll = step.group >= commands.length
  const confirmed = ready && (fast || typedAll) && !leaving && !skip
  const finalCommand = desktopTarget ? 'Enter-Desktop' : 'Enter-Studio'
  const box = useRef<HTMLDivElement>(null)
  const output = useRef<HTMLDivElement>(null)
  const start = useRef<HTMLButtonElement>(null)
  const finish = useRef(complete)

  useLayoutEffect(() => { finish.current = complete }, [complete])
  useLayoutEffect(() => { box.current?.focus() }, [])
  useLayoutEffect(() => {
    if (confirmed) start.current?.focus({ preventScroll: true })
  }, [confirmed])
  useLayoutEffect(() => {
    const log = output.current
    if (log) log.scrollTop = log.scrollHeight
  }, [step, lines, fast, ready, leaving, elapsedReady, language])

  useEffect(() => {
    if (fast || typedAll || leaving) return
    let next = 0
    let timer = 0
    function advance() {
      const elapsed = performance.now() - started
      const previous = next
      while (next < timeline.length && timeline[next].at <= elapsed) next += 1
      if (next > previous) setStep(timeline[next - 1])
      if (next < timeline.length) timer = window.setTimeout(advance, Math.max(1, timeline[next].at - elapsed))
    }
    advance()
    return () => window.clearTimeout(timer)
  }, [started, fast, typedAll, leaving])

  useEffect(() => {
    if (!ready) {
      const timer = window.setTimeout(() => setSlow(true), 3500)
      return () => window.clearTimeout(timer)
    }
    const timer = window.setTimeout(() => setElapsedReady(previous => previous ?? Math.round(performance.now() - started)), 0)
    return () => window.clearTimeout(timer)
  }, [ready, started])

  useEffect(() => {
    if (skip && ready && !leaving) {
      const timer = window.setTimeout(() => setLeaving(true), 0)
      return () => window.clearTimeout(timer)
    }
    if (!leaving) return
    const fadeTimer = window.setTimeout(() => setFade(true), fast ? 0 : 240)
    const endTimer = window.setTimeout(() => finish.current(), fast ? 0 : 520)
    return () => {
      window.clearTimeout(fadeTimer)
      window.clearTimeout(endTimer)
    }
  }, [skip, ready, leaving, fast])

  function begin() {
    if (!audio.snapshot().enabled) audio.play()
    setLeaving(true)
  }

  function keys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setSkip(true)
    } else if (event.key === 'Enter' && confirmed && (event.target === box.current || event.target === start.current)) {
      event.preventDefault()
      begin()
    } else if (event.key === 'Tab') {
      const buttons = box.current?.querySelectorAll<HTMLElement>('[tabindex="0"], button:not(:disabled)')
      if (!buttons?.length) return
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === box.current)
        || !event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
      }
    }
  }

  const waiting = (id: string, pending: string) => lines[id] ?? info(lines.fallback ? t("Stopped before this step. Direct desktop selected.", "此步骤未运行，已切换至直达桌面。") : pending)
  const studioActive = !direct || !!lines.fallback
  const skipped = info(t("Skipped for direct desktop.", "直达桌面模式，已跳过。"))
  const groups: BootLine[][] = [
    [info(date.toISOString())],
    [studioActive ? waiting('module', t("Waiting for the studio runtime module...", "等待工作室模块加载…")) : skipped],
    [studioActive ? waiting('renderer', t("Waiting for WebGL initialization...", "等待 WebGL 初始化…")) : skipped, ...(lines.fallback ? [lines.fallback] : [])],
    direct
      ? [info(t("External studio resources are not required for direct desktop.", "直达桌面模式无需加载 3D 工作室资源。")), ...(lines.audio ? [lines.audio] : [])]
      : [waiting('scene', t("Waiting for the base scene...", "等待基础场景构建…")),
        ...(['model', 'materials', 'environment', 'audio'] as const).flatMap(id => lines[id] ? [lines[id]] : [])],
    [studioActive ? waiting('interactions', t("Waiting for the studio interaction registry...", "等待交互模块注册…")) : skipped],
    [waiting('desktop', t("Waiting for the React desktop shell...", "等待桌面环境挂载…"))],
    [direct ? skipped : waiting('projection', t("Waiting for monitor projection setup...", "等待显示器投影对齐…"))],
    [
      !direct ? waiting('frame', t("Waiting for the first studio frame...", "等待首帧画面渲染…")) : info(t("Direct desktop selected.", "已选择直达桌面。")),
      ...(ready && elapsedReady !== null
        ? [info(replay ? t("Current KennyOS session is ready.", "当前 KennyOS 会话已就绪。") : t(`Required startup checks completed in ${elapsedReady} ms.`, `启动自检已完成，耗时 ${elapsedReady} ms。`))]
        : []),
    ],
  ]

  return (
    <div className="boot-console" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("KennyOS startup", "KennyOS 启动")}
      data-mode={replay ? 'replay' : 'full'} data-ready={ready} data-reduced={reduced}
      data-fade={fade} onKeyDown={keys}>
      <header className="boot-title"><span className="boot-icon" aria-hidden="true">&gt;_</span><span>{t("KennyOS Console", "KennyOS 控制台")}</span><span className="boot-title-note">{t("Simulated session", "本地模拟会话")}</span>{!leaving && <LanguageSwitch />}</header>
      <div className="boot-log" ref={output} tabIndex={0} aria-label={t("Startup output", "启动日志")}>
        <div className="boot-banner">{site.name} Console Host [Version {site.version}]<br />Copyright (c) 2026 KennyOS Studio.</div>
        {commands.map((command, index) => {
          const complete = fast || index < step.group
          if (!complete && index > step.group) return null
          return <div className="boot-command-group" key={command}>
            <div className="boot-prompt">{prompt} <span>{complete ? command : command.slice(0, step.chars)}</span>
              {!complete && <b className="boot-cursor" aria-hidden="true" />}
            </div>
            {complete && groups[index].map((line, i) => <div key={i} className="boot-line" data-level={line.level}>{localizeOutput(line.text, language)}</div>)}
          </div>
        })}
        {(fast || typedAll) && <div className="boot-prompt boot-final">{prompt} {leaving
          ? <span>{finalCommand}</span> : <b className="boot-cursor" aria-hidden="true" />}</div>}
      </div>
      <div className="boot-actions">
        {!leaving && <SoundToggle />}
        {!leaving && <button className="boot-skip" type="button" onClick={() => setSkip(true)} disabled={skip}>{t("Skip Boot", "跳过启动")} <span aria-hidden="true">Esc</span></button>}
        {!ready && slow && !direct && <button type="button" onClick={openDesktop}>{t("Open desktop directly", "直接进入桌面")}</button>}
        <span className="boot-status" role="status">{leaving ? t("Opening KennyOS", "正在进入 KennyOS") : ready ? t("Runtime ready", "已就绪") : slow ? t("Still initializing", "仍在初始化") : t("Initializing", "正在初始化")}</span>
      </div>
      {confirmed && <section className="boot-confirm" aria-label={t("Runtime initialization complete", "初始化完成")}>
        <h1>{site.name} {t(site.tagline, '交互式数字工作室')}</h1>
        <p>{t("Runtime initialization complete.", "初始化完成。")}<br />{alreadyEnabled ? t("Press ENTER to begin.", "按 Enter 键进入。") : t("START or ENTER begins with sound.", "点击开始或按 Enter 键，开启声音并进入。")}</p>
        <button className="boot-start" ref={start} type="button" onClick={begin}>{t("[ START ]", "[ 开始 ]")}</button>
      </section>}
    </div>
  )
}
