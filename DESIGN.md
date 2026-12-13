# Design

C–PRISM / FUSION is a warm industrial studio. Ivory plaster, a walnut-toned worktop, brushed titanium and a woven rug frame the workstation. The panoramic opening has an original painted sky and separate terrain layers at world-space depths. The side wall brings together an aero study, oak slats and a small formula car. Atlas Research is represented by a faceted core in three metal orbits.

The abstract C comes from Chu. The interface vector and titanium-and-optical-glass sculpture share the same faceted outline. Day uses warm directional window light. Night uses a cool exterior and a warm task lamp and gallery fixture. A small control cluster offers monitor entry, lighting and direct desktop access.

## Asset requirements for a later pass

| Asset | Replacement details |
|---|---|
| Panoramic exterior | An original or licensed daylight and twilight pair with matching horizon and consistent light direction. Use layered terrain or a small parallax-ready panorama so depth remains visible as the camera moves. |
| Monitor and peripherals | Source original, low-poly glTF models with clean LODs for the enclosure, stand, keyboard, mouse, lamp and speaker. Keep the screen plane flat and at its existing 2.16 × 1.215 world-unit opening. Keep bezels and desk objects outside this opening at the handoff pose. |
| Wood, plaster and metals | Author tileable color, roughness and normal maps with subdued grain at studio scale. Target 512–1024 px per material initially. Reserve higher resolution for the desk surface and monitor trim if close-up tests justify it. |
| Collectibles | Preserve the shared C outline and all three named scene anchors. Add controlled glossy edges and internal glass details to the C, and readable suspension and wing elements to the formula model using original geometry. |

The current exterior uses painted ridges and depth-separated atmospheric layers. C-PRISM uses separate satin titanium and clear optical pieces with beveled edges. The glass uses alpha and clearcoat instead of a transmission pass. See [ASSETS.md](ASSETS.md) for the authoring and replacement workflow.
