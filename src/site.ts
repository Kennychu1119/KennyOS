import packageInfo from '../package.json' with { type: 'json' }

export const site = {
  name: 'KennyOS',
  tagline: 'Interactive Digital Studio',
  description: 'An interactive digital studio by Kenny, exploring software, engineering, motorsport, research and product design.',
  version: packageInfo.version,
  url: 'https://kennyos.com/',
  shareImage: 'social-card.png',
  links: {
    pitwall: 'https://pitwall.kennyos.com/',
    atlas: 'https://atlas.kennyos.com/',
    github: 'https://github.com/Kennychu1119',
    contact: 'mailto:chukenny56@gmail.com',
  },
} as const
