import { useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react'
import { Icon } from './Icons'
import { useLocale } from '../locale/context'
import { appName } from '../locale/labels'
import { constrain } from './state'
import type { Action, AppWindow, Area, Rect } from './state'

type Gesture = { pointer: number; mode: 'move' | 'resize'; x: number; y: number; start: Rect }

function adjust(origin: Rect, area: Area, id: AppWindow['id'], mode: Gesture['mode'], dx: number, dy: number) {
  const start = constrain(origin, area, id)
  if (mode === 'move') return constrain({ ...start, x: start.x + dx, y: start.y + dy }, area, id)
  const local = constrain(
    { x: 0, y: 0, width: start.width + dx, height: start.height + dy },
    { width: area.width - start.x, height: area.height - start.y },
    id,
  )
  return { ...local, x: start.x, y: start.y }
}

export function WindowFrame({ window, area, compact, active, hidden, order, dispatch, children }: {
  window: AppWindow; area: Area; compact: boolean; active: boolean; hidden?: boolean; order: number
  dispatch: (action: Action) => void; children: ReactNode
}) {
  const { id, maximized } = window
  const { language, t } = useLocale()
  const name = appName(id, language)
  const expanded = compact || maximized
  const fitted = expanded ? { x: 0, y: 0, ...area } : constrain(window.rect, area, id)
  const gesture = useRef<Gesture | null>(null)
  const [draft, setDraft] = useState<Rect | null>(null)
  const rect = !expanded && draft ? constrain(draft, area, id) : fitted

  function begin(event: PointerEvent<HTMLButtonElement>, mode: Gesture['mode']) {
    if (expanded || !event.isPrimary || event.button !== 0 || gesture.current) return
    event.currentTarget.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = { pointer: event.pointerId, mode, x: event.clientX, y: event.clientY, start: fitted }
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const pending = gesture.current
    if (!pending || pending.pointer !== event.pointerId || expanded) return
    setDraft(adjust(pending.start, area, id, pending.mode, event.clientX - pending.x, event.clientY - pending.y))
  }

  function end(event: PointerEvent<HTMLButtonElement>, accept: boolean) {
    const pending = gesture.current
    if (!pending || pending.pointer !== event.pointerId) return
    gesture.current = null
    setDraft(null)
    if (!accept || expanded) return
    const dx = event.clientX - pending.x
    const dy = event.clientY - pending.y
    if (dx || dy) dispatch({ type: 'geometry', id, rect: adjust(pending.start, area, id, pending.mode, dx, dy) })
  }

  function arrows(event: KeyboardEvent<HTMLButtonElement>, resize = false) {
    if (expanded || event.altKey || event.ctrlKey || event.metaKey) return
    const direction = {
      ArrowLeft: [-18, 0], ArrowRight: [18, 0], ArrowUp: [0, -18], ArrowDown: [0, 18],
    }[event.key]
    if (!direction) return
    event.preventDefault()
    const [dx, dy] = direction
    dispatch({ type: 'geometry', id, rect: adjust(fitted, area, id, resize || event.shiftKey ? 'resize' : 'move', dx, dy) })
  }

  const handlers = {
    onPointerMove: move,
    onPointerUp: (event: PointerEvent<HTMLButtonElement>) => end(event, true),
    onPointerCancel: (event: PointerEvent<HTMLButtonElement>) => end(event, false),
    onLostPointerCapture: (event: PointerEvent<HTMLButtonElement>) => end(event, false),
  }

  return (
    <section
      className={'os-window' + (id === 'about' ? ' about-window' : '')}
      data-app={id} data-active={active} data-maximized={expanded} hidden={hidden}
      aria-labelledby={'title-' + id}
      style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height, zIndex: order + 1 }}
      onPointerDownCapture={() => dispatch({ type: 'focus', id })}
      onFocusCapture={() => dispatch({ type: 'focus', id })}
    >
      <header className="window-bar">
        <h2 id={'title-' + id}>
          <button
            className="os-window-title" type="button"
            title={expanded ? name : t("Drag to move. Arrow keys move, Shift + arrows resize.", "拖动标题栏移动，方向键微调位置，Shift + 方向键调整大小。")}
            onPointerDown={event => begin(event, 'move')} onKeyDown={arrows}
            onDoubleClick={() => { if (!compact) dispatch({ type: 'maximize', id }) }}
            {...handlers}
          ><Icon name={id} /> <span>{name}</span></button>
        </h2>
        <div className="os-window-actions">
          <button type="button" aria-label={t('Minimize ' + name, '最小化' + name)} onClick={() => dispatch({ type: 'minimize', id })}><Icon name="minimize" /></button>
          {!compact && <button type="button" aria-label={maximized ? t('Restore ' + name, '还原' + name) : t('Maximize ' + name, '最大化' + name)} onClick={() => dispatch({ type: 'maximize', id })}><Icon name={maximized ? 'restore' : 'maximize'} /></button>}
          <button className="os-close" type="button" aria-label={t('Close ' + name, '关闭' + name)} onClick={() => dispatch({ type: 'close', id })}><Icon name="close" /></button>
        </div>
      </header>
      <div className="os-window-content">{children}</div>
      {!expanded && <button
        className="os-resize" type="button" aria-label={t('Resize ' + name, '调整大小：' + name)}
        title={t("Drag or use arrow keys to resize", "拖动或按方向键调整大小")}
        onPointerDown={event => begin(event, 'resize')} onKeyDown={event => arrows(event, true)}
        {...handlers}
      ><Icon name="resize" /></button>}
    </section>
  )
}
