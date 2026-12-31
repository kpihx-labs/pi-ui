#!/usr/bin/env python3
"""Fast, dependency-light checks for the 4 generic banner techniques."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from techniques import (
    _grain_tile_uri,
    contact_sheet,
    grain_pattern,
    logo_slot,
    plate_gradient,
    render_scales,
)


class BannerTechniquesTest(unittest.TestCase):
    def test_grain_is_seeded_and_cached(self) -> None:
        a = _grain_tile_uri(42, 14, 64)
        self.assertEqual(a, _grain_tile_uri(42, 14, 64))
        self.assertNotEqual(a, _grain_tile_uri(43, 14, 64))
        defs, overlay = grain_pattern(800, 200, seed=42, tile=64)
        self.assertIn('id="grain"', defs)
        self.assertIn('width="800" height="200"', overlay)

    def test_plate_dissolves_to_zero_alpha(self) -> None:
        grad = plate_gradient("p", 100, 100, 60, "#FFFFFF", strength=0.9)
        self.assertIn('gradientUnits="userSpaceOnUse"', grad)
        self.assertIn('offset="1" stop-color="#FFFFFF" stop-opacity="0"', grad)

    def test_logo_slot_degrades_and_renders(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            missing = Path(tmp) / "absent.png"
            self.assertEqual(logo_slot(missing, 50, 50, 30), "")
            mark = Path(tmp) / "mark.svg"
            mark.write_text(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"></svg>'
            )
            svg = logo_slot(
                mark, 50, 50, 30, plate="#DDEEFF", plate_id="p", clip_id="c"
            )
            self.assertIn('fill="url(#p)"', svg)
            self.assertIn('clip-path="url(#c)"', svg)

    def test_contact_sheet(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            pngs = []
            for name in ("a", "b", "c"):
                p = root / f"{name}.png"
                from PIL import Image

                Image.new("RGB", (120, 30), "#112233").save(p)
                pngs.append(p)
            out = contact_sheet(
                pngs, root / "sheet.png", tile=(120, 30), label_height=20, gap=4
            )
            self.assertTrue(out.is_file())
            with Image.open(out) as im:
                self.assertGreater(im.width, 120)
                self.assertGreater(im.height, 30)

    def test_render_scales_optional_resvg(self) -> None:
        svg = '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="20"><rect width="80" height="20" fill="#112233"/></svg>'
        try:
            import resvg_py  # noqa: F401
        except ImportError:
            with self.assertRaises(RuntimeError), tempfile.TemporaryDirectory() as tmp:
                render_scales(svg, Path(tmp), "sample", width=80, height=20)
            return
        with tempfile.TemporaryDirectory() as tmp:
            written = render_scales(svg, Path(tmp), "sample", width=80, height=20)
            self.assertEqual([p.name for p in written], ["sample.png", "sample@2x.png"])
            from PIL import Image

            with Image.open(written[0]) as im:
                self.assertEqual(im.size, (80, 20))
            with Image.open(written[1]) as im:
                self.assertEqual(im.size, (160, 40))


if __name__ == "__main__":
    unittest.main()
