# Shengpu

[![CI](https://github.com/seifip/shengpu/actions/workflows/ci.yml/badge.svg)](https://github.com/seifip/shengpu/actions/workflows/ci.yml)

Shengpu is a browser-based Mandarin pronunciation trainer. Record yourself, see your pitch and tone contours as a spectrogram, and compare them directly with reference speech.

## Demo

[![Shengpu comparing a Mandarin reference spectrogram with a recorded attempt](docs/shengpu-demo.png)](https://www.youtube.com/watch?v=0ZNVC6TbiIc)

[Watch the Shengpu demo on YouTube](https://www.youtube.com/watch?v=0ZNVC6TbiIc).

> [!IMPORTANT]
> Shengpu is publicly developed source-available software under the PolyForm Noncommercial 1.0.0 license, not OSI open source. Noncommercial use, modification, and redistribution of the current Shengpu work are permitted; commercial use requires a separate paid license. Portions derived from Caleb Joseph's `spectro` remain available under MIT, and bundled AISHELL-3 material remains under Apache-2.0. See [Licensing](#licensing).

| Area | Status | Implementation |
| --- | --- | --- |
| Reference practice | ❇️ Working | Mandarin syllables, tone combinations, and short phrases with male and female reference voices. |
| Live comparison | ❇️ Working | Microphone recording and vertically aligned reference/learner spectrograms. |
| Custom material | ❇️ Working | Local audio can replace the built-in reference. |
| Visualization | ❇️ Working | WebGL spectrogram with pitch range, brightness, contrast, time stretch, overlays, and tone colors. |
| Export | ❇️ Working | The current visualization can be saved as a branded PNG. |
| Browser support | ✴️ Permission-sensitive | Recording requires a browser with Web Audio support and microphone permission. |

## Requirements

- Node.js 22 or newer
- pnpm 10
- A modern browser with WebGL and Web Audio support
- A microphone for recording practice

## Development

```bash
git clone https://github.com/seifip/shengpu.git
cd shengpu
pnpm install --frozen-lockfile
pnpm dev
```

The Vite development server prints its local URL. Allow microphone access only when You want to record.

## Verify

```bash
pnpm install --frozen-lockfile
pnpm type-check
pnpm lint
pnpm build
```

## How it works

- Web Audio captures microphone or uploaded audio.
- An off-thread worker performs FFT processing.
- WebGL renders the spectrogram through custom shaders.
- React and shadcn/ui provide practice selection, transport, and visualization controls.
- Reference audio is served locally from `public/pinyin`.

## Project map

- [`src/index.ts`](src/index.ts): audio lifecycle, playback, recording, and primary application state.
- [`src/spectrogram.ts`](src/spectrogram.ts): spectrogram orchestration.
- [`src/spectrogram-render.ts`](src/spectrogram-render.ts): WebGL renderer.
- [`src/controls-ui`](src/controls-ui): practice and visualization controls.
- [`src/pinyin-data.ts`](src/pinyin-data.ts): syllable and tone-combination catalog.
- [`src/sentence-data.ts`](src/sentence-data.ts): phrase catalog and audio mapping.
- [`scripts/curate-aishell3.py`](scripts/curate-aishell3.py): reproducible AISHELL-3 subset curation.
- [`docs/licensing.md`](docs/licensing.md): code, corpus, commercial licensing, and contributor ownership.
- [`CONTRIBUTING.md`](CONTRIBUTING.md): contribution workflow and checks.
- [`SECURITY.md`](SECURITY.md): private reporting and browser security boundaries.

## Related project

[Yugaku](https://github.com/seifip/yugaku) turns game dialogue into interactive study material through a native macOS overlay. Shengpu focuses on pronunciation and tone practice; Yugaku focuses on reading and vocabulary in context.

## Integration and commercial licensing

Online course providers, tutors, teams, or other organizations that want to integrate Shengpu into a paid service, resell it, or use it commercially should contact [seifip@gmail.com](mailto:seifip@gmail.com) for a separate written license.

## Licensing

Copyright © 2026 Philip Seifi. The current Shengpu work is available under the [PolyForm Noncommercial License 1.0.0](LICENSE.md). Commercial use requires a separate paid written license from Philip Seifi. Contributions require acceptance of the [Contributor Assignment Agreement](CLA.md).

Shengpu is derived in part from Caleb Joseph's MIT-licensed `spectro`; that copyright and license are preserved in [`LICENSES/MIT-Caleb-Joseph.txt`](LICENSES/MIT-Caleb-Joseph.txt). Reference recordings derived from AISHELL-3 are distributed under Apache-2.0; see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) and [`LICENSES/Apache-2.0.txt`](LICENSES/Apache-2.0.txt). Those third-party licenses continue to govern their respective material.
