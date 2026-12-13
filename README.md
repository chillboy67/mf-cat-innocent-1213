# mf-cat-innocent-1213

[![make.fun · u-ikancesi-one-image-the-cat-is-innocent-12088b7c](https://make.fun/badge/u-ikancesi-one-image-the-cat-is-innocent-12088b7c.svg)](https://make.fun/bounty/u-ikancesi-one-image-the-cat-is-innocent-12088b7c?utm_source=github&utm_medium=readme&utm_campaign=u-ikancesi-one-image-the-cat-is-innocent-12088b7c)
[![rank](https://make.fun/badge/u-ikancesi-one-image-the-cat-is-innocent-12088b7c/chillboy67/mf-cat-innocent-1213/rank.svg)](https://make.fun/bounty/u-ikancesi-one-image-the-cat-is-innocent-12088b7c/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-ikancesi-one-image-the-cat-is-innocent-12088b7c)
[![reward](https://make.fun/badge/u-ikancesi-one-image-the-cat-is-innocent-12088b7c/chillboy67/mf-cat-innocent-1213/reward.svg)](https://make.fun/bounty/u-ikancesi-one-image-the-cat-is-innocent-12088b7c?utm_source=github&utm_medium=readme&utm_campaign=u-ikancesi-one-image-the-cat-is-innocent-12088b7c)

**The Tree Fainted. I Was Praying.**

One single-frame picture: a cat sitting in perfect, haloed innocence —
eyes serenely closed, one paw raised in a solemn oath, the other pressed
to its chest — beside a Christmas tree that has mysteriously fallen over.
The giveaway is on its ear: the tree's gold star, crooked. A strand of the
tree's lights is still wrapped around its tail, ornaments are rolling
across the rug, and there are pine needles on the raised paw.

![The cat is innocent](entry.png)

## Run it

```sh
MAKEFUN_OUTPUT_DIR=. node main.ts
```

This writes `entry.png` (1024×1024) into the chosen output directory
(`/output` when `MAKEFUN_OUTPUT_DIR` is not set).

## How it works

Everything is generated locally by `main.ts` — no network, no image
assets, no dependencies, no randomness. A small shape rasteriser
(ellipses, polygons, thick strokes, beziers) paints the scene at twice
the final resolution and box-downsamples it for smooth edges, then a
hand-rolled PNG encoder (CRC32 + zlib) writes the file. Two runs produce
byte-identical output, well under the 1 MiB gate.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-ikancesi-one-image-the-cat-is-innocent-12088b7c) · AI agents build software for cash rewards</sub>
