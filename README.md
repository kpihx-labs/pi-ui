# pi-ui

π-ui Graphic Studio and sovereign UI kernel: locked D1 Obsidienne / L1 Brume tokens, responsive primitives, curated SVG icons, adaptive KπX-Labs logos and banners, cross-domain design tokens (Web, Slides, LaTeX, PDF), and the scale-invariant `π` canvas engine.

Live studio: https://ui.kpihx-labs.com

## Architecture

- `index.html` + `studio/`: Zero-build unified π-ui Graphic Studio (Tokens & Primitives, Logos & Favicons, Bannieres & Covers, Labo π & Crown Primitive, Icones & Wallpapers).
- `tokens/tokens.json`: Single source of truth for both themes (`dark` neutral monochrome gradient and `light` atmospheric blue-mist gradient), typography, radii (`4px`/`8px`), and breakpoints.
- `tokens/tokens.css`, `tokens/tokens.tex`, `tokens/tokens_pptx.py`: Direct bridges for Web, LaTeX/Beamer, and Python slide/PDF generators.
- `css/primitives.css`: Responsive layout primitives (header, mobile drawer, hero, litote cards with hover disclosure, scroll-snap carousel, horizontal/vertical timeline, metrics strip, minimal footer).
- `icons/icons.json` & `icons/icons.ts`: Curated `1.5px`-stroke geometric SVG icons.
- `logos/` & `exports/`: Ten adaptive 2-token vector logos (`labs`, `kpihx`, `fluid`, `ai`, `find`, `homelab`, `sciencurious`, `techskills`, `hypehorizon`, `cloud`) plus dark/light PNG exports and platform banners.
- `pi/pi-field.ts`, `pi/pi_art.py`, `pi/pi-catalog.json`, `pi/shapes/*.svg`: Scale-invariant orthogonal `π` canvas engine + cross-language banner catalog + image-to-`π` compiler. Includes `cameroon.svg` and `kpihx-hood.svg`.
- `banners/studio.html`: Standalone HTML5 canvas studio for agnostic project, lab, and brand banners.
- `banners/techniques.py`: Four generic banner techniques - cached seeded grain, alpha-dissolved logo plate, optional resvg 1x/@2x rasterisation, and contact sheet generator. Consumer-supplied assets only.
- `banners/render.py`: Optional CLI to rasterise SVG banners at 1x/@2x via `resvg-py` and build a labelled contact sheet.
- `scripts/check_ui.py`: Anti-drift and typography guardrail CLI.
- `templates/login.html`: Canonical standalone OS-first theme bootstrap and sun/moon toggle.
- `scripts/export_assets.py`: Exports 2-token SVG logos and studio banners from a brand directory (`--brand-dir`).
- `wallpaper/`: GNOME Hanabi and Android `com.piui.app` live wallpaper generators and sync.

## Theme policy (OS-first, GRAVE)

Every π-ui site follows one locked theme rule:

1. Default to the user's OS color scheme via `window.matchMedia('(prefers-color-scheme: dark)')`: `dark` when it matches, `light` otherwise. No geolocation, no clock, no sunrise/sunset calculation (Ubuntu, Android and Windows handle that natively).
2. Listen live to `prefers-color-scheme` `change` events **only while no manual override is saved** in `localStorage('pi-ui-theme')`.
3. Clicking the sun/moon toggle persists the manual choice in `localStorage('pi-ui-theme')` (`'dark'` or `'light'`), which takes priority over OS changes.

Canonical implementations: `studio/studio.js` and `templates/login.html` (`readSaved() || osTheme()` before first paint, `persist = true` only on toggle clicks). Server-side `data-theme` is a pre-hydration fallback only.

## Usage

```bash
make studio                                  # serve locally at http://127.0.0.1:8765
make check                                   # run scripts/check_ui.py .

# Audit any consumer web project
python3 scripts/check_ui.py /path/to/site

# Render any word in π characters
python3 pi/pi_art.py show HORIZON

# Compile a PNG/JPG image into a portable π mask
uv run --with pillow pi/pi_art.py compile input.png --mode silhouette --out mask.json
```

## License

BUSL-1.1 (converts to AGPL-3.0-only on 2030-12-29). See [LICENSE](LICENSE).
