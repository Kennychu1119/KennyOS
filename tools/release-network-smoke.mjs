import { setTimeout } from 'node:timers/promises'
import { browserFixture } from './browser-fixture.mjs'

// Clean profile, no app or website navigation.
const { send, close } = await browserFixture('release-network.local')
try {
  await send('Page.enable')
  await setTimeout(2200)
  console.log('PASS: clean blank Chromium profile baseline')
} finally {
  await close()
}
