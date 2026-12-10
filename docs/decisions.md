# Decisions log

Settled decisions for Burnedin, newest round last. The full spec is [design/master-design-v1.md](design/master-design-v1.md); where this log disagrees with the doc, this log wins.

## Round 1 — 10 Dec 2026

1. **1 January 2027 = public proof-of-fun** (doc's Phase 1 vertical slice): one character, one tyre, Street Run and one basic Circuit Race vs AI, all offline. Race Your Guys, garage and full roster come after. (Resolves doc D05.)
2. **Name is Burnedin** everywhere: code, repo, UI. "Rolling Tyre" is retired. D10 may revisit before a commercial launch.
3. **Stack:** Phaser + TypeScript + Vite, pnpm monorepo. Start with only `apps/web` and `packages/sim`. Colyseus server waits for multiplayer. See [ADR 0001](adr/0001-pure-simulation-package.md).
4. **First Core task is a greybox spike:** child and separate upright tyre as plain shapes, with in-game toggles for fixed 3/4 vs chase camera and auto vs manual push. No art in the game until the handling is approved as fun. (Feeds doc D01, D02.)
5. **Art:** pixel art is the prototype style only; final style decided after playtests. The Art session starts now, in parallel, on one character and one tyre from the user's reference pixel art, following the doc's animation list.
6. **Team:** the user (product owner, playtester, reference-art source) plus Claude sessions. No other committers for now.
7. **Docs in repo:** design doc lives at `docs/design/master-design-v1.md`; terms in `GLOSSARY.md`.
