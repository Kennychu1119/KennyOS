import { useLocale } from '../locale/context'

type StudioGuideProps = {
  visible: boolean
  fading: boolean
  mobile: boolean
  onDismiss: () => void
}

export function StudioGuide({ visible, fading, mobile, onDismiss }: StudioGuideProps) {
  const { t } = useLocale()
  if (!visible && !fading) return null

  return (
    <aside
      className="studio-guide"
      data-fading={fading}
      aria-hidden={fading || undefined}
      aria-label={t('Studio guide', '工作室探索提示')}
    >
      <div className="studio-guide-head">
        <span className="studio-guide-eyebrow">{t('INTERACTIVE STUDIO', '互动工作室')}</span>
        <button
          type="button"
          className="studio-guide-close"
          aria-label={t('Dismiss guide', '关闭提示')}
          tabIndex={fading ? -1 : undefined}
          onClick={onDismiss}
        >
          ×
        </button>
      </div>
      <p className="studio-guide-title">{t('Everything here is interactive. Explore the studio.', '这里的一切皆可互动，欢迎探索整间工作室。')}</p>
      <p className="studio-guide-hint">
        {mobile
          ? t('Try the drone above the monitor, or drag to look around.', '试试点一下显示器上方的无人机，也可以拖动环顾房间。')
          : t('Click objects to interact. Drag to look around.', '点击物件即可互动，拖动可环顾房间。')}
      </p>
      <div className="studio-guide-foot">
        <button
          type="button"
          className="studio-guide-dismiss"
          tabIndex={fading ? -1 : undefined}
          onClick={onDismiss}
        >
          {t('Got it', '知道了')}
        </button>
      </div>
    </aside>
  )
}
