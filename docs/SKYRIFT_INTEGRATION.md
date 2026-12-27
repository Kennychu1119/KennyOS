# SKYRIFT independent release integration

The public source of truth is **https://skyrift.kennyos.com/**. KennyOS's desktop host and the studio, Showcase and Terminal links all refer to `src/site.ts`. Update the independent SKYRIFT deployment normally; new desktop game sessions load that URL, not a mirrored release. The bundled `/skyrift/index.html` is an explicitly labeled backup snapshot, not the latest game.

## Compatibility with the current standalone game

The online game is framed under a sandbox and uses its own controls. An iframe load does not prove a successful game boot. Without a game-side host handshake, KennyOS removes the frame whenever the window loses focus or the tab becomes hidden, so it cannot continue consuming game resources. Restoring it restarts the game. The toolbar offers the official website and the local backup even when the remote page refuses to be embedded.

## Optional permanent host protocol

To turn the independent version into a fully connected native desktop experience, keep `tools/skyrift-host-client.mjs` in the SKYRIFT source repository (e.g. as `kenny-host.js`) and wire it to the game's **actual** lifecycle. The module sends nothing until it receives a valid state message from the exact production KennyOS parent. Do not use a wildcard target origin or accept commands from arbitrary sites.

- Import `createKennyOSHost` in the actual game entry module. Initialize it with `onActiveChange: active => { if (!active) play?.pause() }` and `onLanguageChange` only if the game has a real language-switch implementation.
- Expose the existing pause callback from the gameplay controller. In the game frame loop, after requesting the next frame, skip simulation/rendering and update the previous timestamp if `!host.active || document.hidden`.
- Call `host.ready()` only when essential assets, game initialization and the lobby have actually completed; call `host.error()` from the real boot failure path. Add an embedded-only Return to KennyOS button that calls `host.exit()`. It releases pointer lock and notifies the native window. Keep normal standalone navigation unchanged. If the game supports languages, call `host.language(locale)` when the user changes the language.
- The independent Netlify site must allow framing by KennyOS. If it sets a frame-ancestors directive, configure it for the exact approved parent origins (`https://kennyos.com https://www.kennyos.com`), and remove only a conflicting X-Frame-Options DENY/SAMEORIGIN from the game document. Retain all unrelated security policy. Do not add these exceptions to KennyOS's own frame-ancestors policy.
- Deploy SKYRIFT's own updated source/build once with the integration. Subsequent releases retain the module and hooks. The KennyOS host automatically upgrades a session to linked mode on receipt of the validated ready message.

These changes to the independent game's source and deployment are not yet installed. For local deterministic regression, use the KennyOS loopback URL with `?skyrift=local` and the existing backup. The production site never honors that loopback-only switch.
