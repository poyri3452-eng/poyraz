"""Bulut Feneri: tüm 3B modeller Blender (bpy) ile burada üretilir.
Çalıştır: python blender/build.py  ->  models.glb + blender/bulut_feneri.blend
Şekiller oyun düzeninde (y yukarı) kurulur, Blender'a yazılırken z yukarıya çevrilir."""
import bpy, bmesh, json, math, os, random
import numpy as np
from mathutils import Vector, noise, Euler
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
LV = json.load(open(f'{ROOT}/level.json'))
bpy.ops.wm.read_factory_settings(use_empty=True)
rng = random.Random(3)

def lin(h):
    c = np.array([int(h[i:i+2], 16)/255 for i in (1, 3, 5)])
    return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
def mix(a, b, t):
    a = lin(a) if isinstance(a, str) else a; b = lin(b) if isinstance(b, str) else b
    t = np.asarray(t)[..., None]; return a*(1-t)+b*t
def sm(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def ns(P, f, o=0): return np.array([noise.noise(Vector((p[0]*f+o, p[1]*f-o, p[2]*f+2*o))) for p in P])
def rot(P, e): return np.asarray(P) @ np.array(Euler(e).to_matrix()).T

MATS = {}
def mat(n):
    if n in MATS: return MATS[n]
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'
    m.node_tree.links.new(a.outputs[0], b.inputs['Base Color'])
    r = dict(matte=.85, soft=.95, cloud=1, leaf=.8, gloss=.12, crystal=.15, glow=.5)[n]
    b.inputs['Roughness'].default_value = r
    if n in ('glow', 'crystal'):
        m.node_tree.links.new(a.outputs[0], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = 2.5 if n == 'glow' else .35
    MATS[n] = m; return m

class M:
    """Parça parça model kurucu."""
    def __init__(s): s.p = []
    def raw(s, V, F, col, m='matte', smooth=True):
        V = np.asarray(V, float)
        C = np.tile(lin(col), (len(V), 1)) if isinstance(col, str) else col(V)
        s.p.append((V, [tuple(f) for f in F], np.clip(C, 0, 1), m, smooth)); return s
    def _bm(s, bm, S=(1, 1, 1), e=(0, 0, 0), c=(0, 0, 0)):
        bm.verts.index_update()
        V = np.array([v.co[:] for v in bm.verts]); F = [[v.index for v in f.verts] for f in bm.faces]; bm.free()
        return rot(V*np.array(S), e)+np.array(c), F
    def ball(s, c, r, col, m='matte', sub=3, e=(0, 0, 0), warp=None):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
        V, F = s._bm(bm, (r,)*3 if np.isscalar(r) else r, e, c)
        if warp: V = warp(V)
        return s.raw(V, F, col, m)
    def box(s, c, d, col, m='matte', bev=.06, e=(0, 0, 0)):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: v.co = Vector(np.array(v.co)*d)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=3, affect='EDGES', profile=.5)
        V, F = s._bm(bm, e=e, c=c); return s.raw(V, F, col, m, True)
    def lathe(s, prof, col, m='matte', n=32, c=(0, 0, 0), e=(0, 0, 0), smooth=True):
        V, F = [], []
        for r, y in prof: V += [(r*math.cos(i/n*math.tau), y, r*math.sin(i/n*math.tau)) for i in range(n)]
        for j in range(len(prof)-1):
            for i in range(n):
                a, b = j*n+i, j*n+(i+1) % n; F.append((a, a+n, b+n, b))
        return s.raw(rot(V, e)+np.array(c), F, col, m, smooth)
    def tube(s, pts, rad, col, m='matte', n=12, flat=1):
        P = np.array(pts, float); V, F = [], []; up = np.array([0, 0, 1.])
        for i, p in enumerate(P):
            t = P[min(i+1, len(P)-1)]-P[max(i-1, 0)]; t /= np.linalg.norm(t)
            if abs(t@up) > .95: up = np.array([1., 0, 0])
            a = np.cross(up, t); a /= np.linalg.norm(a); b = np.cross(t, a); r = rad[i]
            V += [p+r*(math.cos(k/n*math.tau)*a+flat*math.sin(k/n*math.tau)*b) for k in range(n)]
        for j in range(len(P)-1):
            for i in range(n):
                q, w = j*n+i, j*n+(i+1) % n; F.append((q, w, w+n, q+n))
        k = len(V); V += [P[0], P[-1]]; L = (len(P)-1)*n
        for i in range(n): F += [(k, (i+1) % n, i), (k+1, L+i, L+(i+1) % n)]
        return s.raw(V, F, col, m)
    def torus(s, c, R, r, col, m='matte', n=40, k=10, e=(0, 0, 0)):
        V, F = [], []
        for i in range(n):
            for j in range(k):
                a, b = i/n*math.tau, j/k*math.tau; V.append(((R+r*math.cos(b))*math.cos(a), r*math.sin(b), (R+r*math.cos(b))*math.sin(a)))
                F.append((i*k+j, i*k+(j+1) % k, (i+1) % n*k+(j+1) % k, (i+1) % n*k+j))
        return s.raw(rot(V, e)+np.array(c), F, col, m)
    def gem(s, c, h, r, col, e=(0, 0, 0), n=6):
        pr = [(r*.75, 0), (r, h*.6), (0.001, h)]; V, F = [], []
        for q, y in pr: V += [(q*math.cos(i/n*math.tau), y, q*math.sin(i/n*math.tau)) for i in range(n)]
        V = rot(V, e)+np.array(c); W, G = [], []
        for j in range(2):
            for i in range(n):
                a, b = j*n+i, j*n+(i+1) % n; k = len(W); W += [V[a], V[a+n], V[b+n], V[b]]; G.append((k, k+1, k+2, k+3))
        return s.raw(W, G, col, 'crystal', False)
    def blob(s, balls, col, vox, m='soft', smooth=8):
        """Topları voksel remesh ile tek pürüzsüz hacme kaynatır."""
        t = M()
        for c, r in balls: t.ball(c, r, '#ffffff', sub=3)
        V, F = [], []
        for v, f, *_ in t.p: k = sum(map(len, V)); V.append(v); F += [tuple(i+k for i in q) for q in f]
        me = bpy.data.meshes.new('t'); me.from_pydata(np.concatenate(V), [], F); o = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(o)
        r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = vox
        q = o.modifiers.new('s', 'SMOOTH'); q.factor = .5; q.iterations = smooth
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); d = e.to_mesh()
        V = np.array([v.co[:] for v in d.vertices]); F = [tuple(p.vertices) for p in d.polygons]
        e.to_mesh_clear(); bpy.data.objects.remove(o); return s.raw(V, F, col, m)
    def make(s, name, origin=(0, 0, 0), parent=None, ao=1., aod=1.2, ground=False, scale=1):
        V, F, C, mi, smo = [], [], [], [], []; names = []; k = 0
        for v, f, c, m, sh in s.p:
            if m not in names: names.append(m)
            V.append(v*scale); C.append(c); F += [tuple(i+k for i in q) for q in f]
            mi += [names.index(m)]*len(f); smo += [sh]*len(f); k += len(v)
        V = np.concatenate(V)-np.array(origin); C = np.concatenate(C); B = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
        me = bpy.data.meshes.new(name); me.from_pydata(B, [], F)
        for n in names: me.materials.append(mat(n))
        me.polygons.foreach_set('material_index', mi); me.polygons.foreach_set('use_smooth', smo)
        bm = bmesh.new(); bm.from_mesh(me)
        # dış yüzeyler her zaman dışarı baksın
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); me.update()
        if ao:  # köşe başına ortam gölgelemesi
            T = BVHTree.FromPolygons([Vector(b) for b in B], F); N = np.array([v.normal[:] for v in me.vertices]); occ = np.zeros(len(B))
            glow = np.zeros(len(B), bool); k = 0
            for v, f, c, m, sh in s.p: glow[k:k+len(v)] = m == 'glow'; k += len(v)
            D = []
            for i in range(20):
                z = 1-(i+.5)/20; a = i*2.39996; q = math.sqrt(1-z*z); D.append(Vector((q*math.cos(a), q*math.sin(a), z)))
            for i, (b, n) in enumerate(zip(B, N)):
                if glow[i]: continue
                n = Vector(n); Q = n.to_track_quat('Z', 'Y'); o = Vector(b)+n*.012*max(1, aod)
                h = 0
                for d in D:
                    w = Q @ d; hit = T.ray_cast(o, w, aod)
                    if hit[0] is not None: h += (1-hit[3]/aod)*.6+.4
                    elif ground and w.z < 0 and b[2]/-w.z < aod: h += .7
                occ[i] = h/len(D)
            g = (1-np.clip(occ*ao, 0, .85))[:, None]; C = C*(g*(1+.12*(1-g)*np.array([1, .2, .6])))
        at = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        at.data.foreach_set('color', np.concatenate([np.clip(C, 0, 1), np.ones((len(C), 1))], 1).ravel()); me.color_attributes.active_color = at
        o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
        po = np.array(origin, float); 
        if parent: o.parent = parent[0]; po = po-np.array(parent[1])
        o.location = (po[0], -po[2], po[1]); return o, origin

# ------------------------------------------------------------------ Kahraman
CR, WH, AM, CO, PK, DK = '#fff1da', '#ffffff', '#ffb52e', '#ff5a4a', '#ff9fa8', '#1d1730'
def hero():
    root = bpy.data.objects.new('hero', None); bpy.context.collection.objects.link(root); R = (root, (0, 0, 0))
    belly = lambda V: mix(CR, WH, sm(.05, .22, V[:, 2]) * sm(.34, .1, abs(V[:, 0])))
    body = M().blob([((0, .42, 0), (.27, .27, .25)), ((0, .6, 0), (.21, .2, .2))], belly, .035)
    body.torus((0, .72, 0), .185, .075, CO, 'soft', k=12)
    for i in range(5): body.ball((.2*math.cos(i*1.256+.3), .72, .2*math.sin(i*1.256+.3)), (.075, .07, .075), '#ff6d58', 'soft', 2)
    B = body.make('h_body', (0, .3, 0), R, .8, .4)
    face = lambda V: mix(CR, WH, sm(.1, .4, V[:, 2])*sm(1.35, 1.0, V[:, 1]))
    h = M().blob([((0, 1.1, 0), (.46, .39, .41)), ((.24, 1.0, .1), (.24, .22, .25)), ((-.24, 1.0, .1), (.24, .22, .25)), ((0, 1.42, .02), (.12, .13, .12)), ((.07, 1.49, .05), (.07, .09, .07))], face, .032)
    for q in (-1, 1): h.ball((q*.33, .985, .315), (.085, .055, .03), PK, 'soft', 2, (0, q*.65, 0))
    h.ball((0, 1.04, .425), (.045, .032, .03), '#ff7f86', 'gloss', 2)
    for q in (-1, 1): h.tube([(q*.085*t/8, 1.005-.032*math.sin(t/8*math.pi*.8), .422-.03*(t/8)**2) for t in range(9)], [.012]*9, '#7a3b46', n=6)
    H = h.make('h_head', (0, .78, 0), B, .75, .35)
    ey = M()
    for q in (-1, 1):
        ey.ball((q*.175, 1.12, .372), (.074, .108, .05), DK, 'gloss', 3, (-.08, q*.38, 0))
        ey.ball((q*.175+.022, 1.165, .419), (.026, .032, .014), WH, 'glow', 2); ey.ball((q*.175-.02, 1.075, .421), (.014, .016, .008), '#ffd9a0', 'glow', 1)
    ey.make('h_eyes', (0, 1.12, .37), H, 0)
    for q, n in ((-1, 'R'), (1, 'L')):
        pts = [(q*(.2+.62*math.sin(t*1.25)), 1.36+.52*math.sin(t*2.2)-.12*t, -.03-.1*t) for t in np.linspace(0, 1, 16)]
        rr = [.075+.085*math.sin(min(1, t*1.12)*math.pi*.86)**1.2 for t in np.linspace(0, 1, 16)]; rr[-1] = .05
        ear = M().tube(pts, rr, lambda V: mix(CR, AM, sm(.52, .72, abs(V[:, 0]))), 'soft', 16, .5)
        ear.tube([(x, y+.005, z+.05) for x, y, z in pts[2:11]], [r*.62 for r in rr[2:11]], PK, 'soft', 10, .42)
        ear.ball((pts[-1][0], pts[-1][1], pts[-1][2]), (.085, .085, .06), AM, 'glow', 2)
        ear.make('h_ear'+n, pts[0], H, .5, .2)
        arm = M().tube([(q*(.19+.2*t), .62-.17*t, .03*t) for t in np.linspace(0, 1, 7)], [.06, .066, .07, .073, .078, .085, .06], CR, 'soft', 12)
        arm.ball((q*.4, .44, .035), .088, WH, 'soft', 2); arm.make('h_arm'+n, (q*.2, .61, 0), B, .5, .2)
        ft = M().blob([((q*.14, .1, .05), (.12, .1, .17)), ((q*.14, .2, 0), (.085, .14, .09))], lambda V: mix(AM, CR, sm(.1, .2, V[:, 1])), .025, smooth=5)
        ft.make('h_foot'+n, (q*.14, .28, 0), R, .5, .2)
    M().blob([((0, .42, -.3), .13), ((.05, .5, -.4), .12), ((-.03, .58, -.47), .09)], lambda V: mix(CR, AM, sm(.5, .64, V[:, 1])), .03).make('h_tail', (0, .4, -.22), B, .5, .2)
    M().tube([(.07, .72-.05*t, -.2-.42*t) for t in np.linspace(0, 1, 7)], [.07, .08, .085, .09, .1, .105, .1], lambda V: mix(CO, '#ffd36b', (np.sin(V[:, 2]*42) > .55)*1.), 'soft', 10, .28).make('h_scarf', (.05, .72, -.19), B, 0)

# ------------------------------------------------------------------ Adalar
PAL = [dict(g='#6fcb3f', g2='#a6e24a', g3='#3f9f4a', path='#f1d08a', soil='#a8653f', r1='#b98464', r2='#7c5468'),
       dict(g='#4ec9b8', g2='#97ecd2', g3='#2f93a8', path='#ffd9f0', soil='#8a62c9', r1='#8e7be0', r2='#4b3f96'),
       dict(g='#7f9a5e', g2='#c0b85e', g3='#506f62', path='#dcc7a2', soil='#5d5570', r1='#737090', r2='#3d3a5c')]
def outline(p, a):
    q = p['ph']; return p['r']*(1+.06*np.sin(2*a+q[0])+.045*np.sin(3*a+q[1])+.025*np.sin(5*a+q[2]))
def land(p):
    c = PAL[p['w']]; r = p['r']; tier = p['kind'] == 'tier'; n = int(max(56, r*13)); A = np.arange(n)/n*math.tau; R = outline(p, A); o = p['id']*3.7
    ca, sa = np.cos(A), np.sin(A); rows, tag = [], []
    def ring(k, y, t): rows.append(np.stack([R*k*ca, np.broadcast_to(y, n).astype(float), R*k*sa], 1)); tag.extend([t]*n)
    nt = max(8, int(r*2.6))
    for i in range(nt): ring((i+.02)/nt*.95, 0, 0)
    for k, y in ((.97, -.03), (.99, -.1), (1.005, -.24)): ring(k, y, 0)
    drip = .32+.3*np.abs(np.sin(A*r*1.35+2*np.sin(A*3+o)))+.12*np.sin(A*5+o)
    ring(1.012, -.24-drip*.6, 1); ring(.998, -.24-drip, 1); ring(.965, -.22-drip*.9, 1)
    if tier:
        for y in (-.9, -1.2, -1.5, -1.9): ring(.965+(.02 if y < -1.3 else 0), y, 2)
    else:
        dep = r*1.05+1.5; m = 22
        for i in range(m+1):
            t = i/m; ring(max(.004, .95*(1-t**1.5)**.9), -.75-dep*t, 2)
    V = np.concatenate(rows); T = np.array(tag); Y = V[:, 1].copy()
    pl = np.hypot(V[:, 0], V[:, 2])/r
    f = T == 0; V[f, 1] += .05*ns(V[f], .5, o)*(pl[f] < .93)
    k = T == 2; rad = np.array([1.]); w = V[k]
    if not tier:
        d = (-w[:, 1]-.75)/dep; an = np.arctan2(w[:, 2], w[:, 0]); st = np.stack([w[:, 0], w[:, 1]*.35, w[:, 2]], 1)
        big = ns(st, 3.2/r, o); med = ns(w, .75, o); step = np.floor(d*7+big*1.2)
        s = 1+(.42*big+.2*med+.09*np.where(step % 2 == 0, 1, -1))*sm(0, .12, d)
        w[:, 0] *= s; w[:, 2] *= s; w[:, 1] += (.8*med+1.3*big*d)*sm(0, .2, d); V[k] = w
    F = [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(len(rows)-1) for i in range(n)]
    F.append(tuple(range(n))[::-1])
    def col(V):
        a, b = ns(V, .22, o), ns(V, 1.1, o+5)
        C = mix(mix(c['g'], c['g2'], sm(-.15, .45, a+.4*b)), c['g3'], sm(.1, .6, -a+.3*b)*.75)
        C = mix(C, c['g2'], sm(.86, .98, pl)*.6)
        if not tier:
            dd = np.full(len(V), 9.)
            for q in p['path']:
                ux, uz = math.cos(q), math.sin(q); al = V[:, 0]*ux+V[:, 2]*uz; pe = np.abs(-V[:, 0]*uz+V[:, 2]*ux+.45*np.sin(al*.9+o)*sm(0, 3, al))
                dd = np.where(al > 0, np.minimum(dd, pe), dd)
            dd = np.minimum(dd, np.hypot(V[:, 0], V[:, 2])-.7); C = mix(C, c['path'], sm(1.0, .6, dd+.25*b)*(pl < .97)*.9)
        C = mix(C, c['g3'], (T == 1)*.45)
        lay = .5+.5*np.sin(V[:, 1]*2.3+2*a); rk = mix(mix(c['r1'], c['r2'], sm(-1, -(r+2), V[:, 1])), c['soil'], sm(-1.9, -1.0, V[:, 1])); rk = rk*(.82+.3*lay+.25*b)[:, None]
        return np.where((T == 2)[:, None], rk, C)
    M().raw(V, F, col).make(f"land_{p['id']}", (0, 0, 0), None, .75, 2.2)

# ------------------------------------------------------------------ Süsler
def props():
    # kiraz çiçekli tombul ağaç
    t = M().tube([(0, -.1, 0), (.03, .5, 0), (.1, 1., .03), (.06, 1.6, 0)], [.26, .17, .14, .1], '#8a5640', n=10)
    t.tube([(.08, .95, .03), (.35, 1.35, .1), (.5, 1.6, .1)], [.09, .07, .05], '#8a5640', n=8)
    can = [((0, 2.1, 0), .8), ((.62, 1.9, .15), .55), ((-.6, 1.95, -.1), .58), ((.05, 1.95, .6), .55), ((0, 1.95, -.6), .55), ((.15, 2.7, .05), .55)]
    t.blob(can, lambda V: mix(mix('#ff7fa5', '#ffd0dc', sm(1.6, 3, V[:, 1]+.6*ns(V, 1.8))), '#ff9e7a', sm(.1, .6, ns(V, .9, 4))*.6), .11, smooth=3)
    V, F, N2 = [], [], []; r = random.Random(5)      # binlerce taç yaprağı kümesi
    for (cx, cy, cz), q in can:
        for i in range(int(520*q*q)):
            z = 1-2*(i+.5)/int(520*q*q); a = i*2.39996; k = math.sqrt(1-z*z); d = np.array([k*math.cos(a), z, k*math.sin(a)]); P = np.array([cx, cy, cz])+d*q*r.uniform(.9, 1.12)
            if any(np.linalg.norm(P-np.array(c2)) < q2*.86 for c2, q2 in can): continue
            u = np.cross(d, [r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1)]); u /= np.linalg.norm(u); w = np.cross(d, u); s2 = r.uniform(.09, .15); b = len(V); t0 = d*s2*.55
            V += [P-u*s2, P+w*s2*.62+t0, P+u*s2*1.1+t0*1.3, P-w*s2*.62+t0]; F.append((b, b+1, b+2, b+3))
    t.raw(V, F, lambda V: mix(mix('#f2668f', '#ffe3ea', sm(1.5, 3.1, V[:, 1]+.9*ns(V, 2.2))), '#ffb08c', sm(.15, .6, ns(V, 1.3, 4))*.5), 'leaf')
    t.make('tree', ao=.8, aod=.9)
    k = M().lathe([(.001, 0), (.2, 0), (.16, .3), (.14, .7), (.2, .9)], '#fff0d8', n=16)
    k.lathe([(.16, .72), (.6, .74), (.86, .84), (.88, .95), (.74, 1.17), (.45, 1.33), (.2, 1.39), (.001, 1.4)], lambda V: mix('#ff5a4a', '#ffe6cf', sm(.86, .78, V[:, 1])), 'soft', 32)
    for a, h, q, s in ((0, 1.38, 0, .16), (.4, 1.21, .6, .12), (1.7, 1.24, .54, .14), (2.9, 1.18, .64, .11), (4.1, 1.23, .56, .15), (5.3, 1.2, .62, .12)): k.ball((q*math.cos(a), h, q*math.sin(a)), (s, .05, s), WH, 'soft', 2)
    k.make('mushroom', ao=.8, aod=.6, ground=True)
    def wr(V): return V*(1+.28*ns(V, 1.3, 2))[:, None]
    M().ball((0, .22, 0), (.6, .42, .5), lambda V: mix('#8f8aa0', '#cfc8d2', sm(0, .6, V[:, 1])), sub=3, warp=wr).ball((.5, .1, .25), (.27, .22, .25), '#a39db0', sub=2, warp=wr).make('rock', ao=.7, aod=.5, ground=True)
    for i, (c1, c2) in enumerate((('#ffffff', '#ffc93a'), ('#ff6f91', '#ffe27a'), ('#8f7bff', '#ffe27a'))):
        f = M().tube([(0, 0, 0), (.02, .14, 0), (0, .3, .02)], [.014, .012, .01], '#4fa548', n=5)
        for j in range(6): a = j/6*math.tau; f.ball((.075*math.cos(a), .31, .075*math.sin(a)), (.06, .016, .038), c1, 'soft', 1, (0, -a, 0))
        f.ball((0, .322, 0), (.042, .028, .042), c2, 'soft', 1); f.make(f'flower{i}', ao=0)
    V, F = [], []
    for j in range(5):
        a = j*2.4; l = .22+.1*(j % 3)/2; x, z = .06*math.cos(a), .06*math.sin(a); ux, uz = -math.sin(a)*.022, math.cos(a)*.022; b = len(V)
        for t, wd in ((0, 1), (.5, .8)): V += [(x*(1+t*1.2)-ux*wd, l*t, z*(1+t*1.2)-uz*wd), (x*(1+t*1.2)+ux*wd, l*t, z*(1+t*1.2)+uz*wd)]
        V.append((x*2.6, l, z*2.6)); F += [(b, b+1, b+3, b+2), (b+2, b+3, b+4)]
    M().raw(V, F, lambda V: mix('#8a8a8a', '#ffffff', sm(0, .28, V[:, 1])), 'soft').make('grass', ao=0)
    # kristaller
    g = M()
    for x, z, h, r, tx, tz in ((0, 0, 2.3, .36, .05, .04), (.42, .1, 1.5, .25, -.05, -.35), (-.4, .12, 1.25, .23, .1, .38), (.05, .42, 1.05, .2, .4, 0), (-.1, -.4, 1.35, .22, -.33, .1)):
        g.gem((x, -.1, z), h, r, lambda V: mix('#7a4bff', '#7ff6ff', sm(0, 1.9, V[:, 1]+.25*V[:, 0])), (tx, 0, tz))
    g.ball((0, 0, 0), (.8, .18, .75), '#6b5bc4', sub=2); g.make('crystal', ao=.5, aod=.6)
    c = M()
    def br(p, d, l, r, k):
        q = p+d*l; c.tube([p, p+d*l*.5+np.array([0, .03, 0]), q], [r, r*.85, r*.7], lambda V: mix('#ff6fb1', '#ffd3ec', sm(.2, 1.5, V[:, 1])), 'soft', 8)
        if k == 0: c.ball(q, r*1.25, '#fff1a8', 'glow', 1); return
        for j in range(3 if k == 2 else 2):
            a = rng.uniform(0, 6.28); e = d+np.array([math.cos(a), .35, math.sin(a)])*.75; br(q, e/np.linalg.norm(e), l*.75, r*.72, k-1)
    br(np.array([0, -.05, 0]), np.array([0, 1., 0]), .55, .1, 2); c.make('coral', ao=.5, aod=.3)
    # taş kemer
    a = M()
    for i in range(13):
        t = i/12*math.pi; a.box((-2.1*math.cos(t), .9+2.1*math.sin(t), 0), (.66, .62, .8), ('#b7a6ee', '#a18de4', '#c9bdf5')[i % 3], bev=.09, e=(0, 0, math.pi/2-t))
    for q in (-1, 1): a.box((q*2.1, .3, 0), (.85, .95, 1.), '#9a86dd', bev=.1); a.gem((q*2.1, .75, .1), .1, .1, '#7ff6ff')
    a.gem((0, 3.2, 0), 1., .24, '#8ff8ff'); a.make('arch', ao=.7, aod=.8, ground=True)
    # fırtına
    d = M()
    def tw(p, d0, l, r, k):
        P = [p]; e = d0
        for i in range(4): e = e+np.array([rng.uniform(-.35, .35), .05, rng.uniform(-.35, .35)]); e = e/np.linalg.norm(e); P.append(P[-1]+e*l/4)
        d.tube(P, list(np.linspace(r, r*.45, 5)), lambda V: mix('#4d4260', '#a18a9c', sm(0, 3, V[:, 1])), n=8)
        if k:
            for j in range(2): a = rng.uniform(0, 6.28); f = e+np.array([math.cos(a), .2, math.sin(a)]); tw(P[2+j], f/np.linalg.norm(f), l*.68, r*.55, k-1)
        else: d.ball(P[-1], (.17, .1, .17), '#ffb65c', 'soft', 2)
    tw(np.array([0, -.1, 0]), np.array([.1, 1, 0]), 1.7, .2, 2); d.make('deadtree', ao=.5, aod=.4)
    q = M(); y = 0
    for i, (h, r) in enumerate(((.5, .52), (.45, .45), (.5, .4), (.35, .43))): q.box((.05*math.sin(i*2), y+h/2, .04*math.cos(i*3)), (r*1.7, h*.98, r*1.7), ('#8a87a8', '#76739a', '#9b98b6', '#6b6890')[i], bev=.1, e=(0, i*.5, .03*(i % 2))); y += h
    q.box((0, 1.25, .36), (.1, .34, .05), '#7fe8ff', 'glow', .015); q.make('pillar', ao=.7, aod=.6, ground=True)
    # yol lambası
    l = M().tube([(0, 0, 0), (0, .7, 0), (.02, 1.2, 0), (.16, 1.42, 0), (.32, 1.36, 0)], [.06, .045, .04, .035, .03], '#5b4a6e', n=8).lathe([(.001, 0), (.15, 0), (.13, .08), (.05, .13)], '#5b4a6e', n=12)
    l.ball((.32, 1.16, 0), .12, '#ffd06a', 'glow', 2).lathe([(.001, .16), (.05, .14), (.15, .06), (.16, .04)], CO, 'soft', 14, (.32, 1.2, 0)); l.make('lamp', ao=.4, aod=.3)
    # mantar ev
    h = M().lathe([(1.35, -.1), (1.38, .3), (1.25, 1.2), (1.2, 1.75)], lambda V: mix('#fff3dd', '#f3cfa4', sm(.7, 0, V[:, 1])), n=40)
    h.lathe([(1.2, 1.62), (1.95, 1.55), (2.05, 1.72), (1.75, 2.2), (1.2, 2.75), (.65, 3.2), (.25, 3.6), (.001, 3.72)], lambda V: mix('#ff5a4a', '#ff8a5c', sm(1.6, 3.4, V[:, 1])+.25*np.sin(V[:, 1]*14)), 'soft', 44)
    for a, y, r, s in ((.4, 2.3, 1.62, .24), (1.5, 2.6, 1.32, .2), (2.7, 2.25, 1.66, .26), (4., 2.55, 1.36, .22), (5.2, 2.3, 1.62, .2)): h.ball((r*math.cos(a), y, r*math.sin(a)), (s, s*.8, s), WH, 'soft', 2)
    h.box((0, .62, 1.27), (.72, 1.25, .16), '#8a5640', bev=.07).torus((0, .72, 1.3), .02, .02, AM).ball((.22, .62, 1.38), .05, AM, 'gloss', 2)
    for s in (-1, 1): h.ball((s*.88, 1.05, .97), (.24, .24, .1), '#ffdc86', 'glow', 2, (0, s*.72, 0)); h.torus((s*.88, 1.05, .97), .25, .05, '#8a5640', e=(math.pi/2, 0, -s*.0), n=24, k=6)
    h.tube([(.9, 2.6, -.4), (.9, 3.4, -.4)], [.2, .22], '#cbb6b0', n=12); h.make('house', ao=.8, aod=1, ground=True)
    # yel değirmeni
    w = M().lathe([(1.05, -.1), (1., .3), (.72, 2.6), (.68, 3.2)], lambda V: mix('#fff3dd', '#f0c79a', (np.sin(V[:, 1]*5) > .6)*.6), n=32).lathe([(.95, 3.1), (.9, 3.25), (.45, 3.95), (.001, 4.25)], '#4a7fd6', 'soft', 32)
    w.box((0, .6, .93), (.6, 1.15, .16), '#8a5640', bev=.06, e=(-.12, 0, 0)).ball((0, 2, .78), (.18, .22, .08), '#ffdc86', 'glow', 2).tube([(0, 3.1, .4), (0, 3.1, 1.05)], [.1, .1], '#8a5640'); w.make('windmill', ao=.7, aod=1, ground=True)
    b = M().ball((0, 0, 0), .17, CO, 'gloss', 2)
    for i in range(4):
        a = i*math.pi/2; r = lambda P: rot(P, (0, 0, a))
        V, F = [], []
        for t in range(9): y = .15+t/8*1.75; hw = .12+.2*sm(0, .4, t/8); V += [(-.06, y, .02), (hw*1.6, y, .1*sm(0, 1, t/8)), (hw*1.6, y, .1*sm(0, 1, t/8)-.03), (-.06, y, -.02)]
        for t in range(8):
            for j in range(4): F.append((t*4+j, t*4+(j+1) % 4, t*4+4+(j+1) % 4, t*4+4+j))
        F += [(0, 1, 2, 3), (32, 33, 34, 35)]; b.raw(r(np.array(V)), F, '#ffe3a3' if i % 2 else '#fff6e6', 'soft', False)
    b.make('blades', ao=0)
    # büyük fener
    f = M().lathe([(1.5, -.2), (1.5, .25), (1.32, .4), (1.2, .5), (1.08, 2.2), (.92, 4.1), (.9, 4.4)], lambda V: mix('#fff6e8', CO, ((V[:, 1] > 1.45) & (V[:, 1] < 2.2) | (V[:, 1] > 3.05) & (V[:, 1] < 3.75))*1.), n=48)
    f.p.pop(); ys = [-.2, .25, .4, .5]+list(np.linspace(.55, 4.4, 40)); f.lathe([(1.5 if y < .3 else 1.32 if y < .45 else 1.2-.3*(y-.5)/3.9, y) for y in ys], lambda V: mix(mix('#fff6e8', CO, ((V[:, 1] > 1.45) & (V[:, 1] < 2.2) | (V[:, 1] > 3.05) & (V[:, 1] < 3.75))*1.), '#b9a4c9', (V[:, 1] < .45)*1.), n=48)
    f.lathe([(.85, 4.3), (1.32, 4.42), (1.36, 4.52), (1.32, 4.6), (.001, 4.6)], '#5b4a6e', n=40).torus((0, 5.0, 0), 1.24, .04, AM)
    for i in range(10): a = i/10*math.tau; f.tube([(1.24*math.cos(a), 4.55, 1.24*math.sin(a)), (1.24*math.cos(a), 5, 1.24*math.sin(a))], [.03, .03], AM, n=6)
    for i in range(6): a = i/6*math.tau; f.tube([(.74*math.cos(a), 4.55, .74*math.sin(a)), (.74*math.cos(a), 6.05, .74*math.sin(a))], [.05, .05], '#5b4a6e', n=6)
    f.lathe([(.001, 6.0), (1.02, 6.0), (1.06, 6.1), (.8, 6.45), (.4, 6.85), (.12, 7.1), (.001, 7.15)], CO, 'soft', 40).ball((0, 7.2, 0), .15, AM, 'gloss', 2)
    f.box((0, 1.05, 1.17), (.75, 1.3, .16), '#8a5640', bev=.07).ball((.22, 1.0, 1.28), .05, AM, 'gloss', 2)
    for y in (2.65, 3.9): f.ball((0, y, 1.03-.03*(y-2.6)), (.17, .24, .08), '#ffdc86', 'glow', 2)
    f.make('lantern', ao=.75, aod=1.1, ground=True)
    M().ball((0, 0, 0), .5, '#ffd267', 'glow', 3).make('lampcore', ao=0)
    # bulut zeminler
    def cloud(name, c1, c2, seed, ring=None, up=0):
        r = random.Random(seed); b = [((0, -.5, 0), (1.95, .5, 1.95))]
        for i in range(9): a = i/9*math.tau+r.uniform(-.1, .1); q = r.uniform(.5, .68); b.append(((1.72*math.cos(a), -.5+up, 1.72*math.sin(a)), (q, q*.86, q)))
        for i in range(5): a = i/5*math.tau; b.append(((.9*math.cos(a), -.95, .9*math.sin(a)), r.uniform(.5, .8)))
        for i in range(34): a, z = i*2.4, -.35-.75*(i/34); k = 2.15-1.1*(i/34); q = r.uniform(.2, .36); b.append(((k*math.cos(a), z, k*math.sin(a)), q))
        m = M().blob(b, lambda V: mix(c2, c1, sm(-1.3, -.1, V[:, 1])), .1, 'cloud', smooth=3)
        if ring:
            P = [(k*.1*math.cos(k*.62), .05, k*.1*math.sin(k*.62)) for k in range(1, 15)]; m.tube(P, [.05]+[.09]*12+[.05], ring, 'glow', 8, .5)
        m.make(name, ao=.55, aod=1)
    cloud('puff', '#ffffff', '#dbe6ff', 1); cloud('bounce', '#ffc2d4', '#ff7fa8', 2, '#ffe27a'); cloud('fade', '#9d97bd', '#4c4770', 3, None)
    cloud('move', '#c9f3ff', '#6fb0f0', 4, '#ffffff'); cloud('bridge', '#fff2c4', '#ffb667', 5)
    for i in range(3):                               # karnabahar dokulu kümülüsler
        r = random.Random(20+i); b = []
        for j in range(8):
            x = (j-3.5)*.62; q = (1.0-abs(j-3.5)*.17)*r.uniform(.8, 1.15); c = np.array([x*1.25, q*.35, r.uniform(-.5, .5)]); b.append((c, (q, q*.85, q)))
            for k in range(15):
                z = r.uniform(-.1, 1); a = r.uniform(0, 6.28); e = math.sqrt(1-z*z); b.append((c+q*.86*np.array([e*math.cos(a), z*.85, e*math.sin(a)]), q*r.uniform(.2, .4)))
        M().blob(b, lambda V: mix('#c3d0f2', '#ffffff', sm(-.5, .9, V[:, 1])), .17, 'cloud', smooth=1).make(f'sky{i}', ao=.5, aod=.8)
    # kıvılcım: yuvarlatılmış yıldız
    V, F = [], []; n = 40
    for y, k in ((0, .001), (.13, .3), (.115, .75), (0, 1), (-.115, .75), (-.13, .3), (0, .001)):
        for i in range(n): a = i/n*math.tau; r = .3*(1+.3*math.cos(5*a))*k; V.append((r*math.sin(a), r*math.cos(a), y))
    for j in range(6): F += [(j*n+i, j*n+(i+1) % n, j*n+n+(i+1) % n, j*n+n+i) for i in range(n)]
    M().raw(V, F, '#ffc531', 'glow').make('spark', ao=0)
    # yavru bulut
    y = M().blob([((0, .3, 0), (.32, .27, .28)), ((.25, .22, 0), .19), ((-.25, .22, 0), .19), ((.09, .52, 0), .17), ((-.12, .47, -.05), .15)], lambda V: mix('#bcd6ff', '#ffffff', sm(.05, .4, V[:, 1])), .035)
    for s in (-1, 1): y.ball((s*.11, .32, .272), (.035, .052, .02), DK, 'gloss', 2).ball((s*.11+.01, .342, .29), .011, WH, 'glow', 1).ball((s*.2, .25, .245), (.04, .025, .015), PK, 'soft', 1)
    y.make('baby', ao=.4, aod=.3)
    # gölge topu
    e = M().blob([((0, .45, 0), (.45, .42, .45))], lambda V: mix('#2b1f4d', '#6a4aa8', sm(.1, .9, V[:, 1])), .05)
    for i in range(22):
        z = 1-(i+.5)/22*1.5; a = i*2.4; q = math.sqrt(max(0, 1-z*z)); d = np.array([q*math.cos(a), z, q*math.sin(a)])
        if d[2] > .72: continue
        p = np.array([0, .45, 0])+d*.38; e.tube([p, p+d*.14, p+d*.27+np.array([0, .04, 0])], [.1, .06, .008], '#4a3285', n=7)
    for s in (-1, 1): e.ball((s*.15, .53, .4), (.085, .1, .04), '#ffe45c', 'glow', 2, (0, s*.3, 0)); e.ball((s*.14, .52, .437), (.03, .05, .015), DK, 'gloss', 1); e.tube([(s*.05, .62, .44), (s*.15, .67, .43), (s*.25, .74, .37)], [.03]*3, '#1d1430', n=6)
    e.make('foe', ao=.4, aod=.3)
    # uzaktaki balon
    b = M().ball((0, 5, 0), (2, 2.2, 2), lambda V: np.where(((np.floor(np.arctan2(V[:, 2], V[:, 0])/math.tau*12) % 2) == 0)[:, None], lin(CO), lin('#fff1da')), 'soft', 5, warp=lambda V: V*np.stack([1-.35*sm(4.6, 2.8, V[:, 1])]*1+[np.ones(len(V))]+[1-.35*sm(4.6, 2.8, V[:, 1])], 1))
    b.box((0, .9, 0), (.8, .6, .8), '#a8653f', bev=.1)
    for x in (-1, 1):
        for z in (-1, 1): b.tube([(x*.35, 1.1, z*.35), (x*.75, 3.4, z*.75)], [.025, .025], '#5b4a6e', n=5)
    b.make('balloon', ao=.4, aod=1)

hero(); props()
for p in LV['solids']:
    if p['kind'] in ('land', 'tier'): land(p)
print('köşe', sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH'))
bpy.ops.export_scene.gltf(filepath=f'{ROOT}/models.glb', export_format='GLB', export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_texcoords=False, export_animations=False)
# .blend dosyasında modeller yan yana dursun
x = 0
for o in list(bpy.data.objects):
    if o.parent: continue
    if o.name.startswith('land_'):
        p = LV['solids'][int(o.name[5:])]; o.location = (p['x'], -p['z']+40, p['y'])
    elif o.name != 'hero': x += 6; o.location = ((x % 48)-24, -10-(x//48)*8, 0)
bpy.ops.wm.save_as_mainfile(filepath=f'{HERE}/bulut_feneri.blend', compress=True)
