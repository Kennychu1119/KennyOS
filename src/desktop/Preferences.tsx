import { useLocale } from '../locale/context'
import { LanguageSwitch } from '../locale/LanguageSwitch'
import { appearanceNames, lightingNames } from '../locale/labels'
import { getWallpaperUrl, wallpapers } from '../identity/wallpaper'
import type { ResolvedTheme, Wallpaper } from '../identity/wallpaper'
import type { StudioLighting } from '../studio/lighting'
import type { Preferences as DesktopPreferences } from './state'

export type PreferenceProps = {
  preferences: DesktopPreferences; theme: ResolvedTheme; lighting: StudioLighting; reduced: boolean
  changePreferences: (value: Partial<DesktopPreferences>) => void
  changeLighting: (mode: StudioLighting) => void
  reset: () => void
}

const wallpaperNames = { fusion: '融合', field: '光域', grid: '网格' } as const

export function PreferencesPanel({ preferences, theme, lighting, reduced, changePreferences, changeLighting, reset }: PreferenceProps) {
  const { t } = useLocale()
  return (
    <div className="os-preferences">
      <fieldset>
        <legend>{t("Language", "语言")}</legend>
        <LanguageSwitch />
      </fieldset>
      <fieldset>
        <legend>{t("Appearance", "外观")}</legend>
        <div className="os-switch">{(['system', 'light', 'dark'] as const).map(mode => (
          <button key={mode} type="button" aria-pressed={preferences.theme === mode} onClick={() => changePreferences({ theme: mode })}>{t(mode, appearanceNames[mode])}</button>
        ))}</div>
      </fieldset>
      <fieldset>
        <legend>{t("Wallpaper", "壁纸")}</legend>
        <div className="os-wallpaper-options">{(Object.keys(wallpapers) as Wallpaper[]).map(wallpaper => (
          <button key={wallpaper} type="button" aria-pressed={preferences.wallpaper === wallpaper} onClick={() => changePreferences({ wallpaper })}>
            <img src={getWallpaperUrl({ theme, wallpaper })} alt="" draggable={false} />{t(wallpapers[wallpaper], wallpaperNames[wallpaper])}
          </button>
        ))}</div>
      </fieldset>
      <fieldset>
        <legend>{t("Motion", "动态效果")}</legend>
        <div className="os-switch">
          <button type="button" aria-pressed={preferences.motion === 'system'} onClick={() => changePreferences({ motion: 'system' })}>{t("Follow system", "跟随系统")}</button>
          <button type="button" aria-pressed={preferences.motion === 'reduce'} onClick={() => changePreferences({ motion: 'reduce' })}>{t("Reduce", "减弱效果")}</button>
        </div>
        <label className="os-check"><input type="checkbox" checked={preferences.parallax} disabled={reduced} onChange={event => changePreferences({ parallax: event.target.checked })} /> {t("Wallpaper parallax", "壁纸视差跟随")}</label>
      </fieldset>
      <fieldset>
        <legend>{t("Studio lighting", "工作室光影")}</legend>
        <div className="os-switch">{(['day', 'night'] as const).map(mode => (
          <button key={mode} type="button" aria-pressed={lighting === mode} onClick={() => changeLighting(mode)}>{t(mode, lightingNames[mode])}</button>
        ))}</div>
      </fieldset>
      <button className="os-secondary" type="button" onClick={reset}>{t("Reset desktop layout", "重置桌面布局")}</button>
    </div>
  )
}
