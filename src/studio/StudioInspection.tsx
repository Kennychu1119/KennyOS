import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Ref } from 'react'
import { site } from '../site'
import { useLocale } from '../locale/context'
import { atlasNode, objectName } from '../locale/labels'
import { developmentCaptions } from './interactionTypes'
import type { AtlasNode, Finish, Inspection } from './interactionTypes'
import { productUrls } from './products'

type Controls = {
  rotate: (direction: number) => void
  chooseFinish: (finish: Finish) => void
  toggleExplosion: () => void
  selectAtlas: (node: AtlasNode) => void
  resetObject: () => void
  toggleLamp: () => void
  toggleWindow: () => void
  keyInput: (code: string, held: boolean) => boolean
  releaseKeys: () => void
}

const finishes = ['hybrid', 'titanium', 'glass'] as const
const finishNames = { hybrid: '混合材质', titanium: '钛金属', glass: '光学玻璃' } as const

function ProductEntry({ product }: { product: 'pitwall' | 'atlas' }) {
  const { language, t } = useLocale()
  const url = productUrls[product]
  const label = objectName(product, language)
  return <a className="studio-action" href={url} target="_blank" rel="noopener noreferrer">{t('Open ' + label, '访问 ' + label)} <span aria-hidden="true">↗</span></a>

}

export function StudioInspection({ state, lamp, windowOpen, controls, heading, launchSkyrift }: {
  state: Inspection; lamp: boolean; windowOpen: boolean; controls: Controls | null; heading: Ref<HTMLHeadingElement>; launchSkyrift: () => void
}) {
  const { language, t } = useLocale()
  const { id, node, branches } = state
  const controlsRef = useRef(controls)
  useLayoutEffect(() => {
    controlsRef.current = controls
  })
  const hasControls = !!controls

  useEffect(() => {
    if (id !== 'keyboard' || !hasControls) return
    function interactiveTarget(code: string) {
      const active = document.activeElement
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement || active instanceof HTMLSelectElement) return true
      if (active instanceof HTMLElement && active.isContentEditable) return true
      if ((code === 'Space' || code === 'Enter' || code === 'NumpadEnter')
        && (active instanceof HTMLButtonElement || active instanceof HTMLAnchorElement)) return true
      return false
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || interactiveTarget(event.code)) return
      if (controlsRef.current?.keyInput(event.code, true)) event.preventDefault()
    }
    function onKeyUp(event: KeyboardEvent) {
      if (interactiveTarget(event.code)) return
      if (controlsRef.current?.keyInput(event.code, false)) event.preventDefault()
    }
    function onBlur() {
      controlsRef.current?.releaseKeys()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      controlsRef.current?.releaseKeys()
    }
  }, [hasControls, id])
  const visibleNodes: AtlasNode[] = [
    'question', 'evidence', ...(branches.evidence ? ['notes'] as const : []),
    'connections', ...(branches.connections ? ['synthesis'] as const : []),
  ]

  if (id === 'gallery') return <section className="artwork-caption gallery-caption" aria-labelledby="inspection-title">
    <h1 ref={heading} id="inspection-title" tabIndex={-1} aria-describedby="gallery-notes">{objectName(id, language)}</h1>
    <span id="gallery-notes" lang="en" hidden>{developmentCaptions.join('. ')}</span>
  </section>

  if (id === 'artwork') return <section className="artwork-caption" aria-labelledby="inspection-title">
    <h1 ref={heading} id="inspection-title" tabIndex={-1} lang="en">That's Me</h1>
  </section>

  return (
    <section className="inspection-dock" aria-labelledby="inspection-title">
      <h1 ref={heading} id="inspection-title" tabIndex={-1}>{objectName(id, language)}</h1>
      {id === 'github' && (
        <>
          <p><strong>Kennychu1119</strong></p>
          <p>{t('Open-source work, experiments and repositories.', '开源作品、技术实验与代码仓库。')}</p>
          <div className="inspection-row">
            <a className="studio-action" href={site.links.github} target="_blank" rel="noopener noreferrer">{t('Open GitHub Profile', '访问 GitHub 主页')}</a>
            <a className="studio-action" href={site.links.github + '?tab=repositories'} target="_blank" rel="noopener noreferrer">{t('Browse repositories', '浏览代码仓库')}</a>
          </div>
        </>
      )}
      {id === 'skyrift' && <>
        <p>{t(site.skyrift.en, site.skyrift.zh)}</p>
        <p>{t('Drag to turn the drone. In the game, aim for its red core.', '拖动旋转无人机。进游戏后，试试瞄准它的红色核心。')}</p>
      </>}
      {(id === 'prism' || id === 'pitwall' || id === 'skyrift') && (
        <>
          {id !== 'skyrift' && <p>{id === 'prism'
            ? t("A faceted study in titanium and optical glass. Drag to rotate.", "钛金属与光学玻璃的几何切面研究，拖动即可旋转查看。")
            : t("A Formula racing strategy simulator. Make tire, pace and pit-stop decisions. Drag the model to inspect it.", "F1 赛事策略模拟器，围绕轮胎选择、配速控制与进站时机推演。拖动即可旋转模型。")}</p>}
          <div className="inspection-row" role="group" aria-label={t("Model rotation", "模型旋转")}>
            <button type="button" aria-label={t("Rotate left", "向左旋转")} onClick={() => controls?.rotate(-1)}>↶</button>
            <button type="button" aria-label={t("Rotate right", "向右旋转")} onClick={() => controls?.rotate(1)}>↷</button>
            <button type="button" onClick={() => controls?.resetObject()}>{t("Reset", "重置")}</button>
            {id === 'prism' && <button type="button" data-sound="custom" onClick={() => controls?.toggleExplosion()}>{state.exploded ? t("Reassemble", "合拢") : t("Deconstruct", "拆解")}</button>}
          </div>
          {id === 'prism'
            ? <div className="inspection-row materials-row" role="group" aria-label={t("C-PRISM material", "C-PRISM 材质")}>
                {finishes.map(finish => <button type="button" key={finish} aria-pressed={state.finish === finish} onClick={() => controls?.chooseFinish(finish)}>{t(finish, finishNames[finish])}</button>)}
              </div>
            : id === 'pitwall' ? <ProductEntry product="pitwall" />
            : <div className="skyrift-launch">
                <button type="button" className="studio-action" onClick={launchSkyrift}>{t('Play SKYRIFT', '开始游戏')} ↗</button>
                <a className="skyrift-standalone" href={site.skyrift.url} target="_blank" rel="noopener noreferrer">{t('Standalone', '独立版')}</a>
                <small>{t('Mouse + keyboard', '需使用键盘和鼠标')}</small>
              </div>}
        </>
      )}
      {id === 'atlas' && (
        <>
          <p>{t("Explore how Atlas Research connects questions, evidence and ideas. This constellation is a local demo.", "看看 Atlas Research 如何将问题、依据与线索串联成图，此处为本地交互示例。")}</p>
          <div className="inspection-row atlas-nodes" role="group" aria-label={t("Constellation nodes", "星图节点")}>
            {visibleNodes.map(item => (
              <button
                key={item}
                type="button"
                aria-expanded={item === 'evidence' || item === 'connections' ? branches[item] : undefined}
                aria-pressed={item === node}
                onClick={() => controls?.selectAtlas(item)}
              >{atlasNode(item, language).name}</button>
            ))}
          </div>
          <p className="atlas-summary" aria-live="polite">{atlasNode(node, language).text}</p>
          <ProductEntry product="atlas" />
        </>
      )}
      {id === 'lamp' && (
        <>
          <p>{t("The task light follows the lighting preset. Your override lasts until you switch presets.", "台灯默认随日夜模式切换；手动开关后将保持当前状态，直到下次切换预设。")}</p>
          <button type="button" aria-pressed={lamp} data-sound="custom" onClick={() => controls?.toggleLamp()}>{lamp ? t("Lamp on", "台灯：开") : t("Lamp off", "台灯：关")}</button>
        </>
      )}
      {id === 'keyboard' && (
        <p>{t("Type on your keyboard or tap any key in the scene.", "直接敲击实体键盘，或点击画面中的键帽即可实时联动。")}</p>
      )}
      {id === 'window' && <><p>{t("Look out across the city. Your current lighting preset stays active.", "眺望窗外城市天际线，当前光影模式保持不变。")}</p>
        <button type="button" data-sound="custom" onClick={() => controls?.toggleWindow()}>{windowOpen ? t('Close window', '关上窗户') : t('Open window', '打开窗户')}</button>
      </>}
    </section>
  )
}
