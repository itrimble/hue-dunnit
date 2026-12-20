![Hue Dunnit: a magnifying glass over a standard iTerm2 window shows the same lines in blue, orange and yellow](docs/hero.png)

*A standard iTerm2 window, with the Red-Green High Contrast theme under the glass. Made from two real screenshots captured on 19 December 2026.*

# Hue Dunnit

Nine colourblind-friendly themes for **iTerm2**, Apple's **Terminal** and **OpenCode** on the Mac, plus a short colour test that suggests one.

I'm colourblind. Terminals lean on red, green and yellow to say failed, passed and careful, and those are the colours people like me mix up. So I made themes that move them apart. I use Red-Green High Contrast, the one the colour test picked for me.

## Before and after

![iTerm2 before and after, as captured and with protanopia simulated](docs/before-after-iterm.png)

*iTerm2's standard "Dark Background" colours and Red-Green High Contrast. Top: cropped from real screenshots captured on 19 December 2026. Bottom: the same pictures with protanopia simulated.*

![Terminal before and after, as captured and with protanopia simulated](docs/before-after-terminal.png)

*Terminal's standard "Pro" colours and Red-Green High Contrast, captured and simulated the same way on 19 December 2026. Pro's see-through background is shown on black.*

The surprise is green against yellow. With no working red cones, a standard "passed" and "warning" are nearly the same colour:

| Simulated protanopia | Green and yellow | Red and green |
|---|---:|---:|
| Terminal, Pro | 0.9 | 34.6 |
| iTerm2, Dark Background | 4.1 | 33.5 |
| Hue Dunnit Red-Green High Contrast | 25.5 | 30.9 |

These are colour differences (OKLab distance × 100) measured from the screenshots. About 2 is barely visible side by side. Standard red and green stay apart here mostly because the red goes very dark.

## Which one?

| Family | Made for |
|---|---|
| Red-Green | Weak or missing red or green cones |
| Blue-Yellow | Weak or missing blue cones |
| Universal | All of the above, with slightly smaller gaps |

Each comes in Dark, Light and High Contrast.

## Install

You need a Mac, [Node](https://nodejs.org) 22 or later and Python 3. For iTerm2, first turn on **Settings > General > Magic > Enable Python API**.

```sh
git clone https://github.com/itrimble/hue-dunnit.git
cd hue-dunnit
python3 -m venv .venv && .venv/bin/pip install iterm2
node src/cli.js install
node src/cli.js
```

The last line opens a picker. Arrow keys choose, Enter applies, `u` puts your own colours back.

```sh
node src/cli.js list
node src/cli.js use red-green-dark --only terminal
node src/cli.js test     # the colour test, in your browser
node src/cli.js undo
```

Your test answers and saved colours stay in this folder on your Mac. Git ignores them.

## All nine themes

In the app menus their names start with "CB".

### Red-Green Dark

| iTerm2 | Terminal |
|---|---|
| ![Red-Green Dark in iTerm2: 16 colour swatches, test results and a code diff](docs/shots/iterm/red-green-dark.png) | ![Red-Green Dark in Terminal: the same sample screen](docs/shots/terminal/red-green-dark.png) |

*Red-Green Dark in iTerm2 and in Terminal, showing the same sample screen. Captured on 19 December 2026.*

### Red-Green Light

| iTerm2 | Terminal |
|---|---|
| ![Red-Green Light in iTerm2: 16 colour swatches, test results and a code diff](docs/shots/iterm/red-green-light.png) | ![Red-Green Light in Terminal: the same sample screen](docs/shots/terminal/red-green-light.png) |

*Red-Green Light in iTerm2 and in Terminal, showing the same sample screen. Captured on 19 December 2026.*

### Red-Green High Contrast

| iTerm2 | Terminal |
|---|---|
| ![Red-Green High Contrast in iTerm2: 16 colour swatches, test results and a code diff](docs/shots/iterm/red-green-high-contrast.png) | ![Red-Green High Contrast in Terminal: the same sample screen](docs/shots/terminal/red-green-high-contrast.png) |

*Red-Green High Contrast in iTerm2 and in Terminal, showing the same sample screen. Captured on 19 December 2026.*

### Blue-Yellow Dark

| iTerm2 | Terminal |
|---|---|
| ![Blue-Yellow Dark in iTerm2: 16 colour swatches, test results and a code diff](docs/shots/iterm/blue-yellow-dark.png) | ![Blue-Yellow Dark in Terminal: the same sample screen](docs/shots/terminal/blue-yellow-dark.png) |

*Blue-Yellow Dark in iTerm2 and in Terminal, showing the same sample screen. Captured on 19 December 2026.*

### Blue-Yellow Light

| iTerm2 | Terminal |
|---|---|
| ![Blue-Yellow Light in iTerm2: 16 colour swatches, test results and a code diff](docs/shots/iterm/blue-yellow-light.png) | ![Blue-Yellow Light in Terminal: the same sample screen](docs/shots/terminal/blue-yellow-light.png) |

*Blue-Yellow Light in iTerm2 and in Terminal, showing the same sample screen. Captured on 19 December 2026.*

### Blue-Yellow High Contrast

| iTerm2 | Terminal |
|---|---|
| ![Blue-Yellow High Contrast in iTerm2: 16 colour swatches, test results and a code diff](docs/shots/iterm/blue-yellow-high-contrast.png) | ![Blue-Yellow High Contrast in Terminal: the same sample screen](docs/shots/terminal/blue-yellow-high-contrast.png) |

*Blue-Yellow High Contrast in iTerm2 and in Terminal, showing the same sample screen. Captured on 19 December 2026.*

### Universal Dark

| iTerm2 | Terminal |
|---|---|
| ![Universal Dark in iTerm2: 16 colour swatches, test results and a code diff](docs/shots/iterm/universal-dark.png) | ![Universal Dark in Terminal: the same sample screen](docs/shots/terminal/universal-dark.png) |

*Universal Dark in iTerm2 and in Terminal, showing the same sample screen. Captured on 19 December 2026.*

### Universal Light

| iTerm2 | Terminal |
|---|---|
| ![Universal Light in iTerm2: 16 colour swatches, test results and a code diff](docs/shots/iterm/universal-light.png) | ![Universal Light in Terminal: the same sample screen](docs/shots/terminal/universal-light.png) |

*Universal Light in iTerm2 and in Terminal, showing the same sample screen. Captured on 19 December 2026.*

### Universal High Contrast

| iTerm2 | Terminal |
|---|---|
| ![Universal High Contrast in iTerm2: 16 colour swatches, test results and a code diff](docs/shots/iterm/universal-high-contrast.png) | ![Universal High Contrast in Terminal: the same sample screen](docs/shots/terminal/universal-high-contrast.png) |

*Universal High Contrast in iTerm2 and in Terminal, showing the same sample screen. Captured on 19 December 2026.*

## How the colours were chosen

`src/make-palettes.js` searches for colours that stay apart under simulated colour blindness and stay readable. The tests check every theme: at least 4.5:1 contrast (7:1 for High Contrast), and a minimum gap between red, green and yellow.

The simulations are Machado, Oliveira and Fernandes (2009) for red and green, and Brettel, Viénot and Mollon (1997) for blue.

## What to know

- A simulation is an estimate, and I'm one colourblind person. Your eyes get the final vote. If two colours still run together for you, [tell me which](https://github.com/itrimble/hue-dunnit/issues).
- The colour test helps you pick a theme. It is not a medical diagnosis.
- Programs that choose their own exact colours ignore terminal themes.
- The screenshots cover iTerm2 and Terminal. I have not photographed the OpenCode themes.

## Licence

MIT. See [LICENSE](LICENSE) and [THIRD-PARTY.md](THIRD-PARTY.md).
