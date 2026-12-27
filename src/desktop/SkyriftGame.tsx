import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocale } from '../locale/context'
import { site } from '../site'
import { Icon } from './Icons'
import { gameFrameUrl, initialGameSource, keepGameFrame, readGameMessage, skyriftChannel } from './skyriftBridge'
import type { GameSource } from './skyriftBridge'
import './skyrift.css'

type Status = 'loading' | 'unlinked' | 'ready' | 'error' | 'timeout'

export function SkyriftGame({ active, close }: { active: boolean; close: () => void }) {
  const { t } = useLocale()
  const [source, setSource] = useState<GameSource>(() => initialGameSource(window.location))
  const [visible, setVisible] = useState(!document.hidden)
  const [started, setStarted] = useState(active && visible)
  const [linked, setLinked] = useState(false)
  const foreground = active && visible
  if (foreground && !started) setStarted(true)

  useEffect(() => {
    function visibility() { setVisible(!document.hidden) }
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])

  function switchSource(next: GameSource) {
    setLinked(false)
    setSource(next)
  }

  const mount = keepGameFrame(started, foreground, linked)
  if (!mount) return <section className="skyrift-app" data-active={active} data-status="suspended" data-source={source}>
    <div className="skyrift-viewport">
      <div className="skyrift-notice skyrift-recovery">
        <h3>SKYRIFT</h3>
        <p>{t('Focus this window to start the game.', '回到此窗口即可启动游戏。')}</p>
      </div>
    </div>
  </section>

  return <GameSession key={source} source={source} active={foreground} close={close} switchSource={switchSource} setLinked={setLinked} />
}

function GameSession({ source, active, close, switchSource, setLinked }: {
  source: GameSource; active: boolean; close: () => void; switchSource: (source: GameSource) => void; setLinked: (linked: boolean) => void
}) {
  const { language, setLanguage, t } = useLocale()
  const frame = useRef<HTMLIFrameElement>(null)
  const hasLoaded = useRef(false)
  const [status, setStatus] = useState<Status>('loading')
  const [generation, setGeneration] = useState(0)
  const [fullscreenError, setFullscreenError] = useState(false)
  const url = gameFrameUrl(source === 'online' ? site.skyrift.url : site.skyrift.backupUrl, window.location.href)
  const targetOrigin = url.origin
  const state = useRef({ active, language, targetOrigin })
  const actions = useRef({ close, setLanguage, setLinked })

  function sendState() {
    if (!hasLoaded.current) return
    const current = state.current
    frame.current?.contentWindow?.postMessage({
      channel: skyriftChannel, type: 'state', active: current.active && !document.hidden, language: current.language,
    }, current.targetOrigin)
  }

  useLayoutEffect(() => {
    actions.current = { close, setLanguage, setLinked }
    state.current = { active, language, targetOrigin }
    sendState()
  }, [active, language, targetOrigin, close, setLanguage, setLinked])

  useLayoutEffect(() => {
    function receive(event: MessageEvent) {
      const message = readGameMessage(event, frame.current?.contentWindow ?? null, state.current.targetOrigin)
      if (!message) return
      if (message.type === 'ready') {
        setStatus('ready')
        actions.current.setLinked(true)
      } else if (message.type === 'error') {
        setStatus('error')
        actions.current.setLinked(false)
      } else if (message.type === 'exit') actions.current.close()
      else if (message.type === 'language') actions.current.setLanguage(message.language)
    }
    window.addEventListener('message', receive)
    document.addEventListener('visibilitychange', sendState)
    return () => {
      window.removeEventListener('message', receive)
      document.removeEventListener('visibilitychange', sendState)
    }
  }, [])

  useEffect(() => {
    if (status !== 'loading') return
    const timeout = window.setTimeout(() => setStatus('timeout'), 45_000)
    return () => window.clearTimeout(timeout)
  }, [status, generation])

  function loaded() {
    hasLoaded.current = true
    // Cross-origin onLoad means the navigation ended, NOT that the game is
    // ready. The public game may not yet provide the optional host protocol.
    if (source === 'online') setStatus(previous => previous === 'loading' || previous === 'timeout' ? 'unlinked' : previous)
    sendState()
  }

  function retry() {
    hasLoaded.current = false
    setLinked(false)
    setStatus('loading')
    setGeneration(n => n + 1)
    setFullscreenError(false)
  }

  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (frame.current) await frame.current.requestFullscreen()
    } catch { setFullscreenError(true) }
  }

  return <section className="skyrift-app" data-status={status} data-active={active} data-source={source}>
    <header className="skyrift-toolbar">
      <div className="skyrift-toolbar-brand"><Icon name="skyrift" /><strong>SKYRIFT</strong>
        <span>{source === 'online' ? t('Online edition', '在线版') : t('Offline snapshot', '离线备用版')}</span>
      </div>
      <div className="skyrift-toolbar-actions">
        <button type="button" onClick={() => void fullscreen()} disabled={status !== 'ready' && status !== 'unlinked'}>{t('Fullscreen', '全屏')}</button>
        <a href={site.skyrift.url} target="_blank" rel="noopener noreferrer">{t('Official site ↗', '官方网站 ↗')}</a>
        <button type="button" onClick={() => switchSource(source === 'online' ? 'local' : 'online')}>{source === 'online' ? t('Use backup', '使用备用版') : t('Go online', '切换在线版')}</button>
      </div>
    </header>
    {status === 'unlinked' && <p className="skyrift-inline-notice" role="status">{t('Independent game · Switching windows restarts it. If the game is not visible, open the official site or use the backup.', '独立游戏 · 切换窗口将重启。若游戏未显示，请打开官方网站或使用备用版。')}</p>}
    {fullscreenError && <p className="skyrift-inline-notice" role="status">{t('Fullscreen is unavailable in this browser. You can continue in the window.', '当前浏览器不支持全屏，可以在窗口内继续。')}</p>}
    <div className="skyrift-viewport">
      <iframe key={generation} ref={frame} title="SKYRIFT" src={url.href}
        sandbox="allow-scripts allow-same-origin allow-pointer-lock"
        allow="fullscreen" allowFullScreen onLoad={loaded} tabIndex={active ? 0 : -1} />
      {status === 'loading' && <div className="skyrift-notice skyrift-notice-loading" role="status">
        <span className="skyrift-loading-light" aria-hidden="true" />
        {t('Loading SKYRIFT…', '正在加载 SKYRIFT…')}
      </div>}
      {(status === 'error' || status === 'timeout') && <div className="skyrift-notice skyrift-recovery" role="alert">
        <h3>{status === 'error' ? t('SKYRIFT could not start', 'SKYRIFT 无法启动') : t('SKYRIFT is taking longer than expected', 'SKYRIFT 加载时间较长')}</h3>
        <p>{t('Try again, use the other edition or open the official site. WebGL 2 and hardware acceleration are required.', '请重试、切换游戏版本或打开官方网站。游戏需要 WebGL 2 和硬件加速。')}</p>
        <button type="button" onClick={retry}>{t('Retry', '重试')}</button>
        <button type="button" onClick={close}>{t('Return to desktop', '返回桌面')}</button>
      </div>}
    </div>
  </section>
}
