// Shared by the Vite preview and the release test server; Netlify remains the policy source.
import { readFileSync } from 'node:fs'

const config = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8')
const rules = config.split('[[headers]]').slice(1).map(block => {
  const path = /^\s*for = "([^"]+)"/m.exec(block)?.[1]
  const values = Object.fromEntries([...block.matchAll(/^\s*([\w-]+) = "([^"]*)"\s*$/gm)]
    .filter(([, key]) => key !== 'for').map(([, key, value]) => [key, value]))
  return { path, values }
})

export function documentHeaders(pathname: string): Record<string, string> {
  const path = pathname === '/skyrift' ? '/skyrift/' : pathname
  return Object.assign({}, ...rules.filter(rule => rule.path === path
    || rule.path?.endsWith('*') && path.startsWith(rule.path.slice(0, -1))).map(rule => rule.values))
}
