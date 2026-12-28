# Lumi animations

The source of every Lumi animation in the app. HyperFrames draws the scenes and
`build.py` packs them into `assets/lumi/`.

```bash
python animations/lumi/build.py                  # all scenes
python animations/lumi/build.py danger bite      # only these
python animations/lumi/build.py --sheet out.png  # a few frames of each, to look at
```

It runs on your own machine and costs nothing. It needs Node, numpy, Pillow and
Chrome, but not FFmpeg. If HyperFrames can't start its own browser, set
`HYPERFRAMES_BROWSER_PATH` to an installed Chrome.

| File | What it is |
|------|------------|
| `prepare-art.py` | Cuts Lumi out of `images/lumi.png` and removes the painted face |
| `assets/rig.js` | The parts that move: eyes, brows, mouths, tear, arms, props |
| `assets/scenes.js` | The scenes, on one timeline |
| `index.html` | When each scene plays |
| `build.py` | Renders and packs; also sets how often each one plays |

| Scene | Plays | Used for |
|-------|-------|----------|
| `hello` | once | Splash screen, sign-in, settings, chat. Its first frame is `assets/splash-icon.png` |
| `calm`, `happy` | loop | Welcome, onboarding, paywall |
| `success`, `info`, `warning`, `danger` | twice | Messages and dialogs. Lumi is worried on a warning and cries on a failure |
| `loading` | loop | Loading screens, "Thinking…" |
| `bite` | once | Lumi flies in with the day's story |
| `sleepy` | loop | Empty screens, end of the archive, quiet hours |
| `reading` | loop | While a digest is being made, archive, schedule step |
| `shy` | once | Covers its eyes while you type a password |
| `love`, `wow`, `idea` | once | Reactions to a story |
| `portrait` | still | The logo and small avatars, without the glow |

To add a scene: add it to `scenes.js`, `index.html` and `PLAYS` in `build.py`,
build it, then add its two files to `components/LumiAnimation.tsx`.
