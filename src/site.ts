import packageInfo from '../package.json' with { type: 'json' }

export const site = {
  name: 'KennyOS',
  tagline: 'Interactive Digital Studio',
  description: 'An interactive digital studio by Kenny, exploring software, engineering, motorsport, research and product design.',
  version: packageInfo.version,
  url: 'https://kennyos.com/',
  shareImage: 'social-card.png',
  skyrift: {
    url: 'https://skyrift.kennyos.com/',
    backupUrl: '/skyrift/index.html',
    en: 'I made SKYRIFT on a whim. I wanted to mix the wall runs of Titanfall 2, the gunplay of Call of Duty and the rooftop chases of THE FINALS in a little browser FPS.',
    zh: 'SKYRIFT 是我随手做的一个 FPS 小游戏。我想把《泰坦陨落 2》的蹬墙跑、《使命召唤》的射击手感和《THE FINALS》里楼顶间的追逐揉在一起，看看在浏览器里玩起来怎么样。',
  },
  links: {
    pitwall: 'https://pitwall.kennyos.com/',
    atlas: 'https://atlas.kennyos.com/',
    github: 'https://github.com/Kennychu1119',
    contact: 'mailto:chukenny56@gmail.com',
  },
} as const
