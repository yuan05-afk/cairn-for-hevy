"""Turns the renders and the two photos into what the site serves: python art/web.py <renders> <photos> public/art [names]"""
import sys, os
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageFilter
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
    if n in ('envelope', 'letter-side'):   # paper in morning light
        a = im.getchannel('A'); im = Image.merge('RGB', [c.point(lambda v, k=k: min(255, int(v * k))) for c, k in zip(im.convert('RGB').split(), (1.13, 1.13, 1.11))] if n == 'envelope' else im.convert('RGB').split()).convert('RGBA'); im.putalpha(a)
    save(im.resize((w, round(im.height * w / im.width)), Image.LANCZOS), n, 84)
def photo(src, box, size, n):
    save(Image.open(f'{p}/{src}').convert('RGB').crop(box).resize(size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(.7)), n, 78)

if __name__ == '__main__':
    jobs = [(plate, f[:-4]) for f in os.listdir(r) if f.split('-')[0] in ('rubber', 'iron', 'block')]
    jobs += [(thing, 'envelope', 1000), (thing, 'letter-side', 840), (thing, 'book', 900), (thing, 'wax', 360)]
    jobs += [(photo, 'w17.jpg', (0, 0, W, H), (2400, 1600), 'peaks'), (photo, 'w17.jpg', (2900, 0, 4844, H), (1125, 2000), 'peaks-tall'), (photo, 'w1.jpg', (0, 760, 3700, 3072), (2000, 1250), 'dawn')]
    with ProcessPoolExecutor(5) as ex: [f.result() for f in [ex.submit(*j) for j in jobs if not only or j[1] in only or j[-1] in only]]
