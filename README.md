# Siraj: Keeper of Light

An original side-scrolling platform game. The lanterns of six worlds have gone dark, and Siraj, a young lamplighter, carries the last flame to light them again.

![The six worlds](docs/worlds.jpg)

- Six worlds with their own missions, and a boss in the last one
- Double jump, dash, wall jump, ground slam and fire light
- Keyboard, game controller and touch
- Plain JavaScript: Canvas 2D, WebGL lighting and generated sound, with no libraries

## Play

Open `index.html` in a recent Chrome or Edge.

| Action | Keyboard | Controller |
|---|---|---|
| Move | Arrow keys, or A and D | Left stick or D-pad |
| Jump | Space, ↑ or Z | A or ✕ |
| Dash | Shift or X | X, □ or RT |
| Fire light | F or C | B or ○ |
| Ground slam | ↓ in mid-air | Down in mid-air |
| Pause | Esc or P | Start |

## Build the Windows program

```
python build.py
```

This writes `dist/Siraj.html` (the whole game in one file) and `dist/Siraj.exe`. The program opens the game in its own Edge or Chrome window, so one of them must be installed.

## Files

| File | Contents |
|---|---|
| `index.html` | Page, menus and on-screen display |
| `core.js` | Levels and physics |
| `gfx.js` | All drawing and lighting |
| `audio.js` | Music and sound effects |
| `game.js` | Game loop, enemies, input and saving |
| `windows/` | Windows launcher and icon |

## Contributor

Mohammad Haqqi ([@mohammadhaqqi](https://github.com/mohammadhaqqi))
