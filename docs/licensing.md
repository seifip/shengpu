# Licensing model

The current Shengpu distribution is publicly developed source-available software under PolyForm Noncommercial 1.0.0. It is not OSI open source because commercial use of Philip Seifi's Shengpu work is restricted.

| Material | License | Practical consequence |
| --- | --- | --- |
| Current Shengpu work by Philip Seifi and assigned contributors | PolyForm Noncommercial 1.0.0 | Noncommercial use, changes, and redistribution are allowed; commercial use requires a separate license. |
| Code inherited from Caleb Joseph's `spectro` | MIT | Caleb's notice must remain; the inherited portions retain MIT permissions. |
| AISHELL-3-derived recordings and metadata | Apache-2.0 | The Apache license and notices must accompany the corpus material. |
| Third-party JavaScript packages | Their respective licenses | See `package.json`, `pnpm-lock.yaml`, and upstream package notices. |

## What the commercial restriction covers

PolyForm applies only to copyrights Philip Seifi owns or can license. It does not revoke MIT rights in Caleb Joseph's original `spectro`, Apache-2.0 rights in AISHELL-3, or rights in older copies already distributed under other terms. A commercial user of the current combined Shengpu application still needs permission for the PolyForm-covered Shengpu additions, unless an independent legal exception applies.

## Contribution and release model

| Goal | Mechanism | Limit |
| --- | --- | --- |
| Accept contributions while retaining relicensing control | Copyright assignment in `CLA.md` | Material contributions should not merge without recorded acceptance. |
| Offer commercial licenses | Separate written agreement from Philip Seifi | Only rights controlled by Philip can be licensed. |
| Change future terms or stop releases | Release future versions differently, stop publishing, or archive the repository | Rights already granted for received versions remain governed by their applicable licenses. |
| Preserve upstream rights | `THIRD_PARTY_NOTICES.md` and `LICENSES/` | These notices must remain with substantial inherited material. |

## Maintainer release checklist

1. Keep `LICENSE.md` identical to the official PolyForm Noncommercial 1.0.0 text.
2. Preserve the `Required Notice:` line in `NOTICE.md`.
3. Distribute `THIRD_PARTY_NOTICES.md` and both files under `LICENSES/`.
4. Record the provenance and license of every new corpus, recording, image, or code import.
5. Require recorded acceptance of `CLA.md` for copyrightable contributions.
6. Confirm that no employer, client, co-author, or contractor restricts newly published material.

Commercial rights are available only through a separate written agreement with Philip Seifi. This document describes repository intent; it does not modify the controlling license texts and is not legal advice.
