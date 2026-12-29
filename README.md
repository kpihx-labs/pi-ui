# k-ui

Atmospheric monochrome UI kernel, responsive web primitives, curated SVG icons, cross-domain design tokens (Web, Slides, LaTeX, PDF), and scale-invariant `π` canvas engine.

## Architecture

- `tokens/tokens.json`: Single source of truth for both themes (`dark` neutral monochrome gradient and `light` atmospheric blue-mist gradient), typography, radii (`4px`/`8px`), and breakpoints.
- `tokens/tokens.css`, `tokens/tokens.tex`, `tokens/tokens_pptx.py`: Direct bridges for Web, LaTeX/Beamer, and Python slide/PDF generators.
- `css/primitives.css`: Responsive layout primitives (header, mobile drawer, hero, litote cards with hover disclosure, scroll-snap carousel, horizontal/vertical timeline, metrics strip, minimal footer).
- `icons/icons.json` & `icons/icons.ts`: Curated `1.5px`-stroke geometric SVG icons.
- `pi/pi-field.ts`, `pi/pi_art.py`, `pi/pi-catalog.json`, `pi/shapes/*.svg`: Scale-invariant orthogonal `π` canvas engine + cross-language banner catalog + image-to-`π` compiler.
- `banners/studio.html`: Zero-dependency HTML5 canvas studio for agnostic project, lab, and brand banners.
- `scripts/check_ui.py`: Anti-drift and typography guardrail CLI.
- `scripts/export_assets.py`: Exports 2-token SVG logos and studio banners from a consumer-owned brand directory (`--brand-dir`).

All personal logos, raster exports, custom shapes, and wallpaper configs live outside this public agnostic engine, in the private skill brand directory.

## Usage

```bash
# Audit any consumer web project
python3 scripts/check_ui.py /path/to/site

# Render any word in π characters
python3 pi/pi_art.py show HORIZON

# Compile a PNG/JPG image into a portable π mask
uv run --with pillow pi/pi_art.py compile input.png --mode silhouette --out mask.json
```

## License

BUSL-1.1 (converts to AGPL-3.0-only on 2030-12-29). See [LICENSE](LICENSE).
