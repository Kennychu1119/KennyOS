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
      <h3 id="modding-title">{t('Modding & Community Impact', '游戏模组开发与社区反响')}</h3>
      <h4>{title}</h4>
      <p className="modding-role">{t('Independent Mod Developer', '独立模组开发者')}</p>
      <p className="modding-subtitle">{t('From Personal Curiosity to Community Impact', '从个人兴趣出发，走向全球玩家社区')}</p>
    </header>

    <dl className="modding-metrics">
      {metrics.map(metric => <div key={metric.label}>
        <dt>{t(metric.label, metric.labelZh)}</dt>
        <dd>{metric.value}</dd>
      </div>)}
    </dl>
    <p className="modding-source">{t('Historical figures reported by the creator (approximate).', '以上为历史统计约数（由作者记录）。')}</p>

    <p>{t('I developed and released a custom vehicle modification for Grand Theft Auto V, turning my interest in automotive design and game modification into a project that reached a global gaming community.', '我为《侠盗猎车手 V》独立制作并发布了一款自定义载具模组，将自己对汽车工业设计与游戏改装的热爱，带给了世界各地的玩家社区。')}</p>
    <p>{t('What began as a personal experiment grew into a widely downloaded community creation, demonstrating how independent development can deliver value to real users.', '起初这只是一次个人尝试，后来逐渐收获了大量玩家下载与喜爱，也让我切身体会到独立开发作品所能带来的真实价值。')}</p>

    <section>
      <h4>{t('3DM archive', '3DM 发布存档')}</h4>
      <p>{t('One of my mods is still publicly listed on 3DM. You can find it from my creator profile.', '目前我的 3DM 创作者主页仍保留着其中一个公开模组，欢迎前往查看。')}</p>
      <a className="os-secondary" href={profileUrl} target="_blank" rel="noopener noreferrer">{t('View 3DM Creator Profile', '访问 3DM 作者主页')}</a>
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
      <h4>{t('Development experience', '开发历程')}</h4>
      <p>{t('I built both a custom vehicle mod and an in-game trainer for GTA V. The vehicle mod grew out of my interest in automotive design, while the trainer gave me a way to build a tool that runs inside the game. Publishing my work on 3DM gave other players a way to try it.', '我曾为 GTA V 开发过自定义载具模组，也编写过游戏内置修改器：载具模组源于我对汽车造型设计的兴趣，而修改器则让我实践了游戏进程内的工具开发，并通过 3DM 分享给更多玩家体验。')}</p>
    </section>
    <section>
      <h4>{t('Community impact', '社区反响')}</h4>
      <p>{t('Views show how often people came across the project. Downloads and favorites show how the community engaged with it after release. That response showed me what a small independent project can reach once it is public.', '浏览量记录了作品受到的关注，下载与收藏则代表着玩家们实打实的喜爱。这段经历让我真切看到，一个小小的独立项目在公开发布后也能产生意想不到的回响。')}</p>
      {projectLink && <a className="os-secondary" href={projectLink} target="_blank" rel="noopener noreferrer">{t('View Original Mod', '查看原模组页面')}</a>}
    </section>
  </section>
}
