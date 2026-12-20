#!/usr/bin/env python3
"""2026-12-20 08:46 run (p246) hand builder. Generates the article
page from the p245 page skeleton, prepends the index card, appends
the sitemap URL and registers overrides_p246 in apply_overrides.py.
Idempotent: skips index/sitemap/registry edits already present."""
import html, os, re, sys
ROOT = "/home/hatch/workspace/arqr-code"
BLOG = os.path.join(ROOT, "blog")
sys.path.insert(0, BLOG)
from overrides_p246 import EXTRA_POSTS
post = EXTRA_POSTS[0]
slug, title, date, desc, body = (post["slug"], post["title"], post["date"],
                                 post["description"], post["body"])
OLD = "how-australian-decor-stores-help-shoppers-choose-right-mirror-size-ar"
skel = open(os.path.join(BLOG, OLD, "index.html"), encoding="utf-8").read()
head, rest = skel.split("<article>", 1)
_, tail = rest.split('<div class="cta">', 1)
# head: swap title, description (escaped), date, slug
old_title = re.search(r"<title>(.*?) \| ARQR360 Blog</title>", head).group(1)
head = head.replace(old_title, html.escape(title))
old_desc = re.search(r'<meta name="description" content="(.*?)">', head).group(1)
head = head.replace(old_desc, html.escape(desc, quote=True))
head = head.replace("December 19, 2026", date).replace(OLD, slug)
page = (head + "<article>\n"
        f'<div class="date">{date}</div>\n<h1>{html.escape(title)}</h1>\n'
        + body + '\n\n<div class="cta">' + tail)
out = os.path.join(BLOG, slug, "index.html")
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, "w", encoding="utf-8").write(page)
print("page", out, len(page))

# index card: prepend after the sub paragraph
idx_path = os.path.join(BLOG, "index.html")
idx = open(idx_path, encoding="utf-8").read()
if f'href="/blog/{slug}"' not in idx:
    card = (f'<a class="card" href="/blog/{slug}"><h2>{html.escape(title)}</h2>'
            f'<p>{html.escape(desc)}</p>'
            f'<span class="date">{date}</span></a>\n')
    anchor = '<p class="sub">Practical answers from ARQR360.</p>\n'
    assert anchor in idx
    idx = idx.replace(anchor, anchor + card, 1)
    open(idx_path, "w", encoding="utf-8").write(idx)
    print("index card added")
else:
    print("index card already present")

# sitemap: append before </urlset>
sm_path = os.path.join(BLOG, "sitemap.xml")
sm = open(sm_path, encoding="utf-8").read()
if f"https://arqr360.com/blog/{slug}" not in sm:
    entry = ("  <url>\n    <loc>https://arqr360.com/blog/" + slug + "</loc>\n"
             "    <lastmod>2026-12-20</lastmod>\n"
             "    <priority>0.6</priority>\n  </url>\n")
    assert sm.rstrip().endswith("</urlset>")
    sm = sm.replace("</urlset>", entry + "</urlset>", 1)
    open(sm_path, "w", encoding="utf-8").write(sm)
    print("sitemap entry added")
else:
    print("sitemap entry already present")

# registry: add overrides_p246 after overrides_p245
reg_path = os.path.join(BLOG, "apply_overrides.py")
reg = open(reg_path, encoding="utf-8").read()
if '"overrides_p246"' not in reg:
    assert '"overrides_p245")' in reg
    reg = reg.replace('"overrides_p245")', '"overrides_p245", "overrides_p246")', 1)
    open(reg_path, "w", encoding="utf-8").write(reg)
    print("registry updated")
else:
    print("registry already updated")
