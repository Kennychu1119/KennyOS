import type { Language } from '../locale/context'

// Translate the display only. The renderer and asset pipeline still report real outcomes.
const outputZh = new Map<string, string>([
  ['Studio JavaScript module loaded.', '工作室模块已加载。'],
  ['WebGL renderer could not be created.', '无法创建 WebGL 渲染器。'],
  ['WebGL renderer created.', 'WebGL 渲染器已创建。'],
  ['Base scene built with procedural geometry and materials.', '基础场景已用内置几何和材质搭建。'],
  ['Optional C-PRISM GLB queued.', 'C-PRISM 模型已加入后台加载队列。'],
  ['Optional material maps queued.', '可选材质贴图已加入后台加载队列。'],
  ['Built-in studio lighting is active.', '内置工作室照明已启用。'],
  ['HDR environment applied.', '已启用 HDR 环境光。'],
  ['HDR environment unavailable. Studio lighting remains active.', 'HDR 环境光不可用，已保留工作室照明。'],
  ['Optional C-PRISM GLB is loading. Procedural model is available.', 'C-PRISM 模型正在后台加载，内置模型可用。'],
  ['Optional material textures are loading. Base materials are available.', '可选贴图正在后台加载，基础材质可用。'],
  ['Optional C-PRISM GLB applied.', 'C-PRISM 模型已载入场景。'],
  ['C-PRISM GLB unavailable. Procedural model retained.', 'C-PRISM 模型不可用，已保留内置模型。'],
  ['Monitor aperture projected into the desktop layer.', '显示器屏幕已与桌面图层对齐。'],
  ['Studio interaction registry mounted.', '工作室互动模块已就绪。'],
  ['First studio frame rendered.', '工作室首帧已渲染。'],
  ['React desktop shell mounted and session state initialized.', '桌面已挂载，会话已初始化。'],
  ['Studio module did not respond in time. Direct desktop selected.', '工作室模块加载超时，已切换到直达桌面。'],
  ['WebGL context lost. Direct desktop selected.', 'WebGL 上下文已丢失，已切换到直达桌面。'],
  ['Studio initialization failed. Direct desktop selected.', '工作室初始化失败，已切换到直达桌面。'],
])

export function localizeOutput(text: string, language: Language) {
  if (language === 'en') return text
  const maps = /^(\d+) optional material maps applied\.$/.exec(text)
  if (maps) return `已启用 ${maps[1]} 张可选材质贴图。`
  const unavailable = /^Material maps unavailable: (.*)\. Base material channels retained\.$/.exec(text)
  if (unavailable) return `以下贴图不可用：${unavailable[1]}。已保留基础材质。`
  return outputZh.get(text) ?? text
}
