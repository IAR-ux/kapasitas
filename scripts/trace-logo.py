"""Ubah logo PNG (huruf putih di latar hitam) menjadi SVG vektor untuk KAPASITAS.

Pemakaian:  python scripts/trace-logo.py path/ke/logo.png
Butuh:      pip install potracer pillow numpy
Hasil:      frontend/src/assets/brand/logo-path.txt (dipakai Logo.vue), logo-mark*.svg, frontend/public/favicon.svg
Syarat gambar: bentuk logo putih, latar hitam polos.
"""
import sys
from pathlib import Path
import numpy as np, potrace
from PIL import Image

akar = Path(__file__).resolve().parent.parent
sumber = Path(sys.argv[1]) if len(sys.argv) > 1 else None
if not sumber or not sumber.exists():
    sys.exit("Beri path file PNG logo. Contoh: python scripts/trace-logo.py logo.png")

putih = np.array(Image.open(sumber).convert("L")) > 128
ys, xs = np.where(putih)
bentuk = putih[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
kurva = potrace.Bitmap(~bentuk).trace(turdsize=4, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY, alphamax=1.0, opticurve=True, opttolerance=0.3)

f = lambda v: f"{v:.1f}".rstrip("0").rstrip(".")
d = []
for c in kurva:
    d.append(f"M{f(c.start_point.x)} {f(c.start_point.y)}")
    for g in c.segments:
        if g.is_corner: d.append(f"L{f(g.c.x)} {f(g.c.y)}L{f(g.end_point.x)} {f(g.end_point.y)}")
        else: d.append(f"C{f(g.c1.x)} {f(g.c1.y)} {f(g.c2.x)} {f(g.c2.y)} {f(g.end_point.x)} {f(g.end_point.y)}")
    d.append("Z")
jalur = "".join(d); h, w = bentuk.shape
brand = akar / "frontend/src/assets/brand"
(brand / "logo-path.txt").write_text(jalur)
for nama, warna in [("logo-mark", "#2456C7"), ("logo-mark-white", "#fff"), ("logo-mark-navy", "#0E1B3D")]:
    (brand / f"{nama}.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-label="KAPASITAS"><path fill="{warna}" fill-rule="evenodd" d="{jalur}"/></svg>\n')
s = 38 / max(w, h)
(akar / "frontend/public/favicon.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#2456C7"/><path fill="#fff" fill-rule="evenodd" transform="translate({(64 - w * s) / 2:.2f} {(64 - h * s) / 2:.2f}) scale({s:.4f})" d="{jalur}"/></svg>\n')
print(f"Selesai. Ukuran logo {w}x{h}. Jika rasio berubah, sesuaikan viewBox di components/Logo.vue (859 579).")
