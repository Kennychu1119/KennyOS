# Architecture

## Virtual session and power

The desktop reducer persists validated appearance, studio lighting, shortcut arrangement, recent applications and window geometry in the existing versioned storage record. In-memory app selections and Terminal history live in the shared Desktop component across projected and direct modes, power transitions and startup replay. Reloading restores layout and preferences and starts a new in-memory application session.

The application owns one virtual display lifecycle. Booting is derived from the existing startup controller. Startup replay, restart and power-on share that controller. Sleep and shutdown keep the workspace mounted where visible, suspend its input and clock, and dim the real Three.js screen and indicator. Wake restores the current desktop. Shutdown stays local to the simulation and can be reversed with Power On. Desktop and Terminal actions share the same typed controls.

- `src/studio/scene.ts` composes the room, exterior, workstation, objects and lighting modules. `modeling.ts` shares box geometry, instances repeated parts and batches static meshes by material. The studio starts with built-in geometry and shaders. Optional compiled assets load after the first overview frame using the pipeline in [ASSETS.md](ASSETS.md).
- `src/studio/workstation.ts` owns the monitor screen dimensions and center. `camera.ts` defines camera poses and projects the screen to CSS pixels. The close-up camera is perpendicular to the display, so two corners define the desktop rectangle.
- `src/studio/runtime.ts` owns Three.js, raycasting and the GSAP transition. The original camera states and interruption rules stay in the runtime.
- `src/App.tsx` owns view and lighting choice and keeps the native desktop mounted during transitions, direct desktop entry, mobile fallback and WebGL failure.
- `src/identity/prism.ts` provides the C outline shared by the interface and sculpture. The named scene anchors `anchor:pitwall`, `anchor:c-prism`, and `anchor:atlas-research` are reserved for later interactions.

The single renderer draws on demand and pauses in hidden documents. Lighting presets update the existing scene and request a frame. The scene uses one shadow-casting light, two static contact layers and prefiltered HDR environment lighting. Optional asset loads trigger an on-demand frame and are cancelled on disposal. A resize recalculates the close-up and DOM layer together.

## Phase 2B studio interaction

The runtime has a single inspection slot. In the overview the raycaster chooses the first visible object hit, with opaque scene geometry blocking clicks behind it. The Objects menu provides a keyboard and touch equivalent. The lamp physically toggles on a canvas click, and its menu item also opens a close-up. The lamp defaults to off in Day and on in Night and retains overrides until a preset changes.

An authored pose controls each inspection. Escape or Back cancels the approach or returns from the close-up. Explore stays within ±0.13 radians of yaw and ±0.38 world units of height around the overview, with a world-space cap at the right wall. The monitor uses the existing dedicated pose and projection.

C-PRISM and the racing model have bounded placement, drag rotation and reset. The sculpture uses the same named model parts for the loaded GLB and built-in fallback. On return the runtime restores object and part transforms, materials and casting flags. Atlas uses predefined local constellation branches. Physical keyboard events only apply while its control has focus.

Ambient frames are throttled in the studio and paused in the hidden document. Reduced Motion and `VITE_STUDIO_QUALITY=low` suppress the ambient loop. The desktop still renders on demand. To configure confirmed product entries set `VITE_PITWALL_URL` and `VITE_ATLAS_RESEARCH_URL` to HTTPS URLs in `.env.local` and restart Vite.

## Phase 3A desktop

One reducer owns the app registry's window records and the desktop preferences. Array order is window stacking order. The projected, direct and mobile surfaces use the same records. The workspace is measured by its own ResizeObserver, and compact workspaces show the focused window at full size while retaining the remaining layout. Drag and resize previews are local to the frame. Pointer release commits a bounded rectangle and cancellation discards the preview. Press arrow keys on a title to move a window or Shift + arrow keys to resize it.

Theme and wallpaper resolve once in the app and feed the same canvas artwork to the DOM and existing monitor texture. The visible shell owns clock and shortcut listeners. Its dialogs handle Escape before the studio does. The version 1 storage record contains appearance choices and window layout only. Reset desktop layout closes the workspace's windows while keeping appearance choices.

App copy and optional destination links live in `src/desktop/registry.ts`. Empty entries stay pending. About and Settings are functional and the remaining apps are labeled previews.

## KennyOS Intelligence
The desktop registers Intelligence alongside the other applications. The shortcut, Dock, launcher, command search and Terminal use the existing window manager. The welcome preference and bounded transcripts are validated under the versioned browser key `kennyos.intelligence.v1`. The access code lives in memory for the mounted window. Unmounting aborts in-flight generation, and finished messages remain available when the window is restored.

The React app calls `/api/intelligence/chat` on the same origin. The Netlify Function validates the request, requires a server-checked access code, and atomically reserves daily usage in Upstash Redis before calling DeepSeek. The server translates DeepSeek SSE into newline-delimited JSON with answer text, completion or a generic error. Reasoning traces never enter the browser or stored transcript. The renderer builds React elements from a small Markdown subset and treats raw HTML as text. Equation notation is displayed as text. External links allow HTTP(S) and open in isolated tabs.

Quotas are shared across function instances. Each UTC day allows 100 requests per hashed client IP and 1,000 requests globally, with no reasoning sub-limit or concurrency cap. Admission consumes quota even when an upstream request fails. Redis stores daily counters only. Conversations, access codes and credentials are excluded from Redis. The provider timeout is 45 seconds. Request limits are 64 KiB, 15 turns and 12,000 UTF-16 code units of context. Output limits are 2,048 tokens for Chat and 1,536 for Reasoning.

## SKYRIFT native desktop integration

SKYRIFT is a standard window-manager application. The drone inspection requests a desktop launch, returns through the studio pose, and opens the projected desktop using the existing monitor transition. A sandboxed iframe loads the independent game at https://skyrift.kennyos.com/ only when the app is opened. The old same-origin bundle is an explicit offline backup. The parent validates the exact selected game origin and frame source for readiness, exit and language messages; fullscreen and pointer lock are explicitly allowed. Unlinked online frames cannot report game readiness or be safely paused, so they are disposed on focus loss or when the tab hides. The native toolbar always exposes the official online site and a backup option. See [SKYRIFT independent release integration](docs/SKYRIFT_INTEGRATION.md) for the optional game-side protocol.

The game owns its independent WebGL context while mounted. The studio renderer stops its overhead frame scheduling while the game is foregrounded in monitor mode; native game rendering pauses while minimized, unfocused or hidden. The existing audio engine attenuates the background music without replacing its playback instance. Minimizing retains a linked game within the same desktop session; an unlinked online game restarts when restored; closing it or leaving the desktop disposes the iframe and resets the game to its lobby on the next launch. Desktop window state remains in the existing reducer.
