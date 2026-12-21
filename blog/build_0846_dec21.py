#!/usr/bin/env python3
"""p250 builder: hand-generate article page, index card, sitemap
entry and images in the format build.py produces, from the p249
page as skeleton. Same path as the Dec 9-20 runs."""
import html, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from overrides_p250 import EXTRA_POSTS
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
post = EXTRA_POSTS[0]
slug, title, date, desc, body = post["slug"], post["title"], post["date"], post["description"], post["body"]

# --- content checks ---
banned = ["delve","moreover","furthermore","additionally","game-changer","revolutionize",
          "cutting-edge","unlock","elevate","seamless experience","in today's fast-paced world",
          "3D model", "/novara", "/corso", "\u2014", "\u2013", " - "]
for w in banned:
    assert w.lower() not in body.lower(), f"banned in body: {w}"
assert "/terra" in body and body.count("<h3>") >= 3
assert body.count('class="postimg"') == 3
assert "/blog/" in body  # internal link
assert "free" in body.lower()

# --- images: JPEG q75, under ~120KB ---
srcs = {
 "hero.jpg": ("_imggen-p250/media-generation-photorealistic-wide-interior-p-0-f7d04c99-dd57-4831-bdba-3b765d1e0945.webp", 1200),
 "img1.jpg": ("_imggen-p250/media-generation-photorealistic-interior-photo-0-6cfb6b86-d867-482e-b3c3-ac71242bd3d4.webp", 960),
 "img2.jpg": ("_imggen-p250/media-generation-photorealistic-close-up-photo-0-7ab7c6c0-0c23-4fe5-9ccc-6681b6a13518.webp", 900),
}
imgdir = os.path.join(ROOT, slug, "images")
os.makedirs(imgdir, exist_ok=True)
for name, (src, maxw) in srcs.items():
    im = Image.open(os.path.join(ROOT, src)).convert("RGB")
    if im.width > maxw:
        im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    out = os.path.join(imgdir, name)
    q = 75
    im.save(out, "JPEG", quality=q, optimize=True)
    while os.path.getsize(out) > 118000 and q > 45:
        q -= 5
        im.save(out, "JPEG", quality=q, optimize=True)
    print(name, im.size, os.path.getsize(out), "q", q)

# --- article page from p249 skeleton ---
skel = open(os.path.join(ROOT, "how-uae-decor-stores-help-shoppers-choose-right-decorative-tray-size-ar/index.html")).read()
old_title = "How UAE Decor Stores Help Shoppers Choose the Right Decorative Tray Size with AR (Augmented Reality)"
old_desc = "A decorative tray that is too small looks lost on the coffee table, and one that is too big leaves no room for a cup. A true-to-size AR (Augmented Reality) view puts each size on the shopper&#x27;s own table, so they order the right one first time."
page = skel.replace(old_title, html.escape(title))
page = page.replace(old_desc, html.escape(desc))
page = page.replace("December 20, 2026", date)
page = page.replace("how-uae-decor-stores-help-shoppers-choose-right-decorative-tray-size-ar", slug)
# swap body: between </h1> and the CTA block
head, rest = page.split("</h1>", 1)
_, tail = rest.split('<div class="cta">', 1)
page = head + "</h1>\n" + body + '\n\n<div class="cta">' + tail
assert title in page and "/terra" in page and page.count('class="postimg"') == 3
with open(os.path.join(ROOT, slug, "index.html"), "w") as f:
    f.write(page)
print("page bytes", len(page.encode()))

# --- blog index card (newest first) ---
idx_path = os.path.join(ROOT, "index.html")
idx = open(idx_path).read()
assert slug not in idx, "slug already in index"
card = (f'<a class="card" href="/blog/{slug}"><h2>{html.escape(title)}</h2>'
        f'<p>{html.escape(desc)}</p><span class="date">{date}</span></a>\n')
pos = idx.find('<a class="card"')
idx = idx[:pos] + card + idx[pos:]
open(idx_path, "w").write(idx)
print("index updated")

# --- sitemap ---
sm_path = os.path.join(ROOT, "sitemap.xml")
sm = open(sm_path).read()
assert slug not in sm, "slug already in sitemap"
entry = (f"  <url>\n    <loc>https://arqr360.com/blog/{slug}</loc>\n"
         f"    <lastmod>2026-12-21</lastmod>\n    <priority>0.6</priority>\n  </url>\n")
sm = sm.replace("</urlset>", entry + "</urlset>")
open(sm_path, "w").write(sm)
print("sitemap updated")

# --- registry ---
ao_path = os.path.join(ROOT, "apply_overrides.py")
ao = open(ao_path).read()
if '"overrides_p250"' not in ao:
    assert '"overrides_p249")' in ao
    ao = ao.replace('"overrides_p249")', '"overrides_p249", "overrides_p250")')
    open(ao_path, "w").write(ao)
print("registry updated")
print("DONE", slug)
