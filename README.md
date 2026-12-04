# Cloudhopper

**Status: Finished (v1.0, December 2026).** Playable on desktop and phones, installable, plays offline.

A springy steamed bun bounces up an endless sky. It bounces by itself every time it lands on a cloud. You steer it left and right, and the sky wraps around at the sides. Climb from a blue meadow sky through a pink sunset and purple twilight into starlight and a moonlit garden. Puffy clouds break, drifting clouds slide, spring leaves launch you, balloons float you up, and grumpy storm clouds zap you unless you land right on top of them. Climbing higher bakes new buns to bounce with.

**Play:** https://cloudhopper-bun.vercel.app · also in the [Foundry Arcade](https://foundry-arcade.vercel.app)

![Cloudhopper: the bun bouncing between clouds in the sunset zone](docs/screenshot.png)

## How to play

- Tap, click or press Space for the first bounce. After that the bun bounces on every cloud it lands on.
- **Steer**: hold the left or right side of the screen, or use ← → / A D. Leave one side and you come back on the other.
- Fall below the screen and the run is over.
- **Score**: 1 point per metre, 10 per ★ star, 5 per storm cloud you stomp. P or Esc pauses. Enter starts again on the end screen.
- **Buns**: Steamy, Matcha (150 m), Berry (350 m), Cocoa (600 m), Taro (900 m) and Golden (1200 m). Your best score, best height and chosen bun are saved.

## Run it locally

```
npm install
npm run dev        # http://127.0.0.1:5451
npm test
npm run build      # base "/"
BASE_PATH=/play/cloudhopper/ npm run build   # or: npx vite build --base=/play/cloudhopper/
```

On Git Bash for Windows, set `MSYS_NO_PATHCONV=1` before passing `BASE_PATH`. When previewing a base-path build, pass the same `BASE_PATH` to `vite preview`.

## How it works

Vite and TypeScript, drawn on a 2D canvas, with no runtime dependencies. `src/engine.ts` holds the rules apart from drawing. The sky is built as you climb. First comes a chain of solid clouds, each never more than 190 px above the last (a normal bounce rises about 224 px). Extras are added around that chain: spare clouds, breaking puffs, springs, stars and balloons. Storm clouds are only placed at least 90 px sideways from every main-path cloud within a bounce below them (and 60 px from spare clouds), so the main path never runs into one. Gaps widen, clouds shrink and drifting clouds speed up with height. `src/render.ts` blends the sky colour between zones, adds parallax clouds, stars and a moon, and draws the bun with squash and stretch. All music and sound effects are synthesised in code with Web Audio (`src/audio.ts`): an original marimba-and-whistle tune, and bounce notes that climb a scale. `build/pwa-plugin.ts` writes a service worker that precaches the build relative to its own scope.

## Verification

- `npm test` (13 tests): waiting for the first bounce, wrapping, falling off the bottom, puffs breaking, springs launching high, storm clouds zapping from the side and being stomped from above, stars and zones. Chain clouds are always in reach, storm clouds keep clear of the path (and do appear above 380 m), a cloud bounced on 5 times in a row turns puffy so idling ends, and a simple autopilot climbs past 1000 m on three different seeds.
- Headless Chromium (Playwright): how-to, menu, a run steered by real key presses, every zone's look, pause, a fall with the end screen (Space can't press a button by accident), new buns unlocking and the Buns screen, and hold-to-steer touch in 390×844 and 844×390 layouts. No console errors.
- A separate AI agent play-tested the live site in a browser. Its fixes: storm clouds were too rare to ever show up, arrow keys started a run without Space, a bun could idle forever on one cloud, and the score labels mixed points and metres.
- Not tested: real phones and how the music sounds on phone speakers.

## Known limitations

- Scores are stored per device (localStorage). There's no online leaderboard.
- No tilt steering. Hold-to-steer works the same on every phone without asking for motion permission.

## Story

Part of Foundry's Arcade Classics set: quick, original takes on well-known genres for the Foundry Arcade, a hub of browser games aimed at roughly 11 to 13 year olds. Endless vertical jumping is a familiar idea. Cloudhopper's own pieces are the bun, the sky zones, the cloud types, the storm clouds you can stomp and the buns you bake by climbing.

## AI assistance and Zach's role

Claude Code (Anthropic) wrote the code, art, synthesised audio and tests. Zach Shirley chose to build a quick set of original genre games for his arcade, set the rules for originality and publication, and owns the project.

## Attribution

- No third-party assets. Fonts come from the visitor's own system.

## License

All rights reserved; source is public to read.
