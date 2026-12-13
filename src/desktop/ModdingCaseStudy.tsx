import { useState } from 'react'
import { useLocale } from '../locale/context'
import { moddingProject } from './content'
import './modding.css'

export function ModdingCaseStudy() {
  const { t } = useLocale()
  const { title, metrics, screenshots, url, profileUrl } = moddingProject
  const [selected, setSelected] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const featured = screenshots[selected]
  const projectLink = url?.startsWith('https://') ? url : undefined

  return <section className="modding-case" aria-labelledby="modding-title">
    <header>
      <h3 id="modding-title">{t('Modding & Community Impact', '模组开发与社区影响')}</h3>
      <h4>{title}</h4>
      <p className="modding-role">{t('Independent Mod Developer', '独立模组开发者')}</p>
      <p className="modding-subtitle">{t('From Personal Curiosity to Community Impact', '从个人兴趣到社区影响')}</p>
    </header>

    <dl className="modding-metrics">
      {metrics.map(metric => <div key={metric.label}>
        <dt>{t(metric.label, metric.labelZh)}</dt>
        <dd>{metric.value}</dd>
      </div>)}
    </dl>
    <p className="modding-source">{t('Historical figures reported by the creator (approximate).', '历史数据为作者报告的约数。')}</p>

    <p>{t('I developed and released a custom vehicle modification for Grand Theft Auto V, turning my interest in automotive design and game modification into a project that reached a global gaming community.', '我为《侠盗猎车手 V》开发并发布了一款自定义车辆模组，把对汽车设计和游戏改装的兴趣变成了一个面向全球玩家社区的项目。')}</p>
    <p>{t('What began as a personal experiment grew into a widely downloaded community creation, demonstrating how independent development can deliver value to real users.', '这个项目起初只是个人实验，后来成为一款被广泛下载的社区作品，让我看到独立开发也能为真实用户带来价值。')}</p>

    <section>
      <h4>{t('3DM archive', '3DM 发布记录')}</h4>
      <p>{t('One of my mods is still publicly listed on 3DM. You can find it from my creator profile.', '目前我的 3DM 作者主页上还有一个公开模组，可以从主页找到。')}</p>
      <a className="os-secondary" href={profileUrl} target="_blank" rel="noopener noreferrer">{t('View 3DM Creator Profile', '查看 3DM 作者主页')}</a>
    </section>

    <section className="modding-gallery" aria-labelledby="modding-gallery-title">
      <h4 id="modding-gallery-title">{t('Project gallery', '项目图集')}</h4>
      {featured ? <>
        <figure>
          <button type="button" className="modding-featured" aria-expanded={expanded} aria-controls="modding-featured-image" onClick={() => setExpanded(!expanded)}>
            <img id="modding-featured-image" src={featured.src} alt={t(featured.alt, featured.altZh)} loading="lazy" decoding="async" />
            <span>{expanded ? t('Collapse preview', '收起预览') : t('Expand preview', '展开预览')}</span>
          </button>
        </figure>
        {screenshots.length > 1 && <div className="modding-thumbnails" role="group" aria-label={t('Select project screenshot', '选择项目截图')}>
          {screenshots.map((shot, index) => <button key={shot.src} type="button" aria-pressed={selected === index}
            onClick={() => { setSelected(index); setExpanded(true) }}>
            <img src={shot.src} alt={t(shot.alt, shot.altZh)} loading="lazy" decoding="async" />
          </button>)}
        </div>}
      </> : <p className="modding-gallery-empty">{t('Project screenshots are pending.', '项目截图待补充。')}</p>}
    </section>

    <section>
      <h4>{t('Development experience', '开发经历')}</h4>
      <p>{t('I built both a custom vehicle mod and an in-game trainer for GTA V. The vehicle mod grew out of my interest in automotive design, while the trainer gave me a way to build a tool that runs inside the game. Publishing my work on 3DM gave other players a way to try it.', '我为 GTA V 开发过自定义车辆模组，也做过一款游戏内置修改器。车模源于我对汽车设计的兴趣，修改器则让我尝试开发可以在游戏内运行的工具。我把作品发布到 3DM，供其他玩家体验。')}</p>
    </section>
    <section>
      <h4>{t('Community impact', '社区影响')}</h4>
      <p>{t('Views show how often people came across the project. Downloads and favorites show how the community engaged with it after release. That response showed me what a small independent project can reach once it is public.', '浏览量反映了项目获得的关注，下载量和收藏量则体现了发布后的社区参与。这样的反馈让我看到，一个小型独立项目公开发布后也能触及广泛的玩家群体。')}</p>
      {projectLink && <a className="os-secondary" href={projectLink} target="_blank" rel="noopener noreferrer">{t('View Original Mod', '查看原版模组')}</a>}
    </section>
  </section>
}
