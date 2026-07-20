# Contributing to Shengpu

Shengpu welcomes focused fixes, accessibility improvements, documentation, tests, new practice material with clear provenance, and well-scoped features.

## Before You start

- Search existing issues before proposing a new direction.
- Open an issue before a large change.
- Do not submit recordings, datasets, code, credentials, personal data, or other material You do not have the right to contribute.
- Document the source and license of every new audio or language-data asset.
- Keep microphone capture local and explicitly user-triggered.

## Local checks

```bash
pnpm install --frozen-lockfile
pnpm type-check
pnpm lint
pnpm build
```

Exercise microphone, playback, uploaded-audio, and snapshot behavior manually when a change touches those paths.

## Pull requests

1. Keep each pull request to one coherent change.
2. Explain the user-visible change, risks, and verification.
3. Add or update tests where practical.
4. Identify the provenance and license of added data or media.
5. Accept the contributor agreement in `CLA.md` using the exact signed statement in the pull request template.

Contributions are licensed and assigned as described in `LICENSE.md` and `CLA.md`. Shengpu is source-available, not OSI open source.
