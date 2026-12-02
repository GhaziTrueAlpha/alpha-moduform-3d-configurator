# ModuForm 3D Furniture Configurator

Online furniture shoppers cannot tell whether a modular desk will fit their room or what a chosen configuration costs until checkout. ModuForm is an embeddable PlayCanvas configurator where width, depth, drawer tower, shelf tiers, finish, and cable tray rebuild a live 3D desk alongside an itemized price, room clearance checks, a floor room outline, and a shareable configuration code.

**Stack:** AR/VR - PlayCanvas  
**Edition:** Public  
**Maintainer:** Alpha Insiders

## Features
- Live PlayCanvas 3D desk with finish materials, drawer pedestal, shelves, cable tray, dimension bars, and a room footprint outline colored by fit status
- Real-time pricing breakdown, width and chair-clearance fit checks with actionable warnings, and URL-hash share codes
- Pointer drag, scroll zoom, and keyboard orbit controls with camera auto-framing for the chosen desk and room
- Pure catalog, pricing, fit, and codec module with an offline Node test suite

## Quick start
```bash
Open index.html in a modern browser with internet access for the PlayCanvas 2.4.0 CDN, or serve the folder locally. Change dimensions in the panel, enter room width and depth to see clearance warnings and the floor outline, drag or use canvas arrow keys to orbit, and copy the hash code to share. Run node tests/check_config.js for pricing, fit, codec, and hash edge checks.
```

## Project layout
- `CHANGELOG.md`
- `LICENSE`
- `README.md`
- `VERSION`
- `docs/DEVLOG.md`
- `index.html`
- `src/desk-config.js`
- `src/desk-main.js`
- `src/desk-scene.js`
- `tests/check_config.js`

## Versioning
This repository follows a versioned commit timeline: each commit in the history records a concrete milestone, starting from 0.1.0 up to v1.0.0. See `CHANGELOG.md` for the full release timeline.

## License
MIT © 2026 Alpha Insiders
