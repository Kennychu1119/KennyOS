import { useSyncExternalStore } from 'react'
import { useLocale } from '../locale/context'
import { useAudio } from './context'
import { soundtrack } from './soundtrack'
import './audio.css'

export function SoundToggle() {
  const audio = useAudio()
  const { t } = useLocale()
  const consent = useSyncExternalStore(audio.subscribe, () => audio.snapshot().enabled)
  const muted = useSyncExternalStore(audio.subscribe, () => audio.snapshot().musicMuted)
  const label = !consent ? t('Enable sound', '启用声音') : muted ? t('Unmute music', '恢复背景音乐') : t('Mute music', '静音背景音乐')
  return <button type="button" className="sound-toggle" onClick={audio.toggleSound} aria-label={label} title={label}>
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M4 9h3l5-4v14l-5-4H4z" />
      {consent && !muted ? <path d="M15 9c1.6 1.6 1.6 4.4 0 6m3-9c3.3 3.3 3.3 8.7 0 12" /> : <path d="m16 9 5 6m0-6-5 6" />}
    </svg>
    <span>{t('Music', '音乐')}</span>
  </button>
}

function timestamp(seconds: number) {
  const total = Math.floor(seconds)
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0')
}

export function SoundtrackPanel() {
  const audio = useAudio()
  const { t } = useLocale()
  const state = useSyncExternalStore(audio.subscribe, audio.snapshot)
  const paused = !state.requested
  return <fieldset className="soundtrack">
    <legend>{t('Soundtrack', '背景音乐')}</legend>
    <div className="soundtrack-info" lang="en">
      <strong>{soundtrack.title}</strong>
      <span>{soundtrack.artist}</span>
      <span>{soundtrack.album}</span>
    </div>
    <div className="soundtrack-controls">
      <SoundToggle />
      <button className="os-secondary" type="button" onClick={paused ? audio.play : audio.pause}>
        {paused ? t('Play', '播放') : t('Pause', '暂停')}
      </button>
    </div>
    {(state.status === 'unavailable' || state.status === 'loading') && <p role="status">{state.status === 'unavailable'
      ? t('Soundtrack file unavailable.', '背景音乐文件不可用。')
      : t('Loading soundtrack…', '正在加载背景音乐…')}</p>}
    <label className="soundtrack-range">
      <span>{t('Playback progress', '播放进度')}</span>
      <input type="range" min={0} max={state.duration || 1} step={.1} disabled={!state.duration} value={state.position} onChange={event => audio.seek(event.target.valueAsNumber)} />
      <span className="soundtrack-time">{timestamp(state.position)} / {timestamp(state.duration)}</span>
    </label>
    <label className="soundtrack-range">
      <span>{t('Music volume', '音乐音量')}</span>
      <input type="range" min={0} max={1} step={.01} value={state.volume} onChange={event => audio.setVolume(event.target.valueAsNumber)} />
      <span>{Math.round(state.volume * 100)}%</span>
    </label>
  </fieldset>
}
