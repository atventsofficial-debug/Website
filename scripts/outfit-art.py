# Garment pictures for the try-on catalog (js/outfits.js): one flat-lay SVG per item, drawn from
# scripts/outfit-art.json. Run: python3 scripts/outfit-art.py <svg-dir> scripts/outfit-art.json, then
# render each SVG to 800px in a headless browser and save assets/outfit/<id>.jpg at 640px; the
# same SVG without its background goes to assets/outfit/cut/ for the preview without AI.
import json, os, sys
out = sys.argv[1]; os.makedirs(out, exist_ok=True)

def shade(hexc, f):
    h = hexc.lstrip('#'); r, g, b = int(h[0:2],16), int(h[2:4],16), int(h[4:6],16)
    if f < 0: r, g, b = [int(c*(1+f)) for c in (r,g,b)]
    else: r, g, b = [int(c+(255-c)*f) for c in (r,g,b)]
    return '#%02x%02x%02x' % (r,g,b)

def svg(body, c, extra_defs=''):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="800" height="800">
<defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{shade(c,.14)}"/><stop offset=".55" stop-color="{c}"/><stop offset="1" stop-color="{shade(c,-.22)}"/></linearGradient>
<linearGradient id="side" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".16"/><stop offset=".18" stop-color="#000" stop-opacity="0"/><stop offset=".82" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient>
<filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#000" flood-opacity=".18"/></filter>
<pattern id="rib" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="2" height="4" fill="#000" opacity=".12"/></pattern>
{extra_defs}
</defs>
<rect width="400" height="400" fill="#f3f1ee"/>
<g filter="url(#sh)">{body}</g>
</svg>'''

S = 'stroke="#000" stroke-opacity=".18" stroke-width="1.4" fill="none"'
D = 'stroke="#000" stroke-opacity=".22" stroke-width="1.2" stroke-dasharray="3 3" fill="none"'

TEE = 'M150 70 Q200 96 250 70 L318 98 L352 168 L304 186 L290 160 L292 338 Q200 350 108 338 L110 160 L96 186 L48 168 L82 98 Z'
def tee(c, print_='', crop=False, long=False):
    p = TEE
    if crop: p = 'M150 70 Q200 96 250 70 L318 98 L352 168 L304 186 L290 160 L292 262 Q200 272 108 262 L110 160 L96 186 L48 168 L82 98 Z'
    if long: p = 'M150 70 Q200 96 250 70 L318 98 L372 300 L334 312 L290 170 L292 338 Q200 350 108 338 L110 170 L66 312 L28 300 L82 98 Z'
    hem = 262 if crop else 338
    b = f'<path d="{p}" fill="url(#g)"/><path d="{p}" fill="url(#side)"/>'
    b += f'<path d="M150 70 Q200 112 250 70" stroke="{shade(c,-.3)}" stroke-width="7" fill="none"/>'
    b += f'<path d="M112 {hem-10} Q200 {hem+2} 290 {hem-10}" {D}/>'
    if not long: b += f'<path d="M82 98 L110 160 M318 98 L290 160" {S}/>'
    b += print_
    return b

def hoodie(c, print_='', zip_=False):
    p = 'M146 78 Q200 100 254 78 L322 104 L374 302 L336 314 L292 178 L294 330 L300 352 Q200 364 100 352 L106 330 L108 178 L64 314 L26 302 L78 104 Z'
    b = f'<path d="{p}" fill="url(#g)"/><path d="{p}" fill="url(#side)"/>'
    b += f'<path d="M146 78 Q150 30 200 26 Q250 30 254 78 Q228 112 200 114 Q172 112 146 78 Z" fill="{shade(c,-.12)}"/>'
    b += f'<path d="M164 80 Q200 104 236 80 Q232 50 200 46 Q168 50 164 80 Z" fill="{shade(c,-.38)}"/>'
    b += f'<path d="M188 106 L184 168 M212 106 L216 168" stroke="{shade(c,.5)}" stroke-width="3" stroke-linecap="round"/>'
    if zip_: b += f'<path d="M200 114 L200 354" stroke="{shade(c,-.45)}" stroke-width="3"/><path d="M200 114 L200 354" stroke="#ddd" stroke-width="1" stroke-dasharray="2 2"/>'
    else: b += f'<path d="M140 250 L260 250 L276 316 L124 316 Z" fill="{shade(c,-.06)}" stroke="#000" stroke-opacity=".14"/>'
    b += f'<rect x="100" y="330" width="200" height="24" fill="url(#rib)"/>'
    b += print_
    return b

def jacket(c, kind='bomber', print_=''):
    p = 'M140 70 L200 92 L260 70 L326 100 L376 300 L336 312 L294 180 L296 344 Q200 356 104 344 L106 180 L64 312 L24 300 L74 100 Z'
    b = f'<path d="{p}" fill="url(#g)"/><path d="{p}" fill="url(#side)"/>'
    if kind == 'bomber':
        b += f'<path d="M140 70 Q200 104 260 70 L252 60 Q200 88 148 60 Z" fill="{shade(c,-.35)}"/>'
        b += f'<rect x="104" y="326" width="192" height="22" fill="{shade(c,-.35)}"/><rect x="104" y="326" width="192" height="22" fill="url(#rib)"/>'
        b += f'<path d="M24 300 L64 312 L60 326 L20 314 Z M376 300 L336 312 L340 326 L380 314 Z" fill="{shade(c,-.35)}"/>'
        b += f'<path d="M200 92 L200 348" stroke="#c9c9c9" stroke-width="3"/><path d="M128 220 L156 214 M272 220 L244 214" {S}/>'
    elif kind == 'denim':
        b += f'<path d="M140 70 L200 92 L176 150 L150 100 Z M260 70 L200 92 L224 150 L250 100 Z" fill="{shade(c,-.15)}" stroke="#000" stroke-opacity=".2"/>'
        b += f'<path d="M200 92 L200 348" stroke="{shade(c,-.35)}" stroke-width="2"/>'
        for y in (130,170,210,250,290,330): b += f'<circle cx="208" cy="{y}" r="4" fill="#c79a4b"/>'
        b += f'<path d="M126 150 L176 150 L176 196 L126 196 Z M224 150 L274 150 L274 196 L224 196 Z" fill="none" stroke="#e0a44a" stroke-width="1.6" stroke-dasharray="4 3"/>'
        b += f'<path d="M106 300 L294 300" stroke="#e0a44a" stroke-width="1.6" stroke-dasharray="4 3"/>'
    elif kind == 'wind':
        b += f'<path d="M140 70 Q200 40 260 70 L250 84 Q200 64 150 84 Z" fill="{shade(c,-.2)}"/>'
        b += f'<path d="M106 200 L294 200 L294 236 L106 236 Z" fill="{shade(c,-.25)}" opacity=".85"/>'
        b += f'<path d="M200 70 L200 348" stroke="{shade(c,-.5)}" stroke-width="3"/>'
        b += f'<path d="M132 270 L170 266 M268 270 L230 266" {S}/>'
    elif kind == 'cardigan':
        p2 = 'M150 70 L200 150 L250 70 L318 98 L360 290 L324 300 L290 170 L292 300 Q200 310 108 300 L110 170 L76 300 L40 290 L82 98 Z'
        b = f'<path d="{p2}" fill="url(#g)"/><path d="{p2}" fill="url(#side)"/><path d="{p2}" fill="url(#rib)" opacity=".5"/>'
        b += f'<path d="M150 70 L200 150 L250 70" stroke="{shade(c,-.3)}" stroke-width="8" fill="none"/>'
        b += f'<path d="M200 150 L200 304" stroke="{shade(c,-.3)}" stroke-width="8"/>'
        for y in (172,206,240,274): b += f'<circle cx="200" cy="{y}" r="5" fill="#f5efe4" stroke="#000" stroke-opacity=".3"/>'
        b += f'<rect x="108" y="286" width="184" height="18" fill="url(#rib)"/>'
    b += print_
    return b

def cap(c, bill=None):
    # Three-quarter view: the crown on the left, the bill reaching out to the right.
    bill = bill or shade(c, -.18)
    return (f'<path d="M190 256 Q318 236 366 262 Q378 276 356 286 Q300 302 190 290 Z" fill="{shade(bill,-.25)}"/>'
            f'<path d="M186 248 Q316 226 362 254 Q372 268 352 276 Q298 292 186 282 Z" fill="{bill}"/>'
            f'<path d="M236 258 Q310 246 350 264" {D}/>'
            f'<path d="M62 262 Q56 132 172 112 Q276 104 296 214 Q300 246 290 262 Q180 286 62 262 Z" fill="url(#g)"/>'
            f'<path d="M62 262 Q56 132 172 112 Q276 104 296 214 Q300 246 290 262 Q180 286 62 262 Z" fill="url(#side)"/>'
            f'<path d="M172 112 Q196 190 190 272 M118 128 Q100 190 108 268 M236 126 Q262 180 258 266" {S}/>'
            f'<ellipse cx="174" cy="113" rx="9" ry="5" fill="{shade(c,-.25)}"/>'
            f'<path d="M64 250 Q178 274 292 250" stroke="#000" stroke-opacity=".25" stroke-width="2" fill="none"/>')

def bucket(c):
    return (f'<path d="M120 220 Q124 120 200 116 Q276 120 280 220 Z" fill="url(#g)"/>'
            f'<path d="M120 220 Q124 120 200 116 Q276 120 280 220 Z" fill="url(#side)"/>'
            f'<path d="M126 196 Q200 186 274 196" {D}/>'
            f'<path d="M120 216 Q200 200 280 216 L330 266 Q200 300 70 266 Z" fill="{shade(c,-.1)}"/>'
            f'<path d="M86 262 Q200 290 314 262" {D}/>')

def beanie(c):
    return (f'<path d="M110 250 Q104 120 200 108 Q296 120 290 250 Z" fill="url(#g)"/><path d="M110 250 Q104 120 200 108 Q296 120 290 250 Z" fill="url(#rib)"/>'
            f'<rect x="102" y="232" width="196" height="58" rx="10" fill="{shade(c,-.15)}"/><rect x="102" y="232" width="196" height="58" rx="10" fill="url(#rib)"/>')

def beret(c):
    return (f'<ellipse cx="200" cy="200" rx="140" ry="72" fill="url(#g)"/><ellipse cx="200" cy="200" rx="140" ry="72" fill="url(#side)"/>'
            f'<path d="M110 250 Q200 280 290 250 L286 266 Q200 296 114 266 Z" fill="{shade(c,-.3)}"/><path d="M198 128 L204 112" stroke="{shade(c,-.3)}" stroke-width="6" stroke-linecap="round"/>')

def tank(c):
    p = 'M150 64 Q200 120 250 64 L262 64 Q262 120 292 150 L294 300 Q200 312 106 300 L108 150 Q138 120 138 64 Z'
    return f'<path d="{p}" fill="url(#g)"/><path d="{p}" fill="url(#rib)" opacity=".7"/><path d="{p}" fill="url(#side)"/>'

def blouse(c):
    p = 'M156 70 Q200 98 244 70 L300 92 Q362 120 350 186 Q318 204 296 176 L292 320 Q200 334 108 320 L104 176 Q82 204 50 186 Q38 120 100 92 Z'
    b = f'<path d="{p}" fill="url(#g)"/><path d="{p}" fill="url(#side)"/>'
    b += f'<path d="M156 70 Q200 106 244 70" stroke="{shade(c,-.2)}" stroke-width="5" fill="none"/>'
    b += f'<path d="M110 200 Q200 214 290 200" stroke="#000" stroke-opacity=".15" stroke-width="2" fill="none"/>'
    b += f'<path d="M120 210 L112 320 M160 214 L156 326 M200 216 L200 328 M240 214 L244 326 M280 210 L288 320" stroke="#000" stroke-opacity=".08" stroke-width="2"/>'
    return b

def jersey(c, c2):
    b = tee(c)
    b += f'<path d="M82 98 L48 168 L96 186 Z" fill="{c2}" opacity=".9"/><path d="M318 98 L352 168 L304 186 Z" fill="{c2}" opacity=".9"/>'
    b += f'<path d="M150 70 Q200 96 250 70 L236 72 L200 120 L164 72 Z" fill="{c2}"/>'
    b += f'<text x="200" y="240" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="78" fill="{c2}">10</text>'
    return b

def band(txt, c='#151515', ink='#f4b173'):
    pr = (f'<circle cx="200" cy="196" r="54" fill="none" stroke="{ink}" stroke-width="5"/>'
          f'<path d="M168 214 L200 150 L232 214 Z" fill="{ink}"/>'
          f'<text x="200" y="282" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="26" letter-spacing="3" fill="{ink}">{txt}</text>')
    return tee(c, pr)

ITEMS = json.load(open(sys.argv[2]))
for it in ITEMS:
    f = it['draw']; c = it['color']
    body = eval(f)
    open(os.path.join(out, it['id'] + '.svg'), 'w').write(svg(body, c))
print(len(ITEMS))
