import assert from 'node:assert/strict'

export function allowedPageRequest(address, origin) {
  const url = new URL(address)
  if (url.protocol === 'data:') return true
  return (url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'blob:') && url.origin === origin
}

// Own the Fetch subscription so a suite can pause a local asset without disabling the allowlist.
export async function installRequestGate(send, on, origin, isolated) {
  let pendingPause
  const blocked = []
  const errors = []
  let enabled = false

  on('Fetch.requestPaused', event => {
    const { requestId, resourceType, request } = event
    let task
    if (isolated && !allowedPageRequest(request.url, origin)) {
      const { protocol, host } = new URL(request.url)
      blocked.push({ protocol, host, resourceType })
      task = send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' })
    } else if (pendingPause?.matches(request.url)) {
      pendingPause.requestIds.push(requestId)
      return
    } else task = send('Fetch.continueRequest', { requestId })
    void task.catch(error => errors.push(error))
  })

  async function enable() {
    if (enabled) return
    await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] })
    enabled = true
  }

  if (isolated) await enable()
  return {
    blocked,
    errors,
    async pauseRequests(matches) {
      assert.equal(pendingPause, undefined, 'Only one local route can be paused at a time')
      const requestIds = []
      pendingPause = { matches, requestIds }
      await enable()
      return {
        get count() { return requestIds.length },
        async resume() {
          pendingPause = undefined
          await Promise.all(requestIds.map(requestId => send('Fetch.continueRequest', { requestId })))
        },
      }
    },
  }
}
