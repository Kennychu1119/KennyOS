import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Dispatch, KeyboardEvent as ReactKeyboardEvent, PointerEvent } from 'react'
import type { ReportBoot } from '../boot/useBoot'
import { getWallpaperUrl } from '../identity/wallpaper'
import type { ScreenAppearance } from '../identity/wallpaper'
import type { StudioLighting } from '../studio/lighting'
import { ApplicationBody } from './Applications'
import { CommandPalette } from './CommandPalette'
import type { Command } from './CommandPalette'
import { Dock } from './Dock'
import { Icon } from './Icons'
import { PreferencesPanel } from './Preferences'
import { appIds, apps } from './registry'
import { SoundtrackPanel } from '../audio/SoundControls'
import { useLocale } from '../locale/context'
import { LanguageSwitch } from '../locale/LanguageSwitch'
import { appName, appearanceNames } from '../locale/labels'
import type { AppId } from './registry'
import { activeWindow } from './state'
import type { Action, Area, DesktopState, Preferences } from './state'
import type { TerminalEntry } from './Terminal'
import type { usePower, PowerAction } from './power'
import { Workspace } from './Workspace'
import { initialViews } from './views'
import type { AppViews, ChangeView } from './views'
import { WindowFrame } from './WindowFrame'
import './desktop.css'

type DesktopProps = {
  state: DesktopState; dispatch: Dispatch<Action>; appearance: ScreenAppearance
  reduced: boolean; visible: boolean; fallback: boolean
  lighting: StudioLighting; changeLighting: (mode: StudioLighting) => void
  returnToStudio?: () => void
  power: ReturnType<typeof usePower>
  blocked: boolean; replayStartup: () => void; onBoot: ReportBoot
  launchSkyrift: boolean; acknowledgeSkyrift: () => void
}
type SessionProps = Omit<DesktopProps, 'visible'> & {
  views: AppViews; changeView: ChangeView
  terminalEntries: TerminalEntry[]
  setTerminalEntries: (entries: TerminalEntry[]) => void
}
type Overlay = 'system' | 'center' | 'palette' | 'shutdown'


function Clock({ paused }: { paused: boolean }) {
  const { language } = useLocale()
  const timeFormat = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' })
  const dateFormat = new Intl.DateTimeFormat(language, { weekday: 'short', month: 'short', day: 'numeric' })
  const [time, setTime] = useState(() => new Date())
  useEffect(() => {
    if (paused) return
    let timer = 0
    function update() {
      window.clearTimeout(timer)
      setTime(new Date())
      timer = window.setTimeout(update, 60_000 - Date.now() % 60_000 + 50)
    }
    timer = window.setTimeout(update, 60_000 - Date.now() % 60_000 + 50)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [paused])
  return <time className="os-clock" dateTime={time.toISOString()}>
    <span className="os-clock-date">{dateFormat.format(time)}</span>
    <span>{timeFormat.format(time)}</span>
  </time>
}

function Session({ state, dispatch, appearance, reduced, fallback, lighting, changeLighting, returnToStudio, blocked, power, replayStartup, terminalEntries, setTerminalEntries, views, changeView, launchSkyrift, acknowledgeSkyrift }: SessionProps) {
  const { language, setLanguage, t } = useLocale()
  const { windows, preferences } = state
  const [area, setArea] = useState<Area>({ width: 0, height: 0 })
  const [overlay, setOverlay] = useState<Overlay | null>(null)
  const workspace = useRef<HTMLDivElement>(null)
  const connectWorkspace = useCallback((node: HTMLDivElement | null) => {
    workspace.current = node
    if (node) {
      const { width, height } = node.getBoundingClientRect()
      if (width && height) setArea(current => current.width === width && current.height === height ? current : { width, height })
    }
  }, [])
  const shell = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const lastApp = useRef<AppId | undefined>(undefined)
  const active = activeWindow(windows)?.id
  const measurable = area.width > 0 && area.height > 0
  const compact = measurable && area.width < 615

  useLayoutEffect(() => {
    const element = workspace.current
    if (!element) return
    const observer = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect
      if (width && height) setArea(current => current.width === width && current.height === height ? current : { width, height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    if (blocked) return
    function shortcuts(event: KeyboardEvent) {
      if (event.defaultPrevented) return
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        event.stopPropagation()
        if (event.repeat) return
        if (overlay === 'palette') setOverlay(null)
        else {
          if (!overlay) returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
          setOverlay('palette')
        }
      } else if (event.key === 'Escape' && overlay) {
        event.preventDefault()
        event.stopPropagation()
        setOverlay(null)
      } else if (event.key === 'Escape' && active === 'skyrift') {
        event.preventDefault()
        event.stopPropagation()
        dispatch({ type: 'close', id: 'skyrift' })
      }
    }
    window.addEventListener('keydown', shortcuts, true)
    return () => window.removeEventListener('keydown', shortcuts, true)
  }, [blocked, overlay, active, dispatch])

  useLayoutEffect(() => {
    if (blocked) return
    if (overlay) {
      panel.current?.querySelector<HTMLElement>('[data-autofocus], button, input')?.focus({ preventScroll: true })
      return
    }
    const trigger = returnFocus.current
    const closed = lastApp.current
    lastApp.current = active
    returnFocus.current = null
    if (trigger?.isConnected && (!active || active === closed)) {
      trigger.focus({ preventScroll: true })
      return
    }
    const window = active && workspace.current?.querySelector<HTMLElement>('[data-app="' + active + '"]')
    if (window) {
      if (!window.contains(document.activeElement)) window.querySelector<HTMLElement>('.os-window-title')?.focus({ preventScroll: true })
    } else if (closed) {
      shell.current?.querySelector<HTMLElement>('.dock [data-app="' + closed + '"]')?.focus({ preventScroll: true })
    } else if (!shell.current?.contains(document.activeElement)) {
      shell.current?.querySelector<HTMLElement>('.os-system-trigger')?.focus({ preventScroll: true })
    }
  }, [active, overlay, compact, measurable, blocked])

  useLayoutEffect(() => {
    if (!launchSkyrift || !measurable || blocked || !workspace.current) return
    const node = workspace.current
    dispatch({ type: 'open', id: 'skyrift', area: { width: node.clientWidth, height: node.clientHeight } })
    acknowledgeSkyrift()
  }, [launchSkyrift, measurable, blocked, dispatch, acknowledgeSkyrift])

  function open(id: AppId) {
    returnFocus.current = null
    const node = workspace.current
    if (!node) return
    dispatch({ type: 'open', id, area: { width: node.clientWidth, height: node.clientHeight } })
    if (overlay) setOverlay(null)
  }

  function toggle(kind: Overlay) {
    if (overlay === kind) setOverlay(null)
    else {
      if (!overlay) returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      setOverlay(kind)
    }
  }

  function apply(value: Partial<Preferences>) {
    dispatch({ type: 'preferences', value })
  }

  function reset() {
    dispatch({ type: 'reset' })
  }

  function leave() {
    if (returnToStudio) {
      setOverlay(null)
      // The desktop session is unmounted in the studio. Keep the game window minimized rather than auto-starting a new match on return.
      if (windows.some(item => item.id === 'skyrift' && !item.minimized)) dispatch({ type: 'minimize', id: 'skyrift' })
      returnToStudio()
    }
  }

  function systemAction(action: PowerAction) {
    if (action === 'shutdown') setOverlay('shutdown')
    else {
      setOverlay(null)
      power.request(action)
    }
  }

  function trap(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (overlay === 'system' && ['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
      const controls = [...(panel.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])]
      if (!controls.length) return
      const index = controls.indexOf(document.activeElement as HTMLButtonElement)
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? controls.length - 1
        : (Math.max(index, 0) + controls.length + (event.key === 'ArrowUp' ? -1 : 1)) % controls.length
      event.preventDefault()
      controls[next]?.scrollIntoView({ block: 'nearest' })
      controls[next]?.focus({ preventScroll: true })
      return
    }
    if (event.key !== 'Tab') return
    const focusable = panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled):not([tabindex="-1"]), input:not(:disabled), a[href]')
    if (!focusable?.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
      event.preventDefault()
      ;(event.shiftKey ? last : first).focus({ preventScroll: true })
    }
  }

  const controls = { preferences, theme: appearance.theme, lighting, reduced, changePreferences: apply, changeLighting, reset }
  const commands: Command[] = [
    ...appIds.map(id => ({ id, label: t('Open ' + apps[id].name, '打开 ' + appName(id, language)), group: t("Application", "应用"), keywords: id + ' ' + apps[id].name + ' ' + appName(id, 'zh-CN') + (id === 'intelligence' ? ' AI KI OpenAI 人工智能' : ''), run: () => open(id) })),
    ...(['light', 'dark', 'system'] as const).map(theme => ({
      id: 'theme-' + theme, label: t('Use ' + theme + ' appearance', '切换外观：' + appearanceNames[theme]), group: t("Appearance", "外观"), run: () => { apply({ theme }); setOverlay(null) },
    })),
    { id: 'center', label: t("Open Control Center", "打开控制中心"), group: t("System", "系统"), run: () => setOverlay('center') },
    { id: 'language', label: t("Switch to Simplified Chinese", "切换为英文"), group: t("System", "系统"), keywords: 'language 中文 English', run: () => {
      setLanguage(language === 'en' ? 'zh-CN' : 'en')
      setOverlay(null)
    } },
    { id: 'reset', label: t("Reset desktop layout", "重置桌面布局"), group: t("System", "系统"), run: () => { reset(); setOverlay(null) } },
    ...(returnToStudio ? [{ id: 'studio', label: t("Return to Studio", "返回工作室"), group: t("Studio", "工作室"), run: leave }] : []),
  ]

  return (
    <>
      <div className="os-shell" ref={shell} inert={overlay !== null}>
        <header className="os-menu">
          <div className="os-menu-group">
            <button className="os-system-trigger" type="button" aria-label={t('KennyOS menu', 'KennyOS 菜单')} title={t('Open system menu', '打开系统菜单')} aria-haspopup="dialog" aria-expanded={overlay === 'system'} onClick={() => toggle('system')}>
              <Icon name="about" /><span>KennyOS</span><Icon name="chevron" />
            </button>
            <span className="os-active-app">{active ? appName(active, language) : t("Desktop", "桌面")}</span>
          </div>
          <div className="os-menu-group os-menu-right">
            <LanguageSwitch />
            <Clock paused={blocked} />
            <button type="button" aria-label={t("Command Palette", "命令面板")} title={t("Command Palette", "命令面板")} aria-haspopup="dialog" onClick={() => toggle('palette')}><Icon name="search" /></button>
            <button type="button" aria-label={t("Control Center", "控制中心")} title={t("Control Center", "控制中心")} aria-haspopup="dialog" aria-expanded={overlay === 'center'} onClick={() => toggle('center')}><Icon name="settings" /></button>
            {returnToStudio && <button type="button" className="os-return exit" aria-label={t("Return to Studio", "返回工作室")} onClick={leave}><Icon name="back" /><span>{t("Studio", "工作室")}</span></button>}
          </div>
        </header>
        {fallback && <p className="desktop-notice" role="status">{t("Studio unavailable. Desktop is open.", "3D 工作室暂不可用，已切换至直达桌面。")}</p>}
        <div className="os-workspace" ref={connectWorkspace} data-compact={compact}>
          <Workspace open={open} active={active} layout={preferences.shortcuts} />
          {measurable && appIds.map(id => {
            const order = windows.findIndex(item => item.id === id)
            const item = windows[order]
            if (!item) return null
            const hidden = item.minimized || (compact && id !== active)
            if (hidden && id !== 'skyrift') return null
            return (
              <WindowFrame key={id} window={item} order={order} area={area} compact={compact} active={id === active} hidden={hidden} dispatch={dispatch}>
                <ApplicationBody id={id} gameActive={id === active && !hidden && !blocked && !overlay} closeGame={() => dispatch({ type: 'close', id: 'skyrift' })} controls={controls} open={open} terminalEntries={terminalEntries} setTerminalEntries={setTerminalEntries} replayStartup={replayStartup} systemAction={systemAction} leave={returnToStudio ? leave : undefined} views={views} changeView={changeView} />
              </WindowFrame>
            )
          })}
        </div>
        <Dock windows={windows} active={active} reduced={reduced} open={open} />
      </div>
      {overlay && (
        <div className={'os-overlay os-overlay-' + overlay} onPointerDown={event => {
          if (event.target === event.currentTarget) setOverlay(null)
        }}>
          <div className="os-panel" ref={panel} role="dialog" aria-modal="true" aria-label={{ palette: t("Command Palette", "命令面板"), center: t("Control Center", "控制中心"), system: t("KennyOS menu", "KennyOS 菜单"), shutdown: t("Confirm shutdown", "确认关机") }[overlay]} onKeyDown={trap}>
            {overlay === 'palette' && <CommandPalette commands={commands} />}
            {overlay === 'center' && (
              <>
                <header><h2>{t("Control Center", "控制中心")}</h2><button type="button" aria-label={t("Close Control Center", "关闭控制中心")} onClick={() => setOverlay(null)}><Icon name="close" /></button></header>
                <div className="os-preferences os-sound-preferences"><SoundtrackPanel /></div>
                <PreferencesPanel {...controls} />
              </>
            )}
            {overlay === 'shutdown' && <div className="os-power-confirm">
              <h2>{t("Shut down KennyOS?", "确定关闭 KennyOS？")}</h2><p>{t("The virtual display will turn off. Your workspace will be here when you power on.", "虚拟显示器即将关闭，重新开机后仍可继续当前工作区。")}</p>
              <button type="button" className="os-secondary" data-autofocus onClick={() => setOverlay(null)}>{t("Cancel", "取消")}</button>
              <button type="button" className="os-secondary" data-sound="custom" onClick={() => { setOverlay(null); power.request('shutdown') }}>{t("Shut Down", "关机")}</button>
            </div>}
            {overlay === 'system' && (
              <nav className="os-launcher" aria-label={t("System actions", "系统操作")}>
                <p>{t("Applications", "应用")}</p>
                <div className="os-launcher-apps">{appIds.map(id => <button key={id} type="button" onClick={() => open(id)}><Icon name={id} />{appName(id, language)}</button>)}</div>
                {state.recent.length > 0 && <><p>{t("Recent applications", "最近使用")}</p><div className="os-launcher-apps">{state.recent.map(id => <button key={id} type="button" onClick={() => open(id)}>{appName(id, language)}</button>)}</div></>}
                <p>{t("Workspace", "工作区")}</p>
                <button type="button" onClick={() => { apply({ shortcuts: preferences.shortcuts === 'grid' ? 'column' : 'grid' }); setOverlay(null) }}>{preferences.shortcuts === 'grid' ? t("Arrange shortcuts in a column", "快捷方式改为单列") : t("Arrange shortcuts in a grid", "快捷方式改为网格")}</button>
                <p>{t("System", "系统")}</p>
                <button type="button" onClick={() => open('about')}>{t("About KennyOS", "关于 KennyOS")}</button>
                <button type="button" onClick={() => open('settings')}>{t("Settings", "设置")}</button>
                <button type="button" onClick={() => setOverlay('palette')}>{t("Command Palette", "命令面板")} <kbd>Ctrl / ⌘ K</kbd></button>
                {returnToStudio && <button type="button" onClick={leave}>{t("Return to Studio", "返回工作室")}</button>}
                <div className="os-launcher-power">
                  <button type="button" data-sound="custom" onClick={() => systemAction('sleep')}>{t("Sleep", "休眠")}</button>
                  <button type="button" data-sound="custom" onClick={() => systemAction('restart')}>{t("Restart", "重启")}</button>
                  <button type="button" onClick={() => systemAction('shutdown')}>{t("Shut Down", "关机")}</button>
                </div>
              </nav>
            )}
          </div>
        </div>
      )}
    </>
  )
}

export function Desktop(props: DesktopProps) {
  const { t } = useLocale()
  const { appearance, state, visible, reduced, onBoot, power, returnToStudio } = props
  const [terminalEntries, setTerminalEntries] = useState<TerminalEntry[]>([])
  const [views, setViews] = useState<AppViews>(initialViews)
  const changeView: ChangeView = (key, value) => setViews(previous => ({ ...previous, [key]: value }))
  const root = useRef<HTMLElement>(null)
  const powerButton = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (visible && (power.state === 'sleeping' || power.state === 'powered-off')) powerButton.current?.focus()
  }, [visible, power.state])

  useLayoutEffect(() => {
    onBoot('desktop', 'React desktop shell mounted and session state initialized.', 'success')
  }, [onBoot])

  function parallax(event?: PointerEvent<HTMLElement>) {
    const element = root.current
    if (!element) return
    let x = 0
    let y = 0
    if (event && event.pointerType !== 'touch' && (event.target as HTMLElement).classList.contains('os-workspace')) {
      const bounds = element.getBoundingClientRect()
      x = ((event.clientX - bounds.left) / bounds.width - .5) * 10
      y = ((event.clientY - bounds.top) / bounds.height - .5) * 7
    }
    element.style.setProperty('--parallax-x', x + 'px')
    element.style.setProperty('--parallax-y', y + 'px')
    element.dataset.parallax = String(x !== 0 || y !== 0)
  }

  useEffect(() => {
    if (!visible || reduced || !state.preferences.parallax) parallax()
  }, [visible, reduced, state.preferences.parallax])

  return (
    <section className="desktop" ref={root} aria-label={t("KennyOS desktop", "KennyOS 桌面")} data-theme={appearance.theme}
      data-wallpaper={appearance.wallpaper} data-reduced={reduced} data-power={power.state}
      onPointerMove={state.preferences.parallax && !reduced ? parallax : undefined} onPointerLeave={() => parallax()}>
      <img className="wallpaper" src={getWallpaperUrl(appearance)} alt="" draggable={false} />
      {visible && <div inert={!power.lit} className="os-session"><Session {...props} terminalEntries={terminalEntries} setTerminalEntries={setTerminalEntries} views={views} changeView={changeView} /></div>}
      {visible && !power.lit && <div className="os-display-off" role="region" aria-label={t("Virtual display power", "虚拟显示器电源")}>
        {power.state === 'sleeping' || power.state === 'powered-off' ? <>
          <span className="os-power-led" aria-hidden="true" />
          <button type="button" data-sound="custom" ref={powerButton} onClick={power.recover}>{power.state === 'sleeping' ? t("Wake display", "唤醒屏幕") : t("Power On", "开机")}</button>
          {returnToStudio && <button type="button" onClick={returnToStudio}>{t("Return to Studio", "返回工作室")}</button>}
        </> : <span role="status">{power.state === 'restarting' ? t("Restarting KennyOS…", "KennyOS 正在重启…") : t("Shutting down KennyOS…", "KennyOS 正在关机…")}</span>}
      </div>}
    </section>
  )
}
