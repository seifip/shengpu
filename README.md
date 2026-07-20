# Shengpu (声谱)

[![CI](https://github.com/seifip/shengpu/actions/workflows/ci.yml/badge.svg)](https://github.com/seifip/shengpu/actions/workflows/ci.yml)

Practice Mandarin pronunciation with real-time pitch visualization. Record yourself, compare your tone contours with reference speech, and build a better ear for tones.

## Demo

[![Shengpu comparing a Mandarin reference spectrogram with a recorded attempt](docs/shengpu-demo.png)](https://www.youtube.com/watch?v=0ZNVC6TbiIc)

[Watch the demo on YouTube](https://www.youtube.com/watch?v=0ZNVC6TbiIc)

## Features

- Reference audio for Mandarin syllables, tone combinations, and short phrases
- Male and female reference voices
- Live microphone recording and side-by-side spectrogram comparison
- Pitch range, brightness, contrast, time-stretch, tone-color, and Bopomofo controls
- Custom audio for practicing your own material
- PNG export for saving a visualization

## Requirements

- Node.js 22 or newer
- pnpm 10
- A modern browser with WebGL and Web Audio support
- A microphone for recording

## Getting started

```bash
git clone https://github.com/seifip/shengpu.git
cd shengpu
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Vite. Allow microphone access when you want to record.

## Verify a checkout

```bash
pnpm install --frozen-lockfile
pnpm type-check
pnpm lint
pnpm build
```

## How it works

Shengpu captures microphone or uploaded audio with Web Audio, processes it in a worker, and renders the spectrogram with WebGL. Reference audio and practice data are bundled locally in `public/pinyin`.

## Project structure

- [`src/index.ts`](src/index.ts) — audio lifecycle, playback, recording, and application state
- [`src/spectrogram.ts`](src/spectrogram.ts) — spectrogram orchestration
- [`src/spectrogram-render.ts`](src/spectrogram-render.ts) — WebGL renderer
- [`src/controls-ui`](src/controls-ui) — practice and visualization controls
- [`src/pinyin-data.ts`](src/pinyin-data.ts) — syllable and tone-combination catalog
- [`src/sentence-data.ts`](src/sentence-data.ts) — phrase catalog and audio mapping
- [`scripts/curate-aishell3.py`](scripts/curate-aishell3.py) — reproducible AISHELL-3 subset curation

See [`docs/licensing.md`](docs/licensing.md) for licensing and data provenance, [`CONTRIBUTING.md`](CONTRIBUTING.md) for development guidelines, and [`SECURITY.md`](SECURITY.md) for private security reports.

## Related project

[Yugaku](https://github.com/seifip/yugaku) turns game dialogue into interactive study material through a native macOS overlay. Shengpu focuses on pronunciation and tones; Yugaku focuses on reading and vocabulary in context.

## Commercial use

Shengpu is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE.md). If you want to use Shengpu in a paid course, tutoring service, product, or other commercial offering, contact [seifip@gmail.com](mailto:seifip@gmail.com).

## License

Copyright © 2026 Philip Seifi. Contributions require acceptance of the [Contributor Assignment Agreement](CLA.md). Some code and audio in the repository retain their original third-party licenses; see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
