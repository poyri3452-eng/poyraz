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
    r = dict(matte=.85, soft=.95, terrain=.9, gloss=.12, crystal=.15, glow=.5).get(n, .9)
    b.inputs['Roughness'].default_value = r
    if n in ('glow', 'crystal'):
        m.node_tree.links.new(a.outputs[0], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = 2.5 if n == 'glow' else .35
    MATS[n] = m; return m

class M:
    """Parça parça model kurucu."""
    def __init__(s): s.p = []; s.uv = {}; s.mv = {}
    def u(s, mode, size=1.6, slant=1., turn=False, off=0.):
        """Son parçanın doku yerleşimi: cyl = dikey eksen çevresinde, box = en baskın yöne göre."""
        s.uv[len(s.p)-1] = (mode, size, slant, turn, off); return s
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
        g = random.Random(int(abs(c[0])*991+h*577+r*313)); w = [g.uniform(.72, 1.12) for _ in range(n)]; sl = [g.uniform(-.09, .09) for _ in range(n)]; tx, tz = g.uniform(-.35, .35)*r, g.uniform(-.35, .35)*r
        pr = [(r*.8, 0, 0), (r, h*.45, 0), (r*.93, h*.68, 1), (r*.16, h, .25)]; V, F = [], []
        for q, y, k in pr: V += [(q*w[i]*math.cos(i/n*math.tau)+tx*(y == h), y+sl[i]*h*k, q*w[i]*math.sin(i/n*math.tau)+tz*(y == h)) for i in range(n)]
        V = rot(V, e)+np.array(c); W, G = [], []
        W += [V[3*n+i] for i in range(n)]; G.append(tuple(range(n)))
        for j in range(3):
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
    def make(s, name, origin=(0, 0, 0), parent=None, ao=1., aod=1.2, ground=False, scale=1, tag=False):
        V, F, C, mi, smo = [], [], [], [], []; names = []; k = 0
        for i, (v, f, c, m, sh) in enumerate(s.p):
            if m not in names: names.append(m)
            if i in s.mv: v = rot(v, (0, s.mv[i][1], 0))+np.array(s.mv[i][0])
            V.append(v*scale); C.append(c); F += [tuple(i+k for i in q) for q in f]
            mi += [names.index(m)]*len(f); smo += [sh]*len(f); k += len(v)
        V = np.concatenate(V)-np.array(origin); C = np.concatenate(C); B = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
        me = bpy.data.meshes.new(name); me.from_pydata(B, [], F)
        for n in names: me.materials.append(mat(n))
        me.polygons.foreach_set('material_index', mi); me.polygons.foreach_set('use_smooth', smo)
        bm = bmesh.new(); bm.from_mesh(me)
        # dış yüzeyler her zaman dışarı baksın
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); me.update()
        if s.uv:
            L = me.uv_layers.new(name='UVMap').data; pi = np.repeat(np.arange(len(s.p)), [len(q[1]) for q in s.p]); W = np.concatenate([q[0] for q in s.p])
            for fc in me.polygons:
                q = s.uv.get(int(pi[fc.index]))
                if not q: continue
                mode, size, sl, turn, off = q; P = W[list(fc.vertices)]; n = np.abs(np.cross(P[1]-P[0], P[2]-P[0]))
                if mode == 'cyl':
                    a = np.arctan2(P[:, 2], P[:, 0]); c = P.mean(0); a0 = math.atan2(c[2], c[0]); a = a0+(a-a0+math.pi) % math.tau-math.pi
                    U = np.stack([-a/math.tau*sl, P[:, 1]/size], 1)          # slant = çevredeki döşeme sayısı
                else:
                    j = int(np.argmax(n)); U = P[:, [(2, 1), (0, 2), (0, 1)][j]]/size
                if turn: U = U[:, ::-1]
                for li, uvc in zip(fc.loop_indices, U+off): L[li].uv = uvc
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
            g = (1-np.clip(occ*ao, 0, .85))[:, None]; C = np.concatenate([C[:, :2], g], 1) if tag else C*(g*(1+.12*(1-g)*np.array([1, .2, .6])))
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
        ey.ball((q*.175, 1.105, .394), (.05, .07, .034), '#7a3f12', 'gloss', 3, (-.08, q*.38, 0)); ey.ball((q*.178, 1.112, .404), (.03, .046, .03), '#0a0610', 'gloss', 2, (-.08, q*.38, 0)); ey.ball((q*.175+.022, 1.165, .419), (.026, .032, .014), WH, 'glow', 2); ey.ball((q*.175-.02, 1.075, .421), (.014, .016, .008), '#ffd9a0', 'glow', 1)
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
    c = PAL[p['w']]; r = p['r']; tier = p['kind'] == 'tier'; n = int(max(84, r*20)); A = np.arange(n)/n*math.tau; R = outline(p, A); o = p['id']*3.7
    ca, sa = np.cos(A), np.sin(A); rows, tag = [], []
    def ring(k, y, t): rows.append(np.stack([R*k*ca, np.broadcast_to(y, n).astype(float), R*k*sa], 1)); tag.extend([t]*n)
    nt = max(8, int(r*2.2))
    for i in range(nt): ring((i+.02)/nt*.95, 0, 0)
    for k, y in ((.97, -.03), (.99, -.1), (1.005, -.24)): ring(k, y, 0)
    cir = np.stack([ca, sa*0, sa], 1)*r; drip = np.clip(.2+.45*ns(cir, .9, o)+.22*ns(cir, 2.7, o+4), .05, .7); jag = .028*ns(cir, 1.1, o+7)+.016*ns(cir, 3.1, o+2)
    for q in (-1, -2, -3): rows[q][:, [0, 2]] *= (1+jag*(.4, 1, .75)[q])[:, None]
    for k, y in ((1.004, -.24-drip*.6), (.985, -.24-drip), (.965, -.24-drip*.95)): ring(k, y, 1); rows[-1][:, [0, 2]] *= (1+jag)[:, None]
    if tier:
        for y in (-.9, -1.2, -1.5, -1.9): ring(.965+(.02 if y < -1.3 else 0), y, 2)
    else:
        dep = r*1.05+1.5; m = 40
        for i in range(m+1):
            t = i/m; ring(max(.004, .95*(1-t**1.5)**.9), -.75-dep*t, 2)
    V = np.concatenate(rows); T = np.array(tag); Y = V[:, 1].copy()
    pl = np.hypot(V[:, 0], V[:, 2])/r
    f = T == 0; V[f, 1] += (.05*ns(V[f], .5, o)+.03*ns(V[f], 1.4, o+3))*(pl[f] < .95)
    k = T == 2; rad = np.array([1.]); w = V[k]
    if not tier:
        d = (-w[:, 1]-.75)/dep; an = np.arctan2(w[:, 2], w[:, 0]); st = np.stack([w[:, 0], w[:, 1]*.35, w[:, 2]], 1)
        big = ns(st, 2.6/r, o); med = ns(st, .55, o); rid = 1-2*np.abs(ns(st, .9, o+9)); fine = 1-2*np.abs(ns(w, 2.1, o+3)); step = (d*6+big*1.6+.3*med) % 1
        led = sm(.0, .25, step)*sm(1., .7, step)
        s = 1+(.55*big+.26*med+.13*rid+.05*fine+.13*(led-.5))*sm(-.02, .05, d)
        w[:, 0] *= s; w[:, 2] *= s; w[:, 0] += big*r*.22*d; w[:, 1] += (.6*med+1.6*big*d+.35*rid)*sm(0, .2, d); V[k] = w
    F = [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(len(rows)-1) for i in range(n)]
    F.append(tuple(range(n))[::-1])
    def col(V):
        b = ns(V, 1.1, o+5); w = np.zeros(len(V))
        if not tier:
            dd = np.full(len(V), 9.)
            for q in p['path']:
                ux, uz = math.cos(q), math.sin(q); al = V[:, 0]*ux+V[:, 2]*uz; pe = np.abs(-V[:, 0]*uz+V[:, 2]*ux+.45*np.sin(al*.9+o)*sm(0, 3, al))
                dd = np.where(al > 0, np.minimum(dd, pe), dd)
            dd = np.minimum(dd, np.hypot(V[:, 0], V[:, 2])-.7); w = sm(1.05, .55, dd+.3*b)*(pl < .97)
        return np.stack([w, (T == 2)*1., np.ones(len(V))], 1)       # yol, kaya, ortam gölgesi
    M().raw(V, F, col, 'terrain').make(f"land_{p['id']}", (0, 0, 0), None, .8, 2.4, tag=True)

# ------------------------------------------------------------------ Süsler
def props():
    # orman mantarı: eğri sap, etek, altta lameller, düzensiz benekli şapka
    def bend(V): t = sm(0, 1.3, V[:, 1]); return V+np.stack([.13*t, 0*t, .05*t], 1)
    k = M(); k.lathe([(.001, -.05), (.24, -.03), (.27, .08), (.2, .22), (.145, .45), (.125, .72), (.13, .95)], lambda V: mix('#b59f7c', '#f4ead6', sm(.0, .4, V[:, 1]+.18*ns(V*np.array([1, .3, 1]), 7))), n=24)
    k.lathe([(.13, .74), (.2, .68), (.27, .6), (.26, .59), (.15, .7)], '#eee2cb', n=28)
    n = 72; A = np.arange(n)/n*math.tau; rows = [np.stack([r0*np.cos(A), y+(.035*(np.arange(n) % 2) if .15 < r0 < .8 else 0)*np.ones(n), r0*np.sin(A)], 1) for r0, y in ((.12, .93), (.25, .87), (.45, .84), (.65, .83), (.79, .84), (.86, .87))]
    k.raw(np.concatenate(rows), [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(5) for i in range(n)], lambda V: mix('#8f7553', '#e9dabd', sm(.84, .9, V[:, 1])), smooth=False)
    k.lathe([(.86, .87), (.9, .91), (.885, .98), (.8, 1.1), (.65, 1.22), (.45, 1.31), (.22, 1.36), (.001, 1.375)], lambda V: mix(mix('#d9501e', '#a3140c', sm(.88, 1.12, V[:, 1])), '#5e0a08', np.clip(.35*ns(V, 5)+.1, 0, 1)), 'cap', 56)
    r4 = random.Random(9)
    for i in range(46):
        q = math.sqrt((i+.5)/46)*.86; a = i*2.4+r4.random()*.5; y = float(np.interp(q, [0, .22, .45, .65, .8, .885], [1.375, 1.36, 1.31, 1.22, 1.1, .98])); z = r4.uniform(.018, .05)*(1.15-.5*q)
        k.ball((q*math.cos(a), y+.004, q*math.sin(a)), (z*r4.uniform(.8, 1.5), z*.55, z*r4.uniform(.8, 1.5)), '#f1e6cf', 'matte', 1, (0, a, 0), warp=lambda V: V+np.stack([ns(V, 23)]*3, 1)*.012)
    k.p = [(bend(V), F, C, m, sh) for V, F, C, m, sh in k.p]; k.make('mushroom', ao=.85, aod=.6, ground=True)
    # kristaller
    g = M()
    for x, z, h, r, tx, tz in ((0, 0, 2.3, .36, .05, .04), (.42, .1, 1.5, .25, -.05, -.35), (-.4, .12, 1.25, .23, .1, .38), (.05, .42, 1.05, .2, .4, 0), (-.1, -.4, 1.35, .22, -.33, .1)):
        g.gem((x, -.1, z), h, r, lambda V: mix('#7a4bff', '#7ff6ff', sm(0, 1.9, V[:, 1]+.25*V[:, 0])), (tx, 0, tz))
    g.ball((0, 0, 0), (.8, .18, .75), '#6b5bc4', sub=2); g.make('crystal', ao=.5, aod=.6)
    # ---- yapılar: taş, ahşap, saz ve kiremit (dokular tex/ klasöründe, malzeme adı b_<doku>)
    r5 = random.Random(5)
    def rough(k, f=1.3, o=0): return lambda V: V+np.stack([ns(V, f, o), ns(V, f, o+7)*.4, ns(V, f, o+13)], 1)*k
    def stone(m, c, d, col='#ffffff', e=(0, 0, 0), bev=.05, tex='b_jsw', size=1.7, k=.035, cut=3):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: v.co = Vector(np.array(v.co)*d)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2, affect='EDGES', profile=.6); bmesh.ops.subdivide_edges(bm, edges=[q for q in bm.edges if q.calc_length() > .25], cuts=cut, use_grid_fill=True)
        V, F = m._bm(bm); V = rough(k, 2.2, r5.random()*50)(V); m.raw(rot(V, e)+np.array(c), F, col, tex, True).u('box', size, off=r5.random()*7); return m
    def plank(m, c, d, col='#ffffff', e=(0, 0, 0), turn=False, bev=.015):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: v.co = Vector(np.array(v.co)*d)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=1, affect='EDGES'); V, F = m._bm(bm, e=e, c=c); return m.raw(V, F, col, 'b_planks', False).u('box', 1.5, turn=turn, off=r5.random()*7)
    def door(m, x, y, z, w, h, ya=0):                       # taş çerçeveli tahta kapı
        q = M(); n = 5
        for i in range(n): plank(q, ((i+.5)/n*w-w/2, h/2-.02*abs(i-2), 0), (w/n*.96, h-.05*abs(i-2), .07), ('#c9b196', '#b59c80', '#d6bfa4')[i % 3], turn=True)
        for t in (.22, .75): q.box((-.03, h*t, .05), (w*.86, .06, .03), '#2a2622', bev=.008)
        q.ball((w*.32, h*.48, .08), .035, '#3a332b', 'gloss', 2)
        for s0 in (-1, 1):
            for j in range(4): stone(q, (s0*(w/2+.08), (j+.5)*h/4, 0), (.2+.05*(j % 2), h/4*.95, .24), '#cfc6b8', cut=1, k=.02)
        for j in range(5):
            t = (j-2)*.3; stone(q, ((w/2+.06)*math.sin(t)*1.6, h+.04+.13*math.cos(t*1.7), 0), (.25, .24, .26), '#d8cfc0', (0, 0, -t*.8), cut=1, k=.02)
        put(m, q, (x, y, z), ya)
    def window(m, x, y, z, w, h, ya=0, shut=True):          # içi ışıklı, çıtalı pencere
        q = M().box((0, 0, -.01), (w, h, .05), '#ffcf7a', 'glow', .01)
        for a, b, c, d in ((0, h/2, w+.14, .08), (0, -h/2, w+.2, .1), (0, 0, w, .035)): plank(q, (a, b, .03), (c, d, .1), '#a58c70')
        for a in (-w/2, 0, w/2): plank(q, (a, 0, .03), (.08 if a else .035, h, .1), '#a58c70', turn=True)
        if shut:
            for s0 in (-1, 1):
                for j in range(3): plank(q, (s0*(w/2+.09+j*.085), 0, .05), (.08, h*1.02, .035), '#6f8f8a', turn=True)
        put(m, q, (x, y, z), ya)
    def put(m, q, c, ya):
        for i, (V, F, C, mt, sh) in enumerate(q.p):
            m.p.append((V, F, C, mt, sh)); k = len(m.p)-1
            if i in q.uv: m.uv[k] = q.uv[i]
            m.mv[k] = (c, ya)
    # taş kemer
    a = M()
    for i in range(13): t = i/12*math.pi; stone(a, (-2.1*math.cos(t), .9+2.1*math.sin(t), 0), (.6+.12*r5.random(), .54, .8+.1*r5.random()), ('#d9d2e6', '#c9c1da', '#e6e0ee')[i % 3], (0, 0, math.pi/2-t), .07)
    for q in (-1, 1): stone(a, (q*2.1, .3, 0), (.9, .98, 1.05), '#cfc7de', bev=.08); a.gem((q*2.3, .7, .35), .5, .1, '#7ff6ff', (.3, 0, -q*.4))
    a.gem((0, 3.2, 0), .8, .17, '#8ff8ff').gem((.16, 3.18, .05), .5, .12, '#8ff8ff', (0, 0, -.4)).gem((-.15, 3.18, -.03), .45, .11, '#8ff8ff', (0, 0, .45)); a.make('arch', ao=.7, aod=.8, ground=True)
    # yıkık sütun
    q = M(); y = 0
    for i, (h, r) in enumerate(((.42, .56), (.5, .43), (.46, .41), (.4, .42))): stone(q, (.05*math.sin(i*2), y+h/2, .04*math.cos(i*3)), (r*1.75, h*.98, r*1.75), ('#b9b8c4', '#a5a4b4', '#c6c5cf', '#9c9bac')[i], (0, i*.5, .04*(i % 2)), .09, k=.06); y += h
    stone(q, (.62, .12, .4), (.5, .3, .42), '#a9a8b6', (.3, .8, .2), .07, k=.06); q.box((0, 1.2, .37), (.07, .3, .04), '#7fe8ff', 'glow', .015); q.make('pillar', ao=.7, aod=.6, ground=True)
    # ahşap yol lambası (feneri taranmış model)
    l = M(); plank(l, (0, .72, 0), (.1, 1.5, .1), '#b89f84', turn=True); plank(l, (.17, 1.4, 0), (.5, .07, .07), '#b89f84'); plank(l, (.13, 1.24, 0), (.3, .05, .05), '#a89076', (0, 0, .8))
    stone(l, (0, .05, 0), (.3, .2, .3), '#bdb6aa', cut=1); l.tube([(.34, 1.38, 0), (.34, 1.3, 0)], [.008, .008], '#2a2622', n=5).ball((.34, 1.11, 0), (.045, .06, .045), '#ffc65a', 'glow', 2); l.make('lamp', ao=.4, aod=.3, ground=True)
    # saz çatılı taş ev
    h = M(); wx, wz, wy = 1.62, 1.28, 1.72
    def shell(ax, az, y, n=72, pw=5.):
        A = np.arange(n)/n*math.tau; c, s0 = np.cos(A), np.sin(A); q = (np.abs(c)**pw+np.abs(s0)**pw)**(-1/pw); return np.stack([ax*c*q, np.broadcast_to(y, n).astype(float), az*s0*q], 1)
    def loft(rows): n = len(rows[0]); return np.concatenate(rows), [(j*n+i, (j+1)*n+i, (j+1)*n+(i+1) % n, j*n+(i+1) % n) for j in range(len(rows)-1) for i in range(n)]
    V, F = loft([shell(wx+.12*max(0, 1-y*2.5), wz+.12*max(0, 1-y*2.5), y, pw=9) for y in np.linspace(-.12, wy+.2, 14)]); h.raw(rough(.03, 1.7)(V), F, lambda V: mix('#b7ad98', '#f6ecd8', sm(0, .7, V[:, 1]+.3*ns(V, 1.5))), 'b_cws').u('box', 1.9)
    R0 = [(1.86, 1.52, 1.62), (2.05, 1.72, 1.5), (2.12, 1.79, 1.56), (2.12, 1.79, 1.7)]+[(1.0+1.1*(1-t)**.92, .05+1.72*(1-t)**.92, 1.74+1.72*t**.86) for t in np.linspace(.03, 1, 16)]
    V, F = loft([shell(a, b, y, 96, 4.) for a, b, y in R0]); V += np.stack([ns(V, 1.4), ns(V, 1.1, 3)*1.2, ns(V, 1.4, 6)], 1)*.07+np.stack([V[:, 0]*0, ns(V, 5., 2)*.05, V[:, 0]*0], 1)
    h.raw(V, F, lambda V: mix('#a98a5c', '#ffe2ad', sm(1.4, 3.3, V[:, 1]+.6*ns(V, 1.2, 4))), 'b_thatch').u('cyl', 1.5, 6)
    P = [(x, 3.47+.03*math.sin(x*9), 0) for x in np.linspace(-1.12, 1.12, 14)]; h.tube(P, [.13]+[.17]*12+[.13], '#c9a877', 'b_thatch', 10).u('box', 1.2, turn=True)
    for x in np.linspace(-.95, .95, 7): h.torus((x, 3.47, 0), .175, .018, '#6b5236', n=14, k=5, e=(0, 0, math.pi/2))
    door(h, 0, 0, wz+.05, .74, 1.24); window(h, -1.02, 1.0, wz+.04, .4, .46); window(h, 1.02, 1.0, wz+.04, .4, .46); window(h, wx+.04, 1.0, 0, .46, .5, math.pi/2); window(h, -wx-.04, 1.0, 0, .46, .5, -math.pi/2)
    stone(h, (.95, 2.75, -.45), (.5, 2.2, .5), '#d2c7b4', tex='b_cws', size=1.6, cut=5); stone(h, (.95, 3.88, -.45), (.62, .14, .62), '#b9ae9c', cut=1); h.lathe([(.12, 0), (.14, .26), (.1, .28)], '#a4583a', n=14, c=(.95, 3.93, -.45)); stone(h, (0, -.02, wz+.42), (1.1, .16, .6), '#c2b9aa', cut=2)
    for s0 in (-1, 1): plank(h, (s0*.62, 1.62, wz+.14), (.09, .09, .5), '#8d745a', turn=False)
    h.make('house', ao=.75, aod=.9, ground=True)
    # yel değirmeni
    w = M(); ys = np.linspace(-.12, 3.2, 30); w.lathe([(1.08-.115*y+(.08 if y < .1 else 0), y) for y in ys if y < 1.25], '#efe5d3', 'b_cws', 48).u('cyl', 1.7, 4)
    w.lathe([(1.02-.115*y, y) for y in ys if y > 1.1], lambda V: mix('#fff6e6', '#b39c7c', np.clip(.45+.9*ns(V*np.array([1, .35, 1]), 1.6), 0, 1)*sm(3.2, 1.2, V[:, 1])+.25*sm(2.7, 3.2, V[:, 1])), 'b_wall', 48).u('cyl', 1.7, 3)
    w.p[-1] = (rough(.02, 1.5)(w.p[-1][0]),)+w.p[-1][1:]
    w.lathe([(.7, 3.12), (.98, 3.0), (1.02, 3.08), (.95, 3.24), (.74, 3.62), (.46, 3.98), (.18, 4.26), (.001, 4.34)], lambda V: mix('#a98a5c', '#ffe2ad', sm(3, 4.2, V[:, 1])), 'b_thatch', 48).u('cyl', 1.4, 3)
    door(w, 0, 0, 1.03, .6, 1.12); window(w, 0, 2.15, .82, .28, .34, shut=False); w.tube([(0, 3.1, .3), (0, 3.1, 1.08)], [.09, .08], '#8a735a', n=10); w.make('windmill', ao=.7, aod=1, ground=True)
    b = M().ball((0, 0, 0), (.13, .13, .1), '#3a332b', 'gloss', 2)
    for i in range(4):
        q = M(); plank(q, (0, 1.05, 0), (.07, 2.1, .06), '#a88f74', turn=True)
        for j in range(9): plank(q, (.2, .42+j*.195, .015), (.46, .026, .026), '#b9a187')
        for x in (.21, .42): plank(q, (x, 1.2, .02), (.024, 1.62, .024), '#b9a187', turn=True)
        X, Y0 = np.meshgrid(np.linspace(.02, .41, 6), np.linspace(.44, 1.96, 14)); V = np.stack([X.ravel(), Y0.ravel(), .045+.05*np.sin(X.ravel()/.42*math.pi)*(1+.5*np.sin(Y0.ravel()*6))], 1)
        q.raw(V, [(r0*6+c0, r0*6+c0+1, r0*6+c0+7, r0*6+c0+6) for r0 in range(13) for c0 in range(5)]+[(r0*6+c0+6, r0*6+c0+7, r0*6+c0+1, r0*6+c0) for r0 in range(0)], lambda V: mix('#efe3c8', '#c9b48e', np.clip(.4+ns(V, 3.), 0, 1)), 'matte')
        for V, F, C, mt, sh in q.p: b.p.append((rot(V, (0, 0, i*math.pi/2)), F, C, mt, sh))
        for k0 in q.uv: b.uv[len(b.p)-len(q.p)+k0] = q.uv[k0]
    b.make('blades', ao=0)
    # büyük fener
    f = M(); f.lathe([(1.56, -.2), (1.56, .1), (1.5, .3), (1.36, .5), (1.32, .95), (1.24, 1.0)], '#d8d0c4', 'b_cws', 56).u('cyl', 1.8, 5)
    red = lambda V: ((V[:, 1] > 1.7) & (V[:, 1] < 2.45) | (V[:, 1] > 3.15) & (V[:, 1] < 3.8))*1.
    def paint(V): wr = np.clip(.5+1.1*ns(V*np.array([1, .22, 1]), 2.6), 0, 1); return mix(mix('#fbf3e4', '#c2321f', red(V)), '#8f7d68', wr*.42*(.45+.55*sm(4.4, 1.2, V[:, 1])))
    f.lathe([(1.22-.3*(y-.9)/3.5, y) for y in np.linspace(.9, 4.4, 60)], paint, 'b_wall', 64).u('cyl', 1.8, 4); f.p[-1] = (rough(.02, 1.5)(f.p[-1][0]),)+f.p[-1][1:]
    for y in (1.68, 2.47, 3.13, 3.82): f.torus((0, y, 0), 1.225-.3*(y-.9)/3.5, .025, '#d9cfbf', n=48, k=6)
    f.lathe([(.85, 4.25), (1.02, 4.32), (1.3, 4.44), (1.34, 4.52), (1.3, 4.6), (.001, 4.6)], '#c9c0b2', 'b_jsw', 48).u('cyl', 1.6, 5); f.torus((0, 5.02, 0), 1.24, .026, '#2c2a2a', n=48, k=6).torus((0, 4.82, 0), 1.24, .015, '#2c2a2a', n=48, k=5)
    for i in range(18): a = i/18*math.tau; f.tube([(1.24*math.cos(a), 4.55, 1.24*math.sin(a)), (1.24*math.cos(a), 5.02, 1.24*math.sin(a))], [.017, .017], '#2c2a2a', n=6)
    for i in range(8): a = i/8*math.tau; f.tube([(.74*math.cos(a), 4.55, .74*math.sin(a)), (.74*math.cos(a), 6.05, .74*math.sin(a))], [.035, .035], '#2c2a2a', n=6)
    for y in (4.62, 5.3, 5.98): f.torus((0, y, 0), .74, .03, '#2c2a2a', n=32, k=6)
    f.lathe([(.7, 6.02), (1.06, 5.98), (1.1, 6.05), (.82, 6.42), (.42, 6.86), (.12, 7.12), (.001, 7.16)], '#e8b8a0', 'b_tiles', 48).u('cyl', 1.3, 4); f.ball((0, 7.22, 0), .1, '#3a332b', 'gloss', 2).tube([(0, 7.2, 0), (0, 7.75, 0)], [.02, .012], '#2c2a2a', n=6)
    door(f, 0, .1, 1.33, .72, 1.25); window(f, 0, 2.8, 1.09, .26, .4, shut=False); window(f, 0, 3.98, .99, .24, .34, shut=False)
    f.make('lantern', ao=.7, aod=1.1, ground=True)
    M().ball((0, 0, 0), .5, '#ffd267', 'glow', 3).make('lampcore', ao=0)
    # zıplatan bulutun ışık halkası (bulut gövdeleri oyunda hacimli çizilir)
    P = [(k*.1*math.cos(k*.62), .05, k*.1*math.sin(k*.62)) for k in range(1, 15)]
    M().tube(P, [.02]+[.045]*12+[.02], '#ffd98a', 'glow', 8, .5).make('ring', ao=0)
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
    for i in range(110):
        z = 1-(i+.5)/110*1.7; a = i*2.4; q = math.sqrt(max(0, 1-z*z)); d = np.array([q*math.cos(a), z, q*math.sin(a)])
        if d[2] > .72: continue
        p = np.array([0, .45, 0])+d*.38; j = .75+.5*((i*7) % 11)/11; e.tube([p, p+d*.16*j, p+d*.34*j+np.array([.03*math.sin(i), .04, .03*math.cos(i*3)])], [.034, .022, .003], ('#2c2140', '#3d2c5c', '#211932')[i % 3], 'gloss', n=5)
    for s in (-1, 1): e.ball((s*.15, .53, .4), (.085, .1, .04), '#ffe45c', 'glow', 2, (0, s*.3, 0)); e.ball((s*.14, .52, .437), (.03, .05, .015), DK, 'gloss', 1); e.tube([(s*.05, .62, .44), (s*.15, .67, .43), (s*.25, .74, .37)], [.03]*3, '#1d1430', n=6)
    e.make('foe', ao=.4, aod=.3)
    # uzaktaki balon
    b = M().ball((0, 5, 0), (2, 2.2, 2), lambda V: np.where(((np.floor(np.arctan2(V[:, 2], V[:, 0])/math.tau*12) % 2) == 0)[:, None], lin(CO), lin('#fff1da')), 'soft', 5, warp=lambda V: V*np.stack([1-.35*sm(4.6, 2.8, V[:, 1])]*1+[np.ones(len(V))]+[1-.35*sm(4.6, 2.8, V[:, 1])], 1))
    b.box((0, .9, 0), (.8, .6, .8), '#a8653f', bev=.1)
    for x in (-1, 1):
        for z in (-1, 1): b.tube([(x*.35, 1.1, z*.35), (x*.75, 3.4, z*.75)], [.025, .025], '#5b4a6e', n=5)
    b.make('balloon', ao=.4, aod=1)

hero(); props()
bpy.ops.import_scene.gltf(filepath=f'{HERE}/nature.glb')
for o in list(bpy.data.objects):
    if o.name.startswith('rock'): bpy.data.objects.remove(o)
bpy.ops.import_scene.gltf(filepath=f'{HERE}/scans.glb')
for p in LV['solids']:
    if p['kind'] in ('land', 'tier'): land(p)
print('köşe', sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH'))
bpy.ops.export_scene.gltf(filepath=f'{ROOT}/models.glb', export_format='GLB', export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_texcoords=True, export_animations=False)
# .blend dosyasında modeller yan yana dursun
x = 0
for o in list(bpy.data.objects):
    if o.parent: continue
    if o.name.startswith('land_'):
        p = LV['solids'][int(o.name[5:])]; o.location = (p['x'], -p['z']+40, p['y'])
    elif o.name.split('_')[0] in ('ash', 'oak', 'aspen', 'bare'): o.location = (['ash', 'oak', 'aspen', 'bare'].index(o.name.split('_')[0])*7-10, -60, 0)
    elif o.name != 'hero': x += 6; o.location = ((x % 48)-24, -10-(x//48)*8, 0)
bpy.ops.wm.save_as_mainfile(filepath=f'{HERE}/bulut_feneri.blend', compress=True)
