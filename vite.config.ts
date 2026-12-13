import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { HtmlTagDescriptor, Plugin } from 'vite'
import { site } from './src/site.ts'

function productionMetadata(): Plugin {
  const title = site.name + ' — ' + site.tagline
  const image = new URL(site.shareImage, site.url).href
  const social = {
    'og:type': 'website', 'og:site_name': site.name, 'og:title': title,
    'og:description': site.description, 'og:url': site.url, 'og:image': image,
    'og:image:width': '1200', 'og:image:height': '630',
    'og:image:alt': 'KennyOS Interactive Digital Studio and the C-PRISM mark',
  }
  const cards = {
    'twitter:card': 'summary_large_image', 'twitter:title': title,
    'twitter:description': site.description, 'twitter:image': image,
  }
  return {
    name: 'kennyos-production-metadata',
    transformIndexHtml() {
      const tags: HtmlTagDescriptor[] = [
        { tag: 'title', children: title },
        { tag: 'meta', attrs: { name: 'description', content: site.description } },
        { tag: 'link', attrs: { rel: 'canonical', href: site.url } },
        ...Object.entries(social).map(([property, content]) => ({ tag: 'meta', attrs: { property, content } })),
        ...Object.entries(cards).map(([name, content]) => ({ tag: 'meta', attrs: { name, content } })),
      ]
      return tags.map(tag => ({ ...tag, injectTo: 'head' }))
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: 'User-agent: *\nAllow: /\nSitemap: ' + new URL('sitemap.xml', site.url).href + '\n' })
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' + site.url + '</loc></url></urlset>\n' })
    },
  }
}

export default defineConfig({
  devtools: { enabled: false },
  plugins: [react(), productionMetadata()],
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/private-audio.local/**', '**/gallery/**'] } },
})
