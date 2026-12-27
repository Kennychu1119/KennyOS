# KennyOS 1.0.0 release checklist

## Status

**BLOCKED.** The production build is ready for local inspection. Before publishing, identify and isolate the external telemetry path, complete the interrupted browser suites, review the dependency audit, verify the public destinations, and finish the physical-device checklist.

The confirmed public destinations are in [src/site.ts](src/site.ts). The owner confirmed public display rights for the existing wall photograph and “That's Me” caption. The canonical home is the only sitemap route.

## Verification results

- Passed on the public `dist`: the production Chrome portfolio suite, including monitor projection at the starting viewport, direct desktop entry, state preservation across modes, project and contact links, Terminal, and file export.
- The desktop suite passed projected bounds, pointer drag/resize/cancel, keyboard geometry, stacking, Dock, and window lifecycle checks before automatic review stopped the run. Its remaining assertions and final exit result were unavailable.
- Full studio interactions, startup, virtual power, wall inspection, mobile fallback, Reduced Motion, WebGL failure recovery, and the second projection viewport remain pending on the release build. The public visual pass and the diagnostic browser suites did not start.
- Passed locally: ESLint, strict TypeScript, production build, `git diff --check`, offline request-policy checks, and creation of the separate production-optimized diagnostic build. The diagnostic build keeps all internal assertions available without their probe in public `dist`.
- Passed artifact checks: expected file inventory, approved HTTPS and mailto destinations, no public debug probe, no eager runtime tag, and no common credential signatures, log files, source maps, or workspace imports in the published output. The published photograph is byte-identical to the supplied 720 × 960 web JPEG and contains a JFIF header with no EXIF or GPS application segment.

## Network isolation and attribution

The runner serves static files on loopback, starts a clean temporary Chromium profile with extensions and supported background features disabled, and applies a page-level request allowlist before navigation. The allowlist requires the exact local origin, with inline data and same-origin blob assets permitted. The test for a paused runtime module shares this allowlist. Evidence records request hosts and types without headers, paths, or query strings. Browser NetLog summaries are recorded separately from intercepted page requests.

- Blank Chrome profile: browser request attempts to `accounts.google.com`, `clients2.google.com`, `www.google.com`, and `www.gstatic.com` appeared without any KennyOS navigation. That traffic originated from Chrome background activity.
- Public portfolio run: Chrome also recorded `content-autofill.googleapis.com`, `optimizationguide-pa.googleapis.com`, and `update.googleapis.com`. NetLog host entries indicate attempts, not successful connections. The completed page request logs contained no unexpected external requests.
- Automatic review interrupted the desktop run after detecting an unauthorized Visual Studio telemetry request. No Visual Studio host was found in the saved browser traces, and no process-level network attribution log was available. The originating process and payload remain unverified. This evidence does not attribute the request to KennyOS, Chromium, the test runner or the host environment.

Use an authorized environment with third-party egress blocked before retrying the browser run. On Windows PowerShell, build with `npm.cmd run build`, set `$env:KENNYOS_LOOPBACK_ONLY = '1'`, then run `node tools/release-verify.mjs`. Optionally set `KENNYOS_BROWSER` to the approved Chromium executable. The runner prints its evidence directory. `node tools/release-verify.mjs --prepare-only` prepares a diagnostic build without launching a browser. Publish only the ordinary `dist` output.

## Production size and performance

Decimal kB below. Gzip values use Node's default gzip settings.

| Item | Raw kB | Gzip kB |
|---|---:|---:|
| Entry JavaScript | 285.36 | 88.37 |
| Lazy studio JavaScript | 735.41 | 200.28 |
| All JavaScript chunks | 1,069.50 | 303.42 |
| Optional model, material maps and wall photo | 393.45 | — |
| Complete dist directory | 1,523.29 | — |

In Chrome software WebGL the completed alignment check measured a mean desktop-to-standby RGB difference of 0.212 on a 255 scale at the initial viewport. No current hardware GPU measurements, new frame benchmarks, or complete production startup timing were collected during this interrupted run.

## Manual release gates

- [ ] Identify the process behind the Visual Studio request and confirm third-party telemetry is blocked in the test environment. Complete all production browser suites and review their network summaries.
- [ ] Check the confirmed HTTPS home, product links and GitHub profile from a network that can reach them. Public reachability remains unverified. Check the Contact link with a configured mail client.
- [ ] Run `npm audit --omit=dev` with npm registry access and review the results. Use `npm audit` to include development tooling. The network audit is pending.
- [ ] On a physical desktop GPU, check startup, Day/Night, repeating inspections and power cycles, monitor pointer alignment and resizing at 100% and 125% zoom.
- [ ] In Chrome, Firefox and Safari where available, check keyboard navigation, Reduced Motion, downloads and WebGL fallback.
- [ ] On real iOS Safari and Android Chrome, check portrait and landscape, touch targets, keyboard visibility and the mail client handoff.

## Netlify preparation

- Use the repository root, Node 24, build command `npm run build` and publish directory `dist`. The checked-in configuration is [netlify.toml](netlify.toml).
- Once deployment is authorized, verify HTTPS for the canonical domain and confirm the configured response headers, generated robots and sitemap, and the social-card path. Confirm unknown paths serve a normal 404.
- On the hosted release, recheck product links, the GitHub profile, Contact, keyboard navigation, and the WebGL fallback.

- `netlify.toml` uses one enforced CSP per HTML document. The main KennyOS document (`/` and `/index.html`) denies external embedding and allows same-origin frames plus the exact https://skyrift.kennyos.com origin. `/skyrift/*` permits same-origin framing for the native game window and denies nested frames. The common same-origin script, style, asset, media, form and plugin restrictions remain; neither policy permits inline or eval scripts. External links are ordinary top-level navigation.
- Production JavaScript loads as same-origin modules. The style policy permits the external stylesheet, and the app sets window and camera-projection styles through the CSSOM.
- [ ] On Netlify, verify the final document returns exactly one enforced CSP and `script-src 'self'`. In a clean browser profile, confirm the injected badge is absent and review the console for application CSP violations. The inline script restriction also affects Netlify’s pre-launch toolbar. [Netlify badge documentation](https://docs.netlify.com/manage/projects/powered-by-netlify-badge/#content-security-policy-blocks-the-script)
- Local production CSP smoke passed in Chromium with the exact configured response header. It covered startup, studio assets, soundtrack fetch, GitHub inspection, projected desktop, Showcase gallery, mobile framing and WebGL fallback. The app emitted no CSP violations along those flows, and a deliberately injected inline test script was blocked.

## KennyOS Intelligence release gate
- Keep `INTELLIGENCE_ENABLED=false` until the live quota and cancellation paths have been validated in protected staging. The endpoint requires an access code whenever it is enabled.
- Deploy the source project through Netlify’s build pipeline so it bundles `netlify/functions/intelligence.mjs` and publishes `dist`. The static output alone contains only the UI. Use Node 24 and the existing `netlify.toml`.
- Configure Functions-scope runtime variables from `netlify/intelligence.env.example` in Netlify. Use a dedicated KennyOS DeepSeek key, a dedicated single-region Upstash database, and a randomly generated access code of at least 24 characters. Keep actual values out of `VITE_*`, source, Git and the published directory. Use `deepseek-flash` or `deepseek-v4-pro` for model values. Redis tokens must permit EVAL and the script’s counter and lease operations.
- For a free local test, run `npm run build`, then `node --test tools/intelligence.test.mjs`. To open the CSP-enabled mock preview, run `node tools/intelligence-smoke.mjs --serve` and open its loopback URL. Use the fixture code printed to the terminal. The mock backend and quota store are injected only by that test command. Run `node tools/intelligence-smoke.mjs` for browser automation and screenshots.
- [ ] In protected staging, verify that the function route is served, disabled and unauthorized requests produce no provider calls, concurrent requests share the Redis counters, and upstream cancellation and lease expiry behave as expected. Obtain approval before testing paid DeepSeek responses. Confirm CSP, live model modes and credential absence in the published build.

## SKYRIFT integration gate

- Local production build, ESLint and whitespace checks passed. Run `node tools/skyrift-assets.mjs` after building: both SKYRIFT document routes, the slash redirect with query preservation, the enforced CSP header, and all ten static assets (4,610,309 bytes total) passed.
- Browser spot checks at 1440 x 900 covered startup, drone selection, rotation/reset, Escape return, projected monitor, Showcase project and its bilingual link, and direct desktop state preservation. Responsive inspection and its object-menu entry were checked at 390 x 844.
- Audio lifecycle tests passed (6/6), including preloading bytes without creating an audio context or decoding before consent.
- [ ] Repeat `node tools/skyrift-smoke.mjs`, `node tools/portfolio-smoke.mjs` and `node tools/studio-smoke.mjs` in an approved local browser environment. Antigravity reported the focused SKYRIFT suite passing; the independent automated rerun was interrupted by the existing external telemetry approval policy. No physical-device FPS or gameplay performance measurements have been made.
- [ ] Verify the same-origin game routes and CSP on the actual Netlify deployment after authorization.

## SKYRIFT desktop runtime gate

- Production TypeScript/build, ESLint, whitespace and static asset/header validation passed. The focused bridge tests passed (3/3); audio lifecycle tests passed (6/6), including game ducking and source continuity.
- The native game launches maximized from the registry or the drone inspection; the latter returns through the existing studio camera before approaching the monitor. The same-origin game frame is only created once a game is opened, remains mounted while minimized, and is disposed when the game closes or the desktop session ends.
- [ ] Run `node tools/skyrift-desktop-smoke.mjs` in an approved local browser environment. Verify booth-to-monitor flow, pointer lock and fullscreen, minimize/restore, game pause and exit, direct desktop and mobile presentation. This new end-to-end suite was not independently executed during the native integration pass because the existing browser isolation/telemetry restriction remains unresolved. Verify physical-device game performance separately.
- [ ] Verify both document-specific CSP headers and framing behavior on Netlify. Local build checks do not prove hosted behavior.

## SKYRIFT independent release

- The confirmed production domain https://skyrift.kennyos.com/ was observed in an existing Edge tab displaying the updated game lobby. KennyOS now defaults to that URL and retains the local release as an explicit backup.
- Eight focused host, origin, lifecycle and CSP tests passed; git diff --check passed. The current full lint/build invocation was interrupted by the existing unapproved Visual Studio telemetry request. This new integration has not completed browser embedding or production build verification.
- [ ] In an approved browser and local build, verify that the remote release can be framed and played (including pointer lock and fullscreen), that unlinked frames reload when restored, and the standalone and offline backup controls work. The optional source-side protocol is documented in docs/SKYRIFT_INTEGRATION.md; it has not been deployed to the independent game.
