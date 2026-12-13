import type { Language } from '../locale/context'

// Translate the display only. The renderer and asset pipeline still report real outcomes.
const outputZh = new Map<string, string>([
  ['Studio JavaScript module loaded.', '工作室模块已加载。'],
  ['WebGL renderer could not be created.', '无法创建 WebGL 渲染器。'],
  ['WebGL renderer created.', 'WebGL 渲染器已创建。'],
  ['Base scene built with procedural geometry and materials.', '基础场景已通过内置几何与材质构建完成。'],
  ['Optional C-PRISM GLB queued.', 'C-PRISM 精细模型已加入后台加载队列。'],
  ['Optional material maps queued.', '高清材质贴图已加入后台加载队列。'],
  ['Built-in studio lighting is active.', '内置工作室照明已就绪。'],
  ['HDR environment applied.', 'HDR 环境光已应用。'],
  ['HDR environment unavailable. Studio lighting remains active.', 'HDR 环境光不可用，已保留内置照明。'],
  ['Optional C-PRISM GLB is loading. Procedural model is available.', 'C-PRISM 精细模型正在后台加载，内置模型已可用。'],
  ['Optional material textures are loading. Base materials are available.', '高清材质贴图正在后台加载，基础材质已可用。'],
  ['Optional C-PRISM GLB applied.', 'C-PRISM 精细模型已载入场景。'],
  ['C-PRISM GLB unavailable. Procedural model retained.', 'C-PRISM 精细模型不可用，已保留内置模型。'],
  ['Monitor aperture projected into the desktop layer.', '显示器画面已与桌面图层对齐。'],
  ['Studio interaction registry mounted.', '工作室交互系统已挂载。'],
  ['First studio frame rendered.', '工作室首帧渲染完成。'],
  ['React desktop shell mounted and session state initialized.', '桌面系统与会话状态已初始化。'],
  ['Preloading studio soundtrack...', '正在预加载工作室背景音乐…'],
  ['Studio soundtrack preloaded.', '工作室背景音乐已预加载完成。'],
  ['Soundtrack unavailable. Continuing without audio.', '背景音乐暂不可用，将以静音继续。'],
  ['Studio module did not respond in time. Direct desktop selected.', '工作室模块响应超时，已切换至直达桌面。'],
  ['WebGL context lost. Direct desktop selected.', 'WebGL 上下文丢失，已切换至直达桌面。'],
  ['Studio initialization failed. Direct desktop selected.', '工作室初始化失败，已切换至直达桌面。'],
])

export function localizeOutput(text: string, language: Language) {
  if (language === 'en') return text
  const maps = /^(\d+) optional material maps applied\.$/.exec(text)
  if (maps) return `已应用 ${maps[1]} 张高清材质贴图。`
  const unavailable = /^Material maps unavailable: (.*)\. Base material channels retained\.$/.exec(text)
  if (unavailable) return `以下贴图加载失败：${unavailable[1]}，已保留基础材质。`
  return outputZh.get(text) ?? text
}
