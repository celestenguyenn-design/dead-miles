"""Dead Miles - build the painted character creator's parts (next/img/doll/*.webp + next/doll.json) from the owner's
ChatGPT pictures in this folder (hair/, tops/, bottoms/). Run from the repo root:  python3 mockups/ui/creator/build.py
Every picture is an edit of the same Runner, so they line up after a small shift (found by matching a part of the
figure that the edit did not touch). Each part is split into panels the game tints separately:
  fixed (outlines, eyes, straps - drawn as is), skin (grey, x skin colour), paint (grey, x hair / top / bottoms colour).
Panels sit side by side in one webp per part; the base body has two paint panels (the tank top and the leggings)."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

SRC = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(SRC, '..', '..', '..'))
OUT = os.path.join(ROOT, 'next', 'img', 'doll')
NECK, SCALE = 712, 0.5

def load(rel): return np.asarray(Image.open(os.path.join(SRC, rel)).convert('RGB')).astype(float)
BALD = load('hair/bald.webp'); H, W = BALD.shape[:2]

def fit(a):   # pad / crop to the bald picture's size
    out = np.full((H, W, 3), 255.0); h, w = min(H, a.shape[0]), min(W, a.shape[1]); out[:h, :w] = a[:h, :w]; return out
OFFS_F = os.path.join(SRC, 'offsets.json'); OFFS = json.load(open(OFFS_F)) if os.path.exists(OFFS_F) else {}
def register(a, ref, region, r=14, key=None):
    a = fit(a)
    if key and key in OFFS: dx, dy, e = OFFS[key]; return np.roll(np.roll(a, dy, 0), dx, 1), e
    g, rg = a.mean(2), ref.mean(2)[region]; best = None
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            e = np.abs(np.roll(np.roll(g, dy, 0), dx, 1)[region] - rg).mean()
            if best is None or e < best[0]: best = (e, dx, dy)
    e, dx, dy = best
    if key: OFFS[key] = [int(dx), int(dy), float(e)]
    return np.roll(np.roll(a, dy, 0), dx, 1), e
ROWS = np.arange(H)[:, None]
def fg(a):
    I = Image.fromarray(a.astype('uint8')); w, h = I.size; M = I.copy()
    for p in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]: ImageDraw.floodfill(M, p, (255, 0, 255), thresh=30)
    m = np.asarray(M); bg = (m[..., 0] == 255) & (m[..., 1] == 0) & (m[..., 2] == 255)
    # 0.80 (owner: "a white background in between the legs"): background the flood fill can't reach - closed in by the
    # legs and the feet, or an arm and the body - is still background. Small white bits (eye whites, highlights) stay.
    white = (a.min(2) > 232) & ~bg & (ROWS > NECK); lab, n = ndimage.label(white)
    if n: sz = ndimage.sum(white, lab, range(1, n + 1)); bg |= np.isin(lab, 1 + np.where(sz > 250)[0])
    return ~bg
def hsv(a):
    a = a / 255.; mx = a.max(2); mn = a.min(2); d = mx - mn + 1e-6; r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    return h, d / (mx + 1e-6), mx
SK = np.median(BALD[620:660, 440:520].reshape(-1, 3), 0); NSK = SK / SK.sum()
def isskin(a):
    h, s, v = hsv(a)
    # measured: lit skin s .41 v 1.0, shaded skin s .45+ v .6+, blush h .04-.06 s .47-.64; the grey clothes s .2-.37
    return (((h > .025) & (h < .1)) | (h > .97)) & (s > .39) & (s < .8) & (v > .62) & ~EYE
EYE = np.zeros((H, W), bool); Y, X = np.ogrid[:H, :W]
for cx, cy in [(383, 575), (581, 575)]: EYE |= ((Y - cy) / 44.) ** 2 + ((X - cx) / 48.) ** 2 <= 1
def clean(m, minsz=1500, close=8):
    m = ndimage.binary_opening(m, iterations=2); lab, n = ndimage.label(m)
    if n == 0: return m
    sz = ndimage.sum(m, lab, range(1, n + 1)); m = np.isin(lab, 1 + np.where(sz > minsz)[0])
    return ndimage.binary_fill_holes(ndimage.binary_closing(m, iterations=close))

ROWS = np.arange(H)[:, None]
LEGS = (slice(1180, 1600), slice(320, 640)); TORSO = (slice(760, 1060), slice(300, 660))
def kind_masks(a, alpha, paint_fn, skin=None):
    """split a layer into fixed / skin / paint by colour"""
    h, s, v = hsv(a); skin = (isskin(a) if skin is None else skin) & alpha; paint = paint_fn(a, h, s, v) & ~skin & alpha
    return alpha & ~skin & ~paint, skin, paint
# the backpack straps (red-brown), the drinking tube (blue), the wrist bandage and the watch stay as drawn;
# everything else on a piece of clothing takes its colour - dirt and outlines become darker shading
STRAPX = (slice(None), slice(None))
def accessory(a, h, s, v):
    strap = (s > .3) & ((h < .045) | (h > .9)) & (v > .25) & (v < .8)
    tube = (h > .5) & (h < .7) & (s > .25)
    band = (s < .14) & (v > .86) & (ROWS > 1060)
    return strap | tube | band
def cloth(a, h, s, v): return ~accessory(a, h, s, v) & ~EYE
def hairp(a, h, s, v): return (h < .11) & (s > .3) & (v > .1) & (v < .92) & ~EYE
def legg(a, h, s, v): return ~accessory(a, h, s, v)
def grey(a, m, mid=.82):   # normalise the painted shading so the middle of the part sits at `mid`
    L = a.mean(2) / 255.; med = np.median(L[m]) if m.any() else .7
    return np.clip(L / max(med, .05) * mid, 0, 1)
MID = {'skin': .97, 'eye': .9}   # 0.80 (owner: "the skin colours are too dull and dark"): skin keeps its full brightness

parts, files = {}, {}
def save(name, a, alpha_soft, panels):
    """panels: list of (role, mask). Crops to the shared box, scales, packs side by side."""
    core = ndimage.binary_erosion(alpha_soft > .5, iterations=2); whiteish = (a.min(2) > 200)
    alpha_soft = alpha_soft * (core | ~whiteish)
    imgs = []
    for role, m in panels:
        al = (np.asarray(Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.9))).astype(float) / 255.) * alpha_soft
        if role == 'fixed': rgb = a
        else: g = grey(a, m, MID.get(role, .82)) * 255; rgb = np.dstack([g, g, g])
        im = np.dstack([rgb, al * 255]).astype('uint8')
        imgs.append(Image.fromarray(im).crop(BOX))
    w, h = imgs[0].size; sw, sh = round(w * SCALE), round(h * SCALE)
    sheet = Image.new('RGBA', (sw * len(imgs), sh), (0, 0, 0, 0))
    for i, im in enumerate(imgs): sheet.paste(im.resize((sw, sh), Image.LANCZOS), (i * sw, 0))
    sheet.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=85, method=6)
    files[name] = [r for r, _ in panels]

os.makedirs(OUT, exist_ok=True)
BOX = (130, 150, 800, 1640)   # x0, y0, x1, y1 - room for the tallest hair, down to the feet

# ---- the base body: the tank-top picture below the neck (tank = top colour, leggings = bottoms colour)
TANK, _ = register(load('tops/tank.webp'), BALD, LEGS, key='tops/tank')
fT = fg(TANK); al = (fT & (ROWS >= NECK - 6)).astype(float)
h_, s_, v_ = hsv(TANK); skin = isskin(TANK) & fT
shoes = ROWS > 1440
leg = legg(TANK, h_, s_, v_) & fT & (ROWS > 1040) & ~skin & ~shoes
tank = cloth(TANK, h_, s_, v_) & fT & (ROWS <= 1040) & (ROWS > NECK) & ~skin
fixed = fT & ~skin & ~leg & ~tank
save('body', TANK, al, [('fixed', fixed), ('skin', skin), ('top', tank), ('bot', leg)])

# ---- hair: the whole head from each picture (so no bald scalp shows), plus long hair below the neck
HAIRS = ['bald', 'buzz', 'spiky', 'curlymop', 'bob', 'sidebangs', 'longstraight', 'wavy', 'ponytail', 'spacebuns', 'pigtails', 'braids', 'afro']
for n in HAIRS:
    a, e = register(load('hair/' + n + '.webp'), BALD, LEGS, key='hair/' + n) if n != 'bald' else (BALD.copy(), 0)
    d = np.abs(a - BALD).sum(2); h_, s_, v_ = hsv(a)
    below = clean((d > 70) & hairp(a, h_, s_, v_) & (ROWS >= NECK - 20), 800, 6)
    below = below | (ndimage.binary_dilation(below, iterations=5) & (d > 50))
    m = (fg(a) & (ROWS < NECK)) | below
    hairm = (clean((d > 55) & hairp(a, h_, s_, v_), 300, 4) | below) & ~EYE if n != 'bald' else np.zeros_like(m)
    f, sk, p = kind_masks(a, m, lambda *_: hairm, isskin(a) & ~hairm)
    # 0.80: the irises get their own panel (eye colour): the coloured part of each eye, not the white or the pupil's shine
    iris = EYE & m & (s_ > .3) & (v_ > .12) & (v_ < .9) & ~hairm; f = f & ~iris; sk = sk & ~iris
    save('hair_' + n, a, m.astype(float), [('fixed', f), ('skin', sk), ('hair', p), ('eye', iris)])
    print('hair', n, 'err %.1f' % e)

# ---- tops: what differs from the tank top, neck to hips
TOPS = ['tank', 'longsleeve', 'shirt', 'hoodie', 'sweater', 'track', 'bomber', 'puffer']
REG = {}
for n in TOPS:
    a, e = register(load('tops/' + n + '.webp'), BALD, LEGS, key='tops/' + n); REG[n] = a
    if n == 'tank': continue
    # 0.81.7: no top reaches below the hips (they bled dark stains onto the legs); the hood may rise behind the head
    d = np.abs(a - TANK).sum(2); m = clean((d > 60) & (ROWS >= NECK - 10) & (ROWS < 1100))
    m = ndimage.binary_dilation(m, iterations=2) & fg(a)
    f, sk, p = kind_masks(a, m, cloth)
    save('top_' + n, a, m.astype(float), [('fixed', f), ('skin', sk), ('top', p)])
    print('top', n, 'err %.1f' % e)

# ---- bottoms: edits of the bomber picture - what differs from it below the jacket
BOTS = ['leggings', 'shorts', 'cargo', 'pleated', 'kneeskirt', 'jeans', 'joggers']
for n in BOTS:
    if n == 'leggings': continue
    a, e = register(load('bottoms/' + n + '.webp'), REG['bomber'], TORSO, key='bottoms/' + n)
    d = np.abs(a - REG['bomber']).sum(2); m = clean((d > 60) & (ROWS >= 1020))
    m = ndimage.binary_dilation(m, iterations=2) & fg(a)
    f, sk, p = kind_masks(a, m, cloth)
    save('bot_' + n, a, m.astype(float), [('fixed', f), ('skin', sk), ('bot', p)])
    print('bottom', n, 'err %.1f' % e)

# ---- wardrobe pieces (0.81.3): cos/<key>.webp, each an edit of the bald Runner wearing exactly that item, in its own
# colours. The layer is what differs from the bald Runner (hats / face items / neck items / back items) or, for an
# outfit, what differs below the neck (it replaces the top). Kept in its own colours: fixed + skin panels only.
COS = []
cdir = os.path.join(SRC, 'cos')
for fn in sorted(os.listdir(cdir)) if os.path.isdir(cdir) else []:
    k = fn.rsplit('.', 1)[0]
    if not fn.endswith(('.webp', '.png', '.jpg')): continue
    a, e = register(load('cos/' + fn), BALD, LEGS, key='cos/' + k)
    d = np.abs(a - BALD).sum(2); m = clean((d > 60), 600, 6)
    m = ndimage.binary_dilation(m, iterations=2) & fg(a)
    sk = isskin(a) & m & ~EYE
    save('cos_' + k, a, m.astype(float), [('fixed', m & ~sk), ('skin', sk)])
    COS.append(k); print('wardrobe', k, 'err %.1f' % e)

# figure metrics for drawing it like a SpriteCook picture: bald head top and feet, in the cropped / scaled frame
fb = fg(BALD); ys = np.where(fb.any(1))[0]
meta = {'v': 1, 'w': round((BOX[2] - BOX[0]) * SCALE), 'h': round((BOX[3] - BOX[1]) * SCALE), 'top': round((ys.min() - BOX[1]) * SCALE),
        'feet': round((ys.max() - BOX[1]) * SCALE), 'hair': HAIRS, 'tops': TOPS, 'bottoms': BOTS, 'cos': COS, 'files': files}
json.dump(meta, open(os.path.join(ROOT, 'next', 'img', 'doll', 'doll.json'), 'w'))
json.dump(OFFS, open(OFFS_F, 'w'), indent=0)
print('done', meta['w'], meta['h'], meta['top'], meta['feet'])
