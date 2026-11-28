#!/usr/bin/env python3
"""Crops each shelf photo to the shelf card's 4:5 shape and saves it small (run after fetch-photos.mjs)."""
from pathlib import Path
from PIL import Image, ImageOps

for path in sorted((Path(__file__).parent.parent.parent / "public" / "shelf").glob("*.jpg")):
    im = Image.open(path)
    if im.size == (440, 550):
        continue
    im = ImageOps.fit(im.convert("RGB"), (440, 550), Image.LANCZOS, centering=(0.5, 0.45))
    im.save(path, "JPEG", quality=76, optimize=True, progressive=True)
