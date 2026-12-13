import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { Icon } from './Icons'
import { useLocale } from '../locale/context'
import { appName } from '../locale/labels'
import { appIds } from './registry'
import type { AppId } from './registry'
import type { AppWindow } from './state'

export function Dock({ windows, active, reduced, open }: {
  windows: AppWindow[]; active?: AppId; reduced: boolean; open: (id: AppId) => void
}) {
  const { language, t } = useLocale()
  const dock = useRef<HTMLElement>(null)
  const [launch, setLaunch] = useState<{ id: AppId; count: number } | null>(null)

  function proximity(event?: PointerEvent<HTMLElement>) {
    const buttons = dock.current?.querySelectorAll<HTMLButtonElement>('button')
    buttons?.forEach(button => {
      const bounds = button.getBoundingClientRect()
      const distance = event && !reduced && event.pointerType !== 'touch'
        ? Math.abs(event.clientX - bounds.left - bounds.width / 2) : Infinity
      const power = Math.max(0, 1 - distance / 94) ** 2
      button.style.setProperty('--dock-scale', String(1 + .19 * power))
      button.style.setProperty('--dock-lift', (power * -8) + 'px')
    })
  }

  return (
    <nav className="dock" ref={dock} aria-label={t("Applications", "应用程序")} onPointerMove={proximity} onPointerLeave={() => proximity()}>
      {appIds.filter(id => id !== 'showcase' || windows.some(item => item.id === id)).map(id => {
        const item = windows.find(window => window.id === id)
        const name = appName(id, language)
        return (
          <button
            key={id} type="button" data-app={id} data-running={!!item} data-minimized={!!item?.minimized}
            aria-description={item?.minimized ? t("Minimized window", "窗口已最小化") : item ? t("Running application", "应用正在运行") : undefined}
            aria-pressed={active === id} aria-label={item?.minimized ? t('Restore ' + name, '恢复' + name) : t('Open ' + name, '打开' + name)}
            onClick={() => {
              if (!item || item.minimized) setLaunch(previous => ({ id, count: (previous?.count ?? 0) + 1 }))
              open(id)
            }}
          >
            <span className="os-dock-glyph app-glyph" data-icon={id}>
              <span className={launch?.id === id ? 'os-dock-launch' : undefined} key={launch?.id === id ? launch.count : 0}><Icon name={id} /></span>
            </span>
            <span className="os-dock-tip" aria-hidden="true">{name}</span>
            <i className="os-dock-indicator" aria-hidden="true" />
          </button>
        )
      })}
    </nav>
  )
}
