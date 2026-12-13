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
  return <a className="studio-action" href={url} target="_blank" rel="noopener noreferrer">{t('Open ' + label, '打开 ' + label)} <span aria-hidden="true">↗</span></a>

}

export function StudioInspection({ state, lamp, windowOpen, controls, heading }: {
  state: Inspection; lamp: boolean; windowOpen: boolean; controls: Controls | null; heading: Ref<HTMLHeadingElement>
}) {
  const { language, t } = useLocale()
  const { id, node, branches } = state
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
          <p>{t('Open-source work, experiments and repositories.', '我的开源项目、实验和代码仓库。')}</p>
          <div className="inspection-row">
            <a className="studio-action" href={site.links.github} target="_blank" rel="noopener noreferrer">{t('Open GitHub Profile', '打开 GitHub 主页')}</a>
            <a className="studio-action" href={site.links.github + '?tab=repositories'} target="_blank" rel="noopener noreferrer">{t('Browse repositories', '浏览代码仓库')}</a>
          </div>
        </>
      )}
      {(id === 'prism' || id === 'pitwall') && (
        <>
          <p>{id === 'prism'
            ? t("A faceted study in titanium and optical glass. Drag to rotate.", "钛金属与光学玻璃的切面实验。拖动即可旋转。")
            : t("A Formula racing strategy simulator. Make tire, pace and pit-stop decisions. Drag the model to inspect it.", "方程式赛车策略模拟器。选择轮胎、控制节奏、决定何时进站。拖动即可旋转模型。")}</p>
          <div className="inspection-row" role="group" aria-label={t("Model rotation", "模型旋转")}>
            <button type="button" aria-label={t("Rotate left", "向左旋转")} onClick={() => controls?.rotate(-1)}>↶</button>
            <button type="button" aria-label={t("Rotate right", "向右旋转")} onClick={() => controls?.rotate(1)}>↷</button>
            <button type="button" onClick={() => controls?.resetObject()}>{t("Reset", "重置")}</button>
            {id === 'prism' && <button type="button" data-sound="custom" onClick={() => controls?.toggleExplosion()}>{state.exploded ? t("Reassemble", "重新组装") : t("Deconstruct", "拆解")}</button>}
          </div>
          {id === 'prism'
            ? <div className="inspection-row materials-row" role="group" aria-label={t("C-PRISM material", "C-PRISM 材质")}>
                {finishes.map(finish => <button type="button" key={finish} aria-pressed={state.finish === finish} onClick={() => controls?.chooseFinish(finish)}>{t(finish, finishNames[finish])}</button>)}
              </div>
            : <ProductEntry product="pitwall" />}
        </>
      )}
      {id === 'atlas' && (
        <>
          <p>{t("Explore how Atlas Research connects questions, evidence and ideas. This constellation is a local demo.", "看看 Atlas Research 如何把问题、证据和想法连在一起。这张星图是本地演示。")}</p>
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
          <p>{t("The task light follows the lighting preset. Your override lasts until you switch presets.", "台灯默认跟随光照预设。手动开关后，状态保持到下次切换预设。")}</p>
          <button type="button" aria-pressed={lamp} data-sound="custom" onClick={() => controls?.toggleLamp()}>{lamp ? t("Lamp on", "台灯已开") : t("Lamp off", "台灯已关")}</button>
        </>
      )}
      {id === 'keyboard' && (
        <>
          <p>{t("Tap a key in the scene, or focus the button and play with your keyboard.", "可以点按场景里的键帽，也可以聚焦下方按钮后按实体键盘。")}</p>
          <button
            type="button"
            onBlur={() => controls?.releaseKeys()}
            onKeyDown={event => {
              if (!event.metaKey && !event.ctrlKey && !event.altKey && controls?.keyInput(event.code, true)) event.preventDefault()
            }}
            onKeyUp={event => {
              if (controls?.keyInput(event.code, false)) event.preventDefault()
            }}
          >{t("Focus to play keys", "用键盘试一试")}</button>
        </>
      )}
      {id === 'window' && <><p>{t("Look out across the city. Your current lighting preset stays active.", "欣赏窗外的城市。当前光照预设会保留。")}</p>
        <button type="button" data-sound="custom" onClick={() => controls?.toggleWindow()}>{windowOpen ? t('Close window', '关窗') : t('Open window', '开窗')}</button>
      </>}
    </section>
  )
}
