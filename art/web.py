"""Turns the renders and the two photos into what the site serves: python art/web.py <renders> <photos> public/art [names]"""
import sys, os
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageChops, ImageDraw, ImageFilter
Image.MAX_IMAGE_PIXELS = None
r, p, out = sys.argv[1:4]
only = sys.argv[4:]
W, H = 5184, 3456

def save(im, n, q): im.save(f'{out}/{n}.webp', quality=q, method=5)
def plate(n):
    im = Image.open(f'{r}/{n}.png').convert('RGBA'); save(im, n, 80)
    # the same plate, far off: air between us and it, the way the mountains in the photo look
    air = Image.new('RGB', im.size, (124, 142, 160)); m = Image.blend(im.convert('RGB'), air, .72).convert('RGBA'); m.putalpha(im.getchannel('A')); save(m, 'mist-' + n, 78)
def thing(n, w):
    im = Image.open(f'{r}/{n}.png').convert('RGBA'); im = im.crop(im.getbbox())
    if n == 'open-book': im = light(im, (1.22, 1.2, 1.16))
    save(im.resize((w, round(im.height * w / im.width)), Image.LANCZOS), n, 84)
def light(im, k=(1.22, 1.21, 1.18)):   # paper in morning light
    a = im.getchannel('A'); im = Image.merge('RGB', [c.point(lambda v, m=m: min(255, int(v * m))) for c, m in zip(im.convert('RGB').split(), k)]).convert('RGBA'); im.putalpha(a); return im
def whole(n, q=84): save(Image.open(f'{r}/{n}.png').convert('RGBA'), n, q)   # keeps its frame, because the page lays these on each other by that frame
def envelope():
    """The closed envelope, and the parts it opens in. The lining is our own mountain."""
    o = {n: light(Image.open(f'{r}/env-{n}.png').convert('RGBA')) for n in ('back', 'pocket', 'flap', 'shut')}
    box = o['shut'].getbbox(); w, k = 1000, 1000 / (box[2] - box[0]); h = round((box[3] - box[1]) * k)
    o = {n: im.crop(box).resize((w, h), Image.LANCZOS) for n, im in o.items()}
    fh = o['flap'].getbbox()[3]; flap = o['flap'].crop((0, 0, w, fh)); print('flap', fh / h, 'envelope', h / w)
    save(o['shut'], 'envelope', 86); save(o['pocket'], 'env-pocket', 86); save(flap, 'env-flap', 86)
    # Opened: the flap points up, the lining runs from its tip down into the pocket, with a rim of bare paper.
    up = flap.transpose(Image.FLIP_TOP_BOTTOM); paper = Image.new('RGBA', (w, fh + h)); paper.paste(up, (0, 0)); paper.paste(o['back'], (0, fh))
    a = paper.getchannel('A').point(lambda v: 255 if v > 128 else 0); ImageDraw.Draw(a).rectangle((0, fh - 6, w, fh + 6), fill=255); pad = Image.new('L', (w + 80, fh + h + 80)); pad.paste(a, (40, 40)); rim = pad.filter(ImageFilter.MinFilter(49)).filter(ImageFilter.GaussianBlur(.8)).crop((40, 40, w + 40, fh + h + 40))
    pic = Image.open(f'{p}/w17.jpg').convert('RGB'); pw = 2050; ph = round(pw * (fh + h) / w); pic = pic.crop((2500, H - ph, 2500 + pw, H)).resize((w, fh + h), Image.LANCZOS)
    lined = Image.composite(pic, paper.convert('RGB'), rim); fold = Image.new('L', lined.size, 255); d = ImageDraw.Draw(fold)
    for i in range(34): d.line([(0, fh + i), (w, fh + i)], fill=255 - round(70 * (1 - i / 34) ** 2))   # the crease throws a little shade into the pocket
    lined = ImageChops.multiply(lined, Image.merge('RGB', [fold] * 3)).convert('RGBA'); lined.putalpha(paper.getchannel('A'))
    save(lined.crop((0, 0, w, fh)), 'env-flap-in', 84); save(lined.crop((0, fh, w, fh + h)), 'env-in', 80)
def photo(src, box, size, n):
    save(Image.open(f'{p}/{src}').convert('RGB').crop(box).resize(size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(.7)), n, 78)

if __name__ == '__main__':
    jobs = [(plate, f[:-4]) for f in os.listdir(r) if f.split('-')[0] in ('rubber', 'iron', 'block')]
    jobs += [(envelope,), (whole, 'bar'), (whole, 'bar-left'), (whole, 'disc-20'), (whole, 'disc-10'), (thing, 'open-book', 1200), (thing, 'letter-side', 840), (thing, 'book', 900), (thing, 'wax', 360)]
    jobs += [(photo, 'w17.jpg', (0, 0, W, H), (2400, 1600), 'peaks'), (photo, 'w17.jpg', (2900, 0, 4844, H), (1125, 2000), 'peaks-tall'), (photo, 'w1.jpg', (0, 760, 3700, 3072), (2000, 1250), 'dawn')]
    with ProcessPoolExecutor(5) as ex: [f.result() for f in [ex.submit(*j) for j in jobs if not only or j[-1] in only or (j[1] if len(j) > 1 else 'envelope') in only]]
