"""Bulut Feneri bölüm tasarımı. Hem Blender hem oyun aynı level.json dosyasını okur.
Koordinatlar oyun düzeninde: y yukarı, ilerleme -z yönünde."""
import json, math, random, os
R = random.Random(7)
S = []            # basılabilen her şey
def add(kind, w, x, y, z, r, **k):
    p = dict(id=len(S), kind=kind, w=w, x=x, y=y, z=z, r=r, **k)
    if kind in ('land', 'tier'):
        p['ph'] = [round(R.uniform(0, 6.28), 3) for _ in range(3)]
    S.append(p); return p
def rad(p, a):
    if 'ph' not in p: return p['r']
    a1, a2, a3 = p['ph']
    return p['r'] * (1 + .06*math.sin(2*a+a1) + .045*math.sin(3*a+a2) + .025*math.sin(5*a+a3))

# --- 0 Çayır
a0 = add('land', 0, 0, 0, 0, 9)
a1 = add('land', 0, 4, 1.4, -19, 6.5)
a2 = add('land', 0, -9, 3, -30, 7)
ab = add('bounce', 0, -2.5, 3.2, -40, 2.4)
a3 = add('land', 0, 3, 8.5, -54, 11)
at = add('tier', 0, 3, 10.2, -58, 4.6)
as1 = add('puff', 0, 14, 2.6, -24, 2.4)
as2 = add('puff', 0, 20, 4.2, -30, 2.4)
as3 = add('land', 0, 27, 5.4, -36, 4)
as4 = add('puff', 0, -20, 4, -34, 2.4)
br0 = [add('bridge', 0, *p, 2.8) for p in ((7, 9, -70), (11, 10, -77), (15, 11, -84))]
# --- 1 Kristal (düşük yerçekimi)
b0 = add('land', 1, 18, 11.5, -96, 9)
b1 = add('land', 1, 28, 14.5, -113, 5.5)
b2 = add('land', 1, 14, 17.4, -124, 5)
bm = add('move', 1, 23, 19.4, -137, 2.7, dx=4, dy=0, dz=0, t=6)
b4 = add('land', 1, 16, 22, -154, 11)
bt = add('tier', 1, 16, 23.7, -158, 4.6)
bs = add('land', 1, 40, 17, -124, 3.6)
bb = add('bounce', 1, 3, 17.6, -132, 2.4)
bh = add('land', 1, -4, 25, -142, 3.6)
br1 = [add('bridge', 1, *p, 2.8) for p in ((10, 22.5, -170), (5, 23, -177), (-1, 23, -184))]
# --- 2 Fırtına (rüzgâr, dağılan bulutlar)
c0 = add('land', 2, -12, 23, -196, 9)
f1 = add('fade', 2, -20, 24, -209, 2.5)
f2 = add('fade', 2, -26, 25.2, -215, 2.5)
f3 = add('fade', 2, -26, 26.4, -223, 2.5)
c1 = add('land', 2, -18, 27.5, -234, 6.5)
cb = add('bounce', 2, -7, 27.5, -242, 2.5)
c2 = add('land', 2, 2, 33, -250, 6)
cm = add('move', 2, 0, 34, -262, 2.7, dx=0, dy=1.5, dz=0, t=5)
f4 = add('fade', 2, -6, 35, -270, 2.6)
c3 = add('land', 2, -14, 36, -286, 11.5)
ct = add('tier', 2, -14, 37.7, -290, 4.8)
cs1 = add('puff', 2, -29, 28.6, -239, 2.4)
cs2 = add('land', 2, -38, 29.4, -243, 3.8)

main = [a0, a1, a2, ab, a3] + br0 + [b0, b1, b2, bm, b4] + br1 + [c0, f1, f2, f3, c1, cb, c2, cm, f4, c3]
side = [(a1, as1), (as1, as2), (as2, as3), (a2, as4), (b1, bs), (b2, bb), (bb, bh), (c1, cs1), (cs1, cs2)]
links = list(zip(main, main[1:])) + side

props, sparks, babies, foes = [], [], [], []
taken = {p['id']: [] for p in S}
def prop(t, p, x, z, s=1, rot=None, col=0):
    props.append(dict(t=t, w=p['w'], x=round(x, 2), y=p['y'], z=round(z, 2), s=round(s, 2),
                      a=round(R.uniform(0, 6.28) if rot is None else rot, 2), col=col))
    taken[p['id']].append((x, z, max(col, .5)*s + .6))
def scatter(t, p, n, smin, smax, col=0, inner=.45, outer=.86, avoid=True, offpath=False):
    dirs = [math.atan2((b if a is p else a)['z']-p['z'], (b if a is p else a)['x']-p['x']) for a, b in links if p in (a, b)]
    done = tries = 0
    while done < n and tries < 400:
        tries += 1
        a = R.uniform(-math.pi, math.pi)
        if avoid and any(abs((a-d+math.pi) % (2*math.pi)-math.pi) < .5 for d in dirs): continue
        d = R.uniform(inner, outer)*rad(p, a)
        x, z = p['x']+d*math.cos(a), p['z']+d*math.sin(a)
        if offpath and (d < 1.9 or any(math.cos(a-q) > 0 and abs(d*math.sin(a-q)) < 1.25 for q in dirs)): continue
        if p in tier_of and math.hypot(x-tier_of[p][0], z-tier_of[p][1]) < tier_of[p][2]+1.2: continue
        s = R.uniform(smin, smax)
        if any(math.hypot(x-q[0], z-q[1]) < q[2]+max(col, .3)*s for q in taken[p['id']]): continue
        prop(t, p, x, z, s, col=col); done += 1
class D(dict):
    def __contains__(s, p): return p['id'] in s.keys()
    def __getitem__(s, p): return dict.__getitem__(s, p['id'])
tier_of = D({a3['id']: (at['x'], at['z'], 4.6), b4['id']: (bt['x'], bt['z'], 4.6), c3['id']: (ct['x'], ct['z'], 4.8)})

lanterns = []
for w, (t, need) in enumerate(((at, 14), (bt, 16), (ct, 18))):
    lanterns.append(dict(w=w, x=t['x'], y=t['y'], z=t['z']-.6, need=need))
    taken[t['id']].append((t['x'], t['z'], 2.5))
taken[a0['id']].append((0, 5, 2.2))
prop('house', a0, -4.6, 3.6, 1, 1.2, 1.9)
prop('windmill', a3, -4.4, -51.5, 1, .9, 1.2)
prop('windmill', c2, 5, -252.5, .85, -.8, 1.2)
prop('arch', b0, 18, -101.5, 1, 0, 0)
prop('arch', b4, 20, -147, 1, 1.1, 0)
for p, n in ((a0, 4), (a1, 2), (a2, 3), (a3, 5), (as3, 1)): scatter('tree', p, n, .8, 1.25, .5, .6, .82)
for p, n in ((a1, 1), (a2, 2), (a3, 2)): scatter('mushroom', p, n, .9, 1.2, .9, .4, .7)
for p, n in ((a0, 4), (a1, 2), (a2, 3), (a3, 5)): scatter('rock', p, n, .5, 1, .6)
for p, n in ((b0, 5), (b1, 3), (b2, 3), (b4, 7), (bs, 1), (bh, 1)): scatter('crystal', p, n, .7, 1.4, .8, .6, .84)
for p, n in ((b0, 3), (b1, 2), (b4, 4)): scatter('coral', p, n, .8, 1.3, .4, .5, .84)
for p, n in ((c0, 3), (c1, 2), (c2, 2), (c3, 5), (cs2, 1)): scatter('deadtree', p, n, .8, 1.2, .4, .6, .82)
for p, n in ((c0, 4), (c1, 3), (c3, 6)): scatter('pillar', p, n, .7, 1.2, .6, .6, .84)
for p in (a0, a1, a2, a3, b0, b1, b2, b4, c0, c1, c2, c3): scatter('lamp', p, 2, 1, 1, .2, .55, .8)
for p, n in ((a0, 1), (a2, 1), (a3, 2), (a1, 1), (c0, 1), (c3, 2)): scatter('stump', p, n, .8, 1.1, .65, .55, .8)
for dx, dz, t in ((-3.1, 1.95, 'barrel'), (-3.75, 1.4, 'barrel'), (-4.1, 5.9, 'crate')): prop(t, a0, a0['x']+dx, a0['z']+dz, 1, None, .42)
for dx, dz, t in ((1.75, 1.1, 'barrel'), (-1.9, .9, 'crate')): prop(t, a3, -4.4+dx, -51.5+dz, 1, None, .42)
for p in (a0, a1, a2, a3, as1, as2, as3, as4, b0, b1, b2, b4, c0, c1, c2, c3): scatter('fern', p, int(p['r']*1.1), .6, 1.15, 0, .45, .93, False, True)
for p in S:                                          # ada kenarına gömülü yosunlu kayalar
    if p['kind'] == 'land':
        n = int(p['r']*1.7)
        for i in range(n):
            a = (i+R.uniform(-.3, .3))/n*6.283; d = rad(p, a)*R.uniform(.93, .99); s = R.uniform(.5, 1.05)*(1 if p['r'] > 5 else .7)
            props.append(dict(t='rim', w=p['w'], x=round(p['x']+d*math.cos(a), 2), y=round(p['y']-.5*s-R.uniform(.05, .3), 2), z=round(p['z']+d*math.sin(a), 2), s=round(s, 2), a=round(R.uniform(0, 6.28), 2), col=0))
for p in S:
    if p['kind'] in ('land', 'tier'):
        scatter('flower', p, int(p['r']*(6 if p['w'] != 2 else 4)), .9, 1.6, 0, .15, .93, False, True)

def spark(w, x, y, z): sparks.append(dict(w=w, x=round(x, 2), y=round(y, 2), z=round(z, 2)))
for a, b in links:                                   # atlayışların üstünde kavisler
    if a['kind'] == 'bridge' and b['kind'] == 'bridge': continue
    dx, dz = b['x']-a['x'], b['z']-a['z']; d = math.hypot(dx, dz); an = math.atan2(dz, dx)
    s0, s1 = rad(a, an)/d, 1-rad(b, an+math.pi)/d
    for i in range(3):
        t = s0+(s1-s0)*(i+.5)/3
        lift = 1.5+(.7 if i == 1 else 0)
        y = a['y']+(b['y']-a['y'])*(i+.5)/3+lift
        if a['kind'] == 'bounce': y = a['y']+(b['y']-a['y'])*(.35+.4*i)+1.6
        spark(a['w'], a['x']+dx*t, y, a['z']+dz*t)
for p, n in ((a1, 5), (a2, 5), (a3, 6), (as3, 5), (b1, 5), (b2, 4), (b4, 6), (bs, 5), (bh, 5), (c0, 5), (c1, 5), (c2, 5), (c3, 6), (cs2, 5)):
    k = .3 if p['r'] < 7 else .55
    for i in range(n):
        a = i/n*6.283+.5; x, z = p['x']+math.cos(a)*p['r']*k, p['z']+math.sin(a)*p['r']*k
        if p in tier_of and math.hypot(x-tier_of[p][0], z-tier_of[p][1]) < tier_of[p][2]+1: continue
        spark(p['w'], x, p['y']+.9, z)
for p in (as3, as4, a0): babies.append(dict(w=0, x=p['x'] + (-6.6 if p is a0 else 0), y=p['y'], z=p['z'] + (5.2 if p is a0 else 0)))
for p in (bs, bh, b0): babies.append(dict(w=1, x=p['x'] + (6.5 if p is b0 else 0), y=p['y'], z=p['z'] + (3 if p is b0 else 0)))
for p in (cs2, c2, c0): babies.append(dict(w=2, x=p['x'] + (0 if p is cs2 else -3.5 if p is c2 else 5.5), y=p['y'], z=p['z'] + (0 if p is cs2 else 2.8 if p is c2 else 4.5)))
for p, r in ((a2, 3.4), (a3, 7.2), (b1, 2.8), (b4, 7.2), (c1, 3.4), (c2, 3), (c3, 7.6)):
    foes.append(dict(w=p['w'], x=p['x'], y=p['y'], z=p['z'] + (3 if p in tier_of else 0), r=r if p not in tier_of else 4.2))

for p in S:
    if p['kind'] == 'land':
        p['path'] = [round(math.atan2((b if a is p else a)['z']-p['z'], (b if a is p else a)['x']-p['x']), 3) for a, b in links if p in (a, b)]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'level.json')
json.dump(dict(solids=S, props=props, sparks=sparks, babies=babies, foes=foes, lanterns=lanterns,
               route=[p['id'] for p in main]), open(out, 'w'), separators=(',', ':'))
if __name__ == '__main__':
    for w in range(3): print(w, 'kıvılcım', sum(s['w'] == w for s in sparks))
    print(len(props), 'süs')
    for a, b in links:
        d = math.hypot(a['x']-b['x'], a['z']-b['z'])-a['r']-b['r']
        if d > (8 if a['w'] == 1 else 5): print('uzak', a['id'], b['id'], round(d, 1), round(b['y']-a['y'], 1))
