"""ARQR360's own prices in blog pages (changed 24 Dec 2026).

build.py runs every page through fix() before writing it, so the older article
sources, which still say $249 setup and $29 a month with no product cap, can
never put the old prices back. Hand-made pages: python blog/price_update.py
"""
import glob, os, re

FLAT = re.compile(r'rug|carpet|kilim|wall-art|painting|canvas-|tile|tapestry')
A, B = '$19 one-time setup', '$19 a month'
PLANS = 'Bigger plans are $29 a month for 25 products and $49 for 50.'

def fix(s, slug):
    if '$249' not in s and '$29' not in s and 'product cap' not in s and 'Your whole catalogue' not in s:
        return s
    cap = ' for 10 products' if slug == 'blog' or FLAT.search(slug) else \
          ' for 10 flat products such as rugs and wall art, with furniture and other shaped pieces quoted first'
    # whole sentences that promised unlimited products
    s = re.sub(r'A store that adds twenty new (rugs|plates) in a season pays the same \$29\.', PLANS, s)
    s = re.sub(r', so a store that lists ten lamps in January and forty by spring pays the same \$29\.', '. ' + PLANS, s)
    s = re.sub(r"There is no minimum and no product cap, so a shop with five pieces pays the same \$29 a month as a shop with five hundred\.", PLANS, s)
    s = s.replace('With ARQR360, $597 in total: $249 one-time setup plus $29 a month for twelve months', 'With ARQR360, $247 in total' + cap + ': $19 one-time setup plus $19 a month for twelve months')
    # the price line itself
    s = re.sub(r'\$249 (one[- ]time )?setup(, paid once)?,? ?(and|plus|\+)? ?\$29(/month| (?:a|per) month)( for 10 products)?',
               lambda m: A + (' and ' if m.group(3) in ('and', 'plus') else ' + ' if m.group(3) == '+' else ', ') + B + cap, s)
    s = re.sub(r'\$249 once(,| and) \$29 a month', lambda m: '$19 once' + m.group(1) + ' ' + B + cap, s)
    s = s.replace('$249 plus $29 a month', '$19 plus $19 a month' + cap)
    # first-year sums: 19 + 12 x 19 = 247, later years 228
    s = re.sub(r'\$249\b', '$19', s); s = s.replace('$597', '$247').replace('$348', '$228')
    s = re.sub(r'\$29(?=/month| a month| per month|, which is|, the| is \$247)(?! a month for 25)', '$19', s)
    s = s.replace('the monthly fee is $29.', 'the monthly fee is $19.').replace('The monthly is $29.', 'The monthly is $19.')
    # plans now have a product limit, so nothing may say there is none
    N = r'[Nn]o (?:per-)?product caps?'
    s = re.sub(r'There is no product cap, no per[- ]view fee', 'There is no per-view fee', s)
    s = re.sub(r'(?<=[.>] )No (?:per-)?product caps?, no', 'No', s); s = re.sub(r'(?<=>)No (?:per-)?product caps?, no', 'No', s)
    s = re.sub(r'(?<=")No product caps?, no', 'No', s)
    s = re.sub(r'(?<=[.>] )No product cap\.', PLANS, s)
    s = re.sub(r', there is no product cap, and there is no per[- ]view fee', ', and there is no per-view fee', s)
    s = re.sub(r', (?:with )?no product cap and no per[- ]view fee', ', with no per-view fee', s)
    s = re.sub(r' with no product cap and no per[- ]view fee', ' with no per-view fee', s)
    s = re.sub(r'no per[- ]view fee(s?) and no product cap', r'no per-view fee\1', s)
    s = re.sub(r'no per[- ]view fee(s?), no product cap', r'no per-view fee\1', s)
    s = re.sub(r'(No per-(?:view|product) fees),? and no product cap', r'\1', s)
    s = re.sub(r'(No per-view fees), no product cap', r'\1', s)
    s = re.sub(r', no product cap, no per', ', no per', s)
    s = s.replace('with view production included and no product cap', 'with view production included')
    s = s.replace('Your whole catalogue. ARQR360 does not charge per model.', ('Ten. ' + PLANS) if FLAT.search(slug) else 'Shoes and other shaped pieces are quoted for your range first.')
    s = s.replace('Your whole catalogue gets', 'Your catalogue gets')
    s = s.replace(' with no product cap and models included', ', with models included').replace('no product cap and flat pricing', 'flat, public pricing')
    return s

if __name__ == '__main__':
    here = os.path.dirname(os.path.abspath(__file__)); n = 0
    for f in glob.glob(os.path.join(here, '*', 'index.html')) + [os.path.join(here, 'index.html')]:
        old = open(f, encoding='utf-8', newline='').read()
        new = fix(old, os.path.basename(os.path.dirname(f)))
        if new != old:
            open(f, 'w', encoding='utf-8', newline='').write(new); n += 1
    print(n, 'pages updated')
