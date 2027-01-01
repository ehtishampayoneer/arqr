"""Apply positioning-rule overrides to blog POSTS at build time.

Why this file exists: blog/build.py is pushed to GitHub through the
push_files API, which cannot carry build.py's full ~150KB in one call.
Post bodies/descriptions that carry the founder's positioning rule
("AR (Augmented Reality)" wording, never "3D models" for what ARQR360
delivers) live in overrides_p1.py / overrides_p2.py instead, and this
file splices them into POSTS before build() runs. The new-post queue
(EXTRA_POSTS) also lives there. To add a post, append its dict to
EXTRA_POSTS in the next overrides part file; to fix wording, edit the
override dicts. Never edit generated blog/*/index.html by hand.
"""
import os

_HERE = os.path.dirname(os.path.abspath(__file__))
_BODY = {}
_DESC = {}
_EXTRA = []
_TITLE = {}
_LINKS = {}
for _part in ("overrides_p1", "overrides_p2", "overrides_p3", "overrides_p4", "overrides_p5", "overrides_p6", "overrides_p7", "overrides_p8", "overrides_p9", "overrides_p10", "overrides_p11", "overrides_p12", "overrides_p13", "overrides_p14", "overrides_p15", "overrides_p16", "overrides_p17", "overrides_p18", "overrides_p19", "overrides_p20", "overrides_p21", "overrides_p22", "overrides_p23", "overrides_p24", "overrides_p25", "overrides_p26", "overrides_p27", "overrides_p28", "overrides_p29", "overrides_p30", "overrides_p31", "overrides_p32", "overrides_p33", "overrides_p34", "overrides_p35", "overrides_p36", "overrides_p37", "overrides_p38", "overrides_p39", "overrides_p40", "overrides_p41", "overrides_p42", "overrides_p43", "overrides_p44", "overrides_p45", "overrides_p46", "overrides_p47", "overrides_p48", "overrides_p49", "overrides_p50", "overrides_p51", "overrides_p52", "overrides_p53", "overrides_p54", "overrides_p55", "overrides_p56", "overrides_p57", "overrides_p58", "overrides_p59", "overrides_p60", "overrides_p61", "overrides_p62", "overrides_p63", "overrides_p64", "overrides_p65", "overrides_p66", "overrides_p67", "overrides_p68", "overrides_p69", "overrides_p70", "overrides_p73", "overrides_p74", "overrides_p75", "overrides_p76", "overrides_p77", "overrides_p78", "overrides_p79", "overrides_p80", "overrides_p81", "overrides_p82", "overrides_p83", "overrides_p84", "overrides_p85", "overrides_p86", "overrides_p87", "overrides_p88", "overrides_p89", "overrides_p90", "overrides_p91", "overrides_p92", "overrides_p93", "overrides_p94", "overrides_p95", "overrides_p96", "overrides_p97", "overrides_p98", "overrides_p99", "overrides_p100", "overrides_p101", "overrides_p102", "overrides_p103", "overrides_p104", "overrides_p105", "overrides_p106", "overrides_p107", "overrides_p108", "overrides_p109", "overrides_p110", "overrides_p111", "overrides_p112", "overrides_p113", "overrides_p114", "overrides_p115", "overrides_p116", "overrides_p117", "overrides_p118", "overrides_p119", "overrides_p120", "overrides_p121", "overrides_p122", "overrides_p123", "overrides_p124", "overrides_p125", "overrides_p126", "overrides_p127", "overrides_p128", "overrides_p129", "overrides_p130", "overrides_p131", "overrides_p132", "overrides_p133", "overrides_p134", "overrides_p135", "overrides_p136", "overrides_p137", "overrides_p138", "overrides_p139", "overrides_p140", "overrides_p141", "overrides_p142", "overrides_p143", "overrides_p144", "overrides_p145", "overrides_p146", "overrides_p147", "overrides_p148", "overrides_p149", "overrides_p150", "overrides_p151", "overrides_p152", "overrides_p153", "overrides_p154", "overrides_p155", "overrides_p156", "overrides_p157", "overrides_p158", "overrides_p159", "overrides_p160", "overrides_p161", "overrides_p162", "overrides_p163", "overrides_p164", "overrides_p165", "overrides_p166", "overrides_p167", "overrides_p168", "overrides_p169", "overrides_p170", "overrides_p171", "overrides_p172", "overrides_p173", "overrides_p174", "overrides_p175", "overrides_p176", "overrides_p177", "overrides_p178", "overrides_p179", "overrides_p180", "overrides_p181", "overrides_p182", "overrides_p183", "overrides_p184", "overrides_p185", "overrides_p186", "overrides_p187", "overrides_p188", "overrides_p189", "overrides_p190", "overrides_p191", "overrides_p192", "overrides_p193", "overrides_p194", "overrides_p195", "overrides_p196", "overrides_p197", "overrides_p198", "overrides_p199", "overrides_p200", "overrides_p201", "overrides_p202", "overrides_p203", "overrides_p204", "overrides_p205", "overrides_p206", "overrides_p207", "overrides_p208", "overrides_p209", "overrides_p210", "overrides_p211", "overrides_p212", "overrides_p213", "overrides_p214", "overrides_p215", "overrides_p216", "overrides_p217", "overrides_p218", "overrides_p219", "overrides_p220", "overrides_p221", "overrides_p222", "overrides_p223", "overrides_p224", "overrides_p225", "overrides_p226", "overrides_p227", "overrides_p228", "overrides_p229", "overrides_p230", "overrides_p231", "overrides_p232", "overrides_p233", "overrides_p234", "overrides_p235", "overrides_p236", "overrides_p237", "overrides_p238", "overrides_p239", "overrides_p240", "overrides_p241", "overrides_p242", "overrides_p243", "overrides_p244", "overrides_p245", "overrides_p246", "overrides_p247", "overrides_p248", "overrides_p249", "overrides_p250", "overrides_p251", "overrides_p252", "overrides_p253", "overrides_p254", "overrides_p255", "overrides_p256", "overrides_p257", "overrides_p258", "overrides_p259", "overrides_p260", "overrides_p261", "overrides_p262", "overrides_p263"):
    _spec_path = os.path.join(_HERE, _part + ".py")
    with open(_spec_path) as _f:
        _ns = {}
        exec(compile(_f.read(), _spec_path, "exec"), _ns)
    _BODY.update(_ns["BODY_OVERRIDES"])
    _DESC.update(_ns["DESC_OVERRIDES"])
    _EXTRA.extend(_ns["EXTRA_POSTS"])
    _TITLE.update(_ns.get("TITLE_OVERRIDES", {}))
    _LINKS.update(_ns.get("LINK_INSERTS", {}))

for _p in POSTS:
    _s = _p.get("slug")
    if _s in _BODY:
        _p["body"] = _BODY[_s]
    if _s in _DESC:
        _p["description"] = _DESC[_s]
    if _s in _TITLE:
        _p["title"] = _TITLE[_s]
POSTS.extend(_EXTRA)

# LINK INSERTS (internal-link retrofit, added 2026-10-22 for the
# rugs-first SEO push): LINK_INSERTS maps a slug to ONE unique paragraph
# that is spliced into the body just before the FAQ, so it reads as part
# of the article. Guarded twice: an article that already links to the
# paragraph's target keeps its existing link, and the same paragraph is
# never inserted twice.
for _p in POSTS:
    _s = _p.get("slug")
    if _s in _LINKS:
        _para = _LINKS[_s]
        _b = _p.get("body", "")
        _href_at = _para.find('href="')
        _target = _para[_href_at + 6:_para.find('"', _href_at + 6)] if _href_at > -1 else ""
        if _para not in _b and (not _target or _target not in _b):
            _at = _b.find('<div class="faq">')
            if _at < 0:
                _at = _b.find('<h2>The cheapest way')
            if _at >= 0:
                _p["body"] = _b[:_at] + _para + "\n" + _b[_at:]
            else:
                _p["body"] = _b + "\n" + _para

# BLOG SITEMAP (added 2026-10-22): robots.txt has pointed at
# /blog/sitemap.xml since the site launched, but nothing ever generated
# it and the URL 404'd. Regenerate it on every build from the final
# POSTS list so it can never drift from the published articles again.
try:
    import datetime as _dt
    def _iso_date(_dstr):
        try:
            return _dt.datetime.strptime(_dstr, "%B %d, %Y").date().isoformat()
        except Exception:
            return _dt.date.today().isoformat()
    _sm = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
           '  <url>\n    <loc>https://arqr360.com/blog</loc>\n    <lastmod>'
           + _dt.date.today().isoformat() + '</lastmod>\n    <priority>0.8</priority>\n  </url>']
    for _p in POSTS:
        _sm.append('  <url>\n    <loc>https://arqr360.com/blog/' + _p["slug"]
                   + '</loc>\n    <lastmod>' + _iso_date(_p.get("date", ""))
                   + '</lastmod>\n    <priority>0.6</priority>\n  </url>')
    _sm.append('</urlset>')
    with open(os.path.join(_HERE, "sitemap.xml"), "w") as _f:
        _f.write("\n".join(_sm) + "\n")
except Exception:
    pass

# BLOG-IMAGES RULE (founder order 2026-10-07): every article carries images.
# build.py is too large to push via the API, so the figure CSS is injected
# here into the article TEMPLATE at build time.
_IMG_CSS = ".postimg{{margin:34px 0}}.postimg img{{width:100%;height:auto;border-radius:14px;border:1px solid var(--line);display:block}}.postimg figcaption{{font-size:14px;color:var(--soft);margin-top:10px;text-align:center}}"
try:
    if "TEMPLATE" in dir() and "</style>" in TEMPLATE and "postimg" not in TEMPLATE:
        TEMPLATE = TEMPLATE.replace("</style>", _IMG_CSS + "</style>", 1)
except NameError:
    pass
