# KennyOS

**Curiosity, made tangible.**

KennyOS is an interactive digital studio by Kenny. Explore a 3D workstation, inspect the objects around it, then sit down at the monitor to use a fully interactive virtual desktop.

[Visit kennyos.com](https://kennyos.com/)

![KennyOS studio with its interactive workstation, GitHub sculpture and city skyline](docs/images/kennyos-studio.webp)

## Inside the studio

- **Explore the room.** Inspect physical controls, the C-PRISM sculpture and the GitHub beacon. Switch between day and night and watch animated spacecraft pass outside the window.
- **Use the desktop.** Open apps from the Dock, shortcuts, launcher, command palette or Terminal. Arrange, resize and minimize windows. Direct desktop access is available alongside the projected monitor view.
- **Explore the portfolio.** Try the built-in PITWALL and Atlas Research examples, browse engineering notes, or see the GTA V Modding case study in Showcase. [PITWALL](https://pitwall.kennyos.com/) · [Atlas Research](https://atlas.kennyos.com/)
- **Listen to the room.** The studio has spatial flyby audio and original UI and interaction sounds. The soundtrack has independent music controls.
- **Open KennyOS Intelligence.** The native chat app supports streaming, local conversation history and safe Markdown. The server integration uses DeepSeek. Live provider and quota verification are pending, and the service starts disabled.

## Stack and architecture

Three.js renders the room and GSAP drives camera transitions. React and TypeScript power the desktop, with Vite for development and production builds. Netlify serves the static app and hosts the same-origin Intelligence Function. The Function uses DeepSeek for generation and Upstash Redis for shared usage limits. [Architecture](ARCHITECTURE.md)

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Use Enter workstation or click the monitor. The desktop command palette opens with Ctrl+K or Cmd+K.

```sh
npm run lint
npm run build
node --test tools/audio-lifecycle.mjs tools/intelligence.test.mjs
```

For an offline-fixture Intelligence preview after building, run `node tools/intelligence-smoke.mjs --serve`. The command prints the loopback address and fixture access code. The fixture makes no paid provider calls.

## Configure and deploy

Connect the source repository in Netlify. Use `npm run build` and publish `dist`. The source build also bundles `netlify/functions`, including the Intelligence endpoint.

Copy only the **variable names** from the [environment template](netlify/intelligence.env.example) to the Netlify Functions environment. Set private values there for the dedicated DeepSeek key, Intelligence access code and Redis credentials. The Chat and Reasoning model settings are server-side. Keep `INTELLIGENCE_ENABLED=false` until protected staging verifies live quota enforcement, cancellation and the provider connection. [Release checklist](RELEASE_CHECKLIST.md)

## Roadmap and credits

The next release gates cover hosted security headers and browser checks, protected Intelligence staging and real-device verification. [Roadmap](ROADMAP.md)

KennyOS uses original studio models and textures, owner-supplied photographs and GTA V mod screenshots. The room’s interaction design was inspired by Henry Heffernan’s portfolio. The included soundtrack is “Kids” by Kyle Dixon & Michael Stein. [Asset credits and provenance](ASSETS.md)
