import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import { useAudio } from './audio/context'
import { SoundToggle } from './audio/SoundControls'
import { usePower } from './desktop/power'
import { Desktop } from './desktop/Desktop'
import { BootConsole } from './boot/BootConsole'
import { useBoot } from './boot/useBoot'
import { activeWindow, desktopReducer, readDesktop, saveDesktop } from './desktop/state'
import type { ScreenAppearance } from './identity/wallpaper'
import { Mark } from './identity/Mark'
import type { CameraState } from './studio/camera'
import { persistGuideDismissed, readGuideDismissed, studioCueIds, studioObjects } from './studio/interactionTypes'
import type { Hover, Inspection, ObjectId } from './studio/interactionTypes'
import type { StudioLighting } from './studio/lighting'
import type { mountStudio } from './studio/runtime'
import { StudioInspection } from './studio/StudioInspection'
import { StudioGuide } from './studio/StudioGuide'
import { useLocale } from './locale/context'
import { LanguageSwitch } from './locale/LanguageSwitch'
import { atlasNode, objectName } from './locale/labels'
import './App.css'

function media(query: string) {
  return {
    read: () => window.matchMedia(query).matches,
    subscribe: (callback: () => void) => {
      const rule = window.matchMedia(query)
      rule.addEventListener('change', callback)
      return () => rule.removeEventListener('change', callback)
    },
  }
}

const mobileLayout = media('(max-width: 700px), (pointer: coarse) and (max-width: 1100px)')
const darkMode = media('(prefers-color-scheme: dark)')
const motionMode = media('(prefers-reduced-motion: reduce)')

export default function App() {
  const { language, t } = useLocale()
  const audio = useAudio()
  const [desktop, desktopDispatch] = useReducer(desktopReducer, undefined, readDesktop)
  const { theme, wallpaper, motion } = desktop.preferences
  const prefersDark = useSyncExternalStore(darkMode.subscribe, darkMode.read)
  const prefersReduced = useSyncExternalStore(motionMode.subscribe, motionMode.read)
  const reduced = prefersReduced || motion === 'reduce'
  const appearance = useMemo<ScreenAppearance>(() => ({
    theme: theme === 'system' ? prefersDark ? 'dark' : 'light' : theme,
    wallpaper,
  }), [theme, prefersDark, wallpaper])
  const screenAppearance = useRef(appearance)
  const mobile = useSyncExternalStore(mobileLayout.subscribe, mobileLayout.read)
  const [failure, setFailure] = useState<string>()
  const { active: bootActive, visit, lines, report, replay, complete } = useBoot()
  const startup = useRef({ blocked: true, reduced })
  const focusAfterBoot = useRef<HTMLElement | null>(null)
  const wasBooting = useRef(true)
  const [manualDesktop, setManualDesktop] = useState(false)
  const [pendingGame, setPendingGame] = useState(false)
  const acknowledgeGame = useCallback(() => setPendingGame(false), [])
  const [state, setState] = useState<CameraState>('arriving')
  const [hover, setHover] = useState<Hover | null>(null)
  const [inspection, setInspection] = useState<Inspection | null>(null)
  const [exploring, setExploring] = useState(false)
  const [lamp, setLamp] = useState(false)
  const [windowOpen, setWindowOpen] = useState(false)
  const [guideDismissed, setGuideDismissed] = useState(readGuideDismissed)
  const [guideFading, setGuideFading] = useState(false)
  const [initialReveal, setInitialReveal] = useState(false)
  const [entryBanner, setEntryBanner] = useState<'hidden' | 'show' | 'fade'>('hidden')
  const guideShown = useRef(false)
  const guideDone = useRef(guideDismissed)
  const revealedOnce = useRef(false)
  const pendingEntryBanner = useRef(true)
  const activityRef = useRef<() => void>(() => {})
  const windowChoice = useRef(windowOpen)
  useLayoutEffect(() => {
    windowChoice.current = windowOpen
    audio.window(windowOpen)
    engine.current?.setWindowOpen(windowOpen)
  }, [audio, windowOpen])
  const lighting = desktop.preferences.lighting
  const lightingChoice = useRef<StudioLighting>(lighting)
  const lampChoice = useRef<boolean | undefined>(undefined)
  const host = useRef<HTMLDivElement>(null)
  const cuesHost = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const entry = useRef<HTMLButtonElement>(null)
  const restoreEntryFocus = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const menu = useRef<HTMLDetailsElement>(null)
  const engine = useRef<ReturnType<typeof mountStudio> | null>(null)
  const direct = !!failure || manualDesktop
  const canReturn = manualDesktop && !failure
  const studioAssetsReady = !!lines.frame
    && !!lines.model && lines.model.level !== 'info'
    && !!lines.materials && lines.materials.level !== 'info'
  const audioReady = !!lines.audio && lines.audio.level !== 'info'
  const bootReady = !!lines.desktop && audioReady && (direct || studioAssetsReady)
  const fallback = failure ? { text: failure, level: 'warning' as const } : undefined
  const inMonitor = state === 'monitor'
  const studioVisible = state === 'arriving' || state === 'studio'
  const guideVisible = !bootActive && !direct && state === 'studio' && !guideDismissed
  const markersActive = !bootActive && !direct && state === 'studio' && (exploring || initialReveal)
  const showBack = state === 'approaching' || state === 'to-inspection' || state === 'inspection'

  useEffect(() => saveDesktop(desktop), [desktop])

  useEffect(() => {
    let cancelled = false
    if (audio.snapshot().status === 'unavailable') {
      report('audio', 'Soundtrack unavailable. Continuing without audio.', 'warning')
      return
    }
    report('audio', 'Preloading studio soundtrack...', 'info')
    void audio.preload().then(() => {
      if (cancelled) return
      const ready = audio.snapshot().status === 'ready'
      report('audio', ready ? 'Studio soundtrack preloaded.' : 'Soundtrack unavailable. Continuing without audio.', ready ? 'success' : 'warning')
    })
    return () => { cancelled = true }
  }, [audio, report])

  useLayoutEffect(() => {
    startup.current = { blocked: bootActive, reduced }
    engine.current?.setExteriorReducedMotion(reduced)
    if (!bootActive && wasBooting.current) {
      audio.arrive()
      audio.cue('startup')
      engine.current?.startArrival(reduced)
      const previous = focusAfterBoot.current
      const target = previous?.isConnected ? previous : direct ? layer.current?.querySelector<HTMLElement>('.dock button') : entry.current
      target?.focus({ preventScroll: true })
      focusAfterBoot.current = null
    }
    wasBooting.current = bootActive
  }, [audio, bootActive, direct, reduced])

  const replayStartup = useCallback(() => {
    pendingEntryBanner.current = true
    focusAfterBoot.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    replay()
  }, [replay])

  const power = usePower(bootActive, reduced, replayStartup)
  const sleeping = power.state === 'sleeping'
  const gameActive = (direct || inMonitor) && !bootActive && power.lit && activeWindow(desktop.windows)?.id === 'skyrift'
  useLayoutEffect(() => {
    audio.game(gameActive)
    engine.current?.setGameActive(gameActive)
    return () => { audio.game(false); engine.current?.setGameActive(false) }
  }, [audio, gameActive])
  const previousPower = useRef(power.state)
  useLayoutEffect(() => {
    audio.scene(direct || inMonitor, !direct && !inMonitor && !bootActive && power.lit)
  }, [audio, direct, inMonitor, bootActive, power.lit])
  useEffect(() => {
    const previous = previousPower.current
    if (previous !== power.state) {
      if (power.state === 'sleeping') audio.cue('sleep')
      if (power.state === 'shutting-down' || power.state === 'restarting') audio.cue('shutdown')
      if (previous === 'sleeping' && power.state === 'running') audio.cue('wake')
    }
    previousPower.current = power.state
  }, [audio, power.state])
  const display = useRef({ lit: power.lit, sleeping })
  useLayoutEffect(() => {
    display.current = { lit: power.lit, sleeping }
    engine.current?.setDisplayPower(power.lit, sleeping)
  }, [power.lit, sleeping])

  useLayoutEffect(() => {
    screenAppearance.current = appearance
    engine.current?.setScreenAppearance(appearance)
  }, [appearance])

  const dismissGuide = useCallback((immediate = false) => {
    if (guideDone.current) return
    guideDone.current = true
    persistGuideDismissed()
    setGuideDismissed(true)
    if (!immediate && !reduced && guideShown.current) setGuideFading(true)
  }, [reduced])

  useLayoutEffect(() => {
    activityRef.current = () => dismissGuide()
  }, [dismissGuide])

  useEffect(() => {
    if (!initialReveal) return
    const timer = window.setTimeout(() => setInitialReveal(false), 4000)
    return () => window.clearTimeout(timer)
  }, [initialReveal])

  useEffect(() => {
    if (!guideFading) return
    const timer = window.setTimeout(() => setGuideFading(false), 380)
    return () => window.clearTimeout(timer)
  }, [guideFading])

  useEffect(() => {
    if (entryBanner === 'hidden') return
    const delay = entryBanner === 'show' ? 2600 : (reduced ? 0 : 650)
    const timer = window.setTimeout(() => {
      setEntryBanner(current => current === 'show' ? 'fade' : 'hidden')
    }, delay)
    return () => window.clearTimeout(timer)
  }, [entryBanner, reduced])

  useEffect(() => {
    const canvasHost = host.current
    const desktopLayer = layer.current
    if (direct || !canvasHost || !desktopLayer) return
    let active = true
    const deadline = window.setTimeout(() => {
      active = false
      setFailure('Studio module did not respond in time. Direct desktop selected.')
    }, 12_000)
    import('./studio/runtime').then(({ mountStudio }) => {
      if (!active) return
      window.clearTimeout(deadline)
      report('module', 'Studio JavaScript module loaded.', 'success')
      engine.current = mountStudio(canvasHost, desktopLayer, {
        onState: next => {
          if (next === 'studio' && !revealedOnce.current) {
            revealedOnce.current = true
            setInitialReveal(true)
          }
          if (next === 'studio' && pendingEntryBanner.current) {
            pendingEntryBanner.current = false
            setEntryBanner('show')
          } else if (next !== 'studio') {
            setEntryBanner('hidden')
          }
          if (guideShown.current && !guideDone.current && next !== 'studio') {
            guideDone.current = true
            persistGuideDismissed()
            setGuideDismissed(true)
            setGuideFading(false)
          }
          setState(next)
        },
        onHover: setHover, onInspection: setInspection, onExplore: setExploring,
        onLamp: on => {
          lampChoice.current = on
          setLamp(on)
        },
        onFailure: () => setFailure('WebGL context lost. Direct desktop selected.'),
        onBoot: report,
        onFlyby: audio.traffic,
        onInteraction: audio.cue,
        onActivity: () => activityRef.current(),
      }, lightingChoice.current, lampChoice.current, screenAppearance.current, mobileLayout.read(), cuesHost.current)
      engine.current.setDisplayPower(display.current.lit, display.current.sleeping)
      engine.current.setExteriorReducedMotion(startup.current.reduced)
      engine.current.setWindowOpen(windowChoice.current)
      if (!startup.current.blocked) engine.current.startArrival(startup.current.reduced)
    }).catch(() => {
      window.clearTimeout(deadline)
      if (active) setFailure('Studio initialization failed. Direct desktop selected.')
    })
    return () => {
      active = false
      window.clearTimeout(deadline)
      engine.current?.dispose()
      engine.current = null
    }
  }, [audio, direct, report])

  const backToStudio = useCallback(() => {
    setPendingGame(false)
    if (canReturn) setManualDesktop(false)
    else engine.current?.back()
  }, [canReturn])

  // Reuse the validated inspection return and monitor approach instead of
  // interpolating through the monitor housing from the high shelf.
  useLayoutEffect(() => {
    if (pendingGame && !direct && !bootActive && state === 'studio') engine.current?.open()
  }, [pendingGame, direct, bootActive, state])

  useEffect(() => {
    if (bootActive || (direct && !canReturn)) return
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (canReturn) backToStudio()
      else if (menu.current?.open) {
        menu.current.open = false
        menu.current.querySelector('summary')?.focus()
      } else backToStudio()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [bootActive, canReturn, direct, backToStudio])

  useEffect(() => {
    if (bootActive || direct) return
    if (state === 'returning' || state === 'monitor') restoreEntryFocus.current = true
    if (state === 'studio' && restoreEntryFocus.current) {
      restoreEntryFocus.current = false
      entry.current?.focus({ preventScroll: true })
    }
    if (state === 'inspection') heading.current?.focus({ preventScroll: true })
  }, [bootActive, direct, state])

  function chooseLighting(choice: StudioLighting) {
    if (lightingChoice.current === choice) return
    dismissGuide()
    lightingChoice.current = choice
    desktopDispatch({ type: 'preferences', value: { lighting: choice } })
    engine.current?.changeLighting(choice)
  }

  function openDirect() {
    setPendingGame(false)
    dismissGuide(true)
    restoreEntryFocus.current = true
    setHover(null)
    setExploring(false)
    setState('arriving')
    setManualDesktop(true)
  }

  function launchGameFromBooth() {
    if (pendingGame || state !== 'inspection' || inspection?.id !== 'skyrift') return
    setPendingGame(true)
    engine.current?.back()
  }

  function activate(id: ObjectId) {
    dismissGuide(true)
    if (menu.current) menu.current.open = false
    engine.current?.activate(id)
  }

  useEffect(() => {
    if (guideVisible) guideShown.current = true
  }, [guideVisible])

  return (
    <>
    <main inert={bootActive} className="app" data-camera={direct ? 'direct' : state} data-mobile={mobile} data-lighting={lighting} data-inspection={inspection?.id} data-exploring={exploring}>
      <div className="scene-host" ref={host} hidden={direct} />
      {!direct && (
        <>
          <header className="studio-header">
            <span className="studio-brand" aria-label="KennyOS"><Mark /> KENNYOS</span>
            <div className="studio-tools" hidden={!studioVisible}>
              <details ref={menu} className="object-menu" onToggle={event => { if (event.currentTarget.open) dismissGuide() }}>
                <summary>{t("Objects", "物件")}</summary>
                <nav aria-label={t("Studio objects", "室内物件")}>
                  {(Object.keys(studioObjects) as ObjectId[]).map(id => (
                    <button key={id} type="button" onClick={() => activate(id)}>{objectName(id, language)}</button>
                  ))}
                  <button type="button" aria-pressed={lamp} data-sound="custom" onClick={() => engine.current?.toggleLamp()}>{t("Toggle desk lamp", "台灯开关")}</button>
                </nav>
              </details>
              <button className="explore-control" type="button" aria-pressed={exploring} onClick={() => engine.current?.toggleExplore()}>{t("Explore", "探索")}</button>
              <div className="lighting-switch" role="group" aria-label={t("Studio lighting", "工作室光影")}>
                <button type="button" aria-pressed={lighting === 'day'} onClick={() => chooseLighting('day')}>{t("Day", "日间")}</button>
                <button type="button" aria-pressed={lighting === 'night'} onClick={() => chooseLighting('night')}>{t("Night", "夜间")}</button>
              </div>
            </div>
            {!inMonitor && <div className="studio-language"><SoundToggle /><LanguageSwitch /></div>}
          </header>
          <div className="studio-bottom-stack">
          <section className="studio-controls" aria-label={t("Workstation access", "工作站入口")} hidden={!studioVisible}>
            <p>{exploring ? t("Drag to look around", "拖动环顾四周") : hover?.object === 'monitor' ? t("Monitor ready", "点击即可进入桌面") : t("Select an object to explore", "选择任意物件开始探索")}</p>
            <div>
              <button ref={entry} className="enter" type="button" onClick={() => activate('monitor')}>{t("Enter workstation", "进入工作站")} <span aria-hidden="true">↗</span></button>
              <button className="direct-button" type="button" onClick={openDirect}>{t("Open desktop directly", "直接进入桌面")}</button>
            </div>
            {exploring && <div className="explore-actions" role="group" aria-label={t("Move studio viewpoint", "调整工作室视角")}>
              <button type="button" aria-label={t("Look left", "向左看")} onClick={() => engine.current?.moveExplore(-.045, 0)}>←</button>
              <button type="button" aria-label={t("Look right", "向右看")} onClick={() => engine.current?.moveExplore(.045, 0)}>→</button>
              <button type="button" aria-label={t("Raise viewpoint", "抬高视角")} onClick={() => engine.current?.moveExplore(0, .13)}>↑</button>
              <button type="button" aria-label={t("Lower viewpoint", "压低视角")} onClick={() => engine.current?.moveExplore(0, -.13)}>↓</button>
            </div>}
          </section>
          <StudioGuide visible={guideVisible} fading={guideFading} mobile={mobile} onDismiss={() => dismissGuide()} />
          </div>
          {hover && <span aria-hidden="true" className="object-hint" style={{ left: Math.min(hover.x + 14, window.innerWidth - 166), top: Math.min(hover.y + 14, window.innerHeight - 45) }}>{hover.node ? atlasNode(hover.node, language).name : hover.object === 'lamp' ? t(hover.label, lamp ? '台灯 · 关闭' : '台灯 · 开启') : hover.object ? objectName(hover.object, language) : hover.label}</span>}
          {(showBack || (pendingGame && state === 'returning')) && <button className="exit" type="button" onClick={backToStudio}>← {t("Back to Studio", "返回工作室")} <kbd>Esc</kbd></button>}
          {state === 'inspection' && inspection && <StudioInspection state={inspection} lamp={lamp} windowOpen={windowOpen} launchSkyrift={launchGameFromBooth} controls={{
            rotate: direction => engine.current?.rotate(direction),
            chooseFinish: finish => engine.current?.chooseFinish(finish),
            toggleExplosion: () => engine.current?.toggleExplosion(),
            selectAtlas: node => engine.current?.selectAtlas(node),
            resetObject: () => engine.current?.resetObject(),
            toggleLamp: () => engine.current?.toggleLamp(),
            toggleWindow: () => {
              audio.cue(windowOpen ? 'window-close' : 'window-open')
              setWindowOpen(!windowOpen)
            },
            keyInput: (code, held) => engine.current?.keyInput(code, held) ?? false,
            releaseKeys: () => engine.current?.releaseKeys(),
          }} heading={heading} />}
          <div className="studio-cues" ref={cuesHost} data-active={markersActive} aria-hidden="true" hidden={!studioVisible || bootActive}>
            {studioCueIds.map(id => (
              <span key={id} className="studio-cue" data-cue={id} data-visible="false" data-hovered={hover?.object === id}>
                <i />
              </span>
            ))}
          </div>
          {entryBanner !== 'hidden' && !bootActive && state === 'studio' && (
            <div className="studio-entry-toast" data-phase={entryBanner} role="status" aria-live="polite">
              <span className="studio-entry-dot" aria-hidden="true" />
              <div>
                <strong>{t('Everything here is interactive.', '这里的一切都可以互动。')}</strong>
                <span>{t('Tap or click objects to interact.', '轻触或点击室内物件，即可直接互动。')}</span>
              </div>
            </div>
          )}
        </>
      )}
      <div className={direct || (mobile && inMonitor) ? 'desktop-layer direct' : 'desktop-layer'} ref={layer} hidden={!direct && !inMonitor} inert={!direct && !inMonitor}>
        <Desktop state={desktop} dispatch={desktopDispatch} appearance={appearance} reduced={reduced}
          visible={direct || inMonitor} fallback={!!failure} lighting={lighting} changeLighting={chooseLighting}
          blocked={bootActive || !power.lit} launchSkyrift={pendingGame} acknowledgeSkyrift={acknowledgeGame} power={power} replayStartup={replayStartup} onBoot={report}
          returnToStudio={canReturn || (inMonitor && !direct) ? backToStudio : undefined}
        />
      </div>
    </main>
    {bootActive && <BootConsole key={visit.id} lines={fallback ? { ...lines, fallback } : lines} ready={bootReady}
      direct={direct} desktopTarget={direct || inMonitor} reduced={reduced} started={visit.started} replay={visit.id > 1}
      complete={complete} openDesktop={openDirect} />}
    </>
  )
}
