#!/usr/bin/env python3
"""
Build the Europe 1939 province map.

Inputs (data-src/):
  world_1938.geojson  - historical country borders (aourednik/historical-basemaps, GPL-3.0)
  countries-50m.geojson - Natural Earth 1:50m admin-0 (public domain), unioned for detailed coastlines
  provinces.txt       - province seed cities with 1 Sep 1939 owners, terrain and flags

Method:
  1. Project everything with a Lambert Conformal Conic projection centred on Europe.
  2. Country regions = 1938 borders, coastlines taken from Natural Earth land.
  3. Inside each country region, each seed city gets its Voronoi cell -> province.
  4. Sea zones = Voronoi cells of sea seeds clipped to water.
  5. Adjacency = provinces whose shapes touch, plus manual strait crossings.

Output: public/data/europe1939.json
"""
import json, math, os, sys
import numpy as np
import shapely
from shapely.geometry import shape, Point, MultiPoint, Polygon, MultiPolygon, box, GeometryCollection
from shapely.ops import unary_union, nearest_points
from shapely.strtree import STRtree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'data-src')
OUT = os.path.join(ROOT, 'public', 'data', 'europe1939.json')

# ---------- projection: Lambert Conformal Conic ----------
PHI1, PHI2, PHI0, LAM0 = map(math.radians, (35.0, 65.0, 50.0, 20.0))
N = math.log(math.cos(PHI1) / math.cos(PHI2)) / math.log(math.tan(math.pi / 4 + PHI2 / 2) / math.tan(math.pi / 4 + PHI1 / 2))
F = math.cos(PHI1) * math.tan(math.pi / 4 + PHI1 / 2) ** N / N
RHO0 = F / math.tan(math.pi / 4 + PHI0 / 2) ** N
R_EARTH_KM = 6371.0

def lcc(lon, lat):
    lon = np.radians(np.asarray(lon, dtype=float)); lat = np.radians(np.asarray(lat, dtype=float))
    rho = F / np.tan(np.pi / 4 + lat / 2) ** N
    th = N * (lon - LAM0)
    return rho * np.sin(th), RHO0 - rho * np.cos(th)

# map frame: bounding box of these geographic points
FRAME_PTS = [(-14, 27), (-25, 63.2), (-25, 66.8), (20, 72.3), (45, 72.5), (62, 58), (62, 36), (52, 25.4), (10, 25.4), (-5, 25.4)]
fx, fy = lcc([p[0] for p in FRAME_PTS], [p[1] for p in FRAME_PTS])
XMIN, XMAX, YMIN, YMAX = fx.min(), fx.max(), fy.min(), fy.max()
WIDTH = 4400.0
SCALE = WIDTH / (XMAX - XMIN)
HEIGHT = (YMAX - YMIN) * SCALE
KM_PER_PX = R_EARTH_KM / SCALE

def to_px(lon, lat):
    x, y = lcc(lon, lat)
    return (x - XMIN) * SCALE, (YMAX - y) * SCALE

def project_geom(g):
    return shapely.make_valid(shapely.transform(g, lambda c: np.column_stack(to_px(c[:, 0], c[:, 1]))))

FRAME = box(0, 0, WIDTH, HEIGHT)
GEO_CLIP = box(-30, 18, 110, 74)

def polys(g):
    if g.is_empty: return []
    if isinstance(g, Polygon): return [g]
    if isinstance(g, MultiPolygon): return list(g.geoms)
    if isinstance(g, GeometryCollection):
        out = []
        for x in g.geoms: out += polys(x)
        return out
    return []

def clean(g, min_area=1.0):
    g = shapely.make_valid(g)
    ps = [p for p in polys(g) if p.area >= min_area]
    if not ps: return Polygon()
    return unary_union(ps)

# ---------- load sources ----------
print('loading sources...')
# Natural Earth 1:50m admin-0 polygons, unioned -> land with detailed coastlines
land_raw = json.load(open(os.path.join(SRC, 'countries-50m.geojson')))
def sane_parts(g):
    # drop rings that wrap around the antimeridian (Russia) - they would cover the Arctic Ocean
    out = []
    for p in polys(shapely.make_valid(g)):
        minx, miny, maxx, maxy = p.bounds
        if maxx - minx < 180: out.append(p)
    return unary_union(out) if out else Polygon()
# Natural Earth's Russia rings are broken north of 64N (they cover the Barents/Kara Sea);
# there we use the outline of the USSR from the 1938 dataset instead.
ARCTIC_FIX = box(27, 64, 110, 74)
_hist_tmp = json.load(open(os.path.join(SRC, 'world_1938.geojson')))
_ussr = next(shapely.make_valid(shape(f['geometry'])) for f in _hist_tmp['features'] if f['properties'].get('NAME') == 'USSR')
land_parts = []
for f in land_raw['features']:
    g = shape(f['geometry'])
    if not g.intersects(GEO_CLIP): continue
    g = sane_parts(g).intersection(GEO_CLIP)
    if f['properties'].get('name') == 'Russia': g = g.difference(ARCTIC_FIX)
    land_parts.append(g)
land_parts.append(_ussr.intersection(ARCTIC_FIX))
land_geo = unary_union(land_parts)
LAND = clean(project_geom(land_geo).intersection(FRAME), 2.0)

hist = json.load(open(os.path.join(SRC, 'world_1938.geojson')))
# overlapping / anachronistic features in the 1938 dataset folded into the right country
MERGE_NAMES = {'Hail': 'Saudi Arabia', 'Hejaz': 'Saudi Arabia', 'Israel': 'Mandatory Palestine (GB)'}
countries = []
for i, f in enumerate(hist['features']):
    if not f['geometry']: continue
    g = shapely.make_valid(shape(f['geometry']))
    if not g.intersects(GEO_CLIP): continue
    g = g.intersection(GEO_CLIP)
    name = f['properties'].get('NAME') or f'unnamed_{i}'
    name = MERGE_NAMES.get(name, name)
    countries.append((name, clean(project_geom(g), 0.5)))
# merge features that share a canonical name
merged = {}
for name, g in countries:
    merged[name] = unary_union([merged[name], g]) if name in merged else g
countries = list(merged.items())
# make regions disjoint: smaller features win overlaps
countries.sort(key=lambda t: t[1].area)
taken = Polygon(); regions = []
for name, g in countries:
    g2 = clean(g.difference(taken), 0.5)
    if g2.is_empty: continue
    regions.append([name, g2]); taken = unary_union([taken, g2])

# coastline from Natural Earth: region = land ∩ historical region; land outside any region joins the nearest one
print('fitting regions to coastline...')
hist_union = unary_union([g for _, g in regions])
for r in regions:
    r[1] = clean(r[1].intersection(LAND), 0.5)
leftover = clean(LAND.difference(hist_union), 0.3)
rtree = STRtree([g for _, g in regions])
orphan = []
for piece in polys(leftover):
    idx = rtree.nearest(piece)
    d = regions[idx][1].distance(piece)
    if d < 40: regions[idx][1] = unary_union([regions[idx][1], piece])
    else: orphan.append(piece)
# far-away islands (e.g. Malta) become their own regions; seeds decide their owner
for k, piece in enumerate(orphan):
    regions.append([f'island_{k}', piece])
orphan = []
regions = [r for r in regions if not r[1].is_empty]

# ---------- seeds ----------
land_seeds, sea_seeds = [], []
for line in open(os.path.join(SRC, 'provinces.txt'), encoding='utf-8'):
    line = line.strip()
    if not line or line.startswith('#'): continue
    parts = line.split(';')
    if parts[0] == 'sea':
        _, sid, name, lat, lon = parts[:5]
        x, y = to_px(float(lon), float(lat))
        sea_seeds.append(dict(id=sid, name=name, kind='sea', pt=Point(float(x), float(y)), lat=float(lat), lon=float(lon)))
        continue
    sid, name, lat, lon, owner, terrain = parts[:6]
    flags = parts[6].split() if len(parts) > 6 else []
    modern = None
    for p in parts[7:]:
        if p.startswith('modern='): modern = p[7:]
    x, y = to_px(float(lon), float(lat))
    land_seeds.append(dict(id=sid, name=name, kind='land', owner=owner, terrain=terrain, flags=flags, modern=modern,
                           pt=Point(float(x), float(y)), lat=float(lat), lon=float(lon)))
ids = [s['id'] for s in land_seeds + sea_seeds]
dups = {i for i in ids if ids.count(i) > 1}
if dups: sys.exit(f'duplicate ids: {dups}')
print(f'{len(land_seeds)} land seeds, {len(sea_seeds)} sea seeds')

# assign seeds to regions (snap seeds that fall in the sea to the nearest land)
rtree = STRtree([g for _, g in regions])
groups = {i: [] for i in range(len(regions))}
for s in land_seeds:
    hits = [int(i) for i in rtree.query(s['pt'], predicate='within')]
    if hits:
        gi = hits[0]
    else:
        gi = int(rtree.nearest(s['pt']))
        d = regions[gi][1].distance(s['pt'])
        if d > 40: print(f"  WARN seed {s['id']} is {d:.0f}px from land")
        s['pt'] = nearest_points(regions[gi][1], s['pt'])[0]
        # nudge inside
        s['pt'] = Point(s['pt'].x + 0.01, s['pt'].y + 0.01)
    groups[gi].append(s)

# unseeded regions merge into nearest seeded region (Andorra, Monaco, ...) or become neutral land
seeded = [i for i in groups if groups[i]]
seeded_tree = STRtree([regions[i][1] for i in seeded])
neutral = list(orphan)
for i in list(groups):
    if groups[i]: continue
    j = seeded[int(seeded_tree.nearest(regions[i][1]))]
    if regions[j][1].distance(regions[i][1]) < 25:
        regions[j][1] = unary_union([regions[j][1], regions[i][1]])
    else:
        neutral.append(regions[i][1])
    del groups[i]

# ---------- Voronoi within each region ----------
print('computing provinces...')
province_geom = {}
for gi, seeds in groups.items():
    rg = regions[gi][1]
    if len(seeds) == 1:
        province_geom[seeds[0]['id']] = rg; continue
    vor = shapely.voronoi_polygons(MultiPoint([s['pt'] for s in seeds]), extend_to=rg.envelope.buffer(200))
    cells = list(vor.geoms)
    for s in seeds:
        cell = next((c for c in cells if c.contains(s['pt'])), None)
        if cell is None: cell = min(cells, key=lambda c: c.distance(s['pt']))
        province_geom[s['id']] = clean(cell.intersection(rg), 0.5)

# enclaves: small area around the seed, carved out of neighbours
for s in land_seeds:
    if 'E' not in s['flags']: continue
    disc = s['pt'].buffer(9.0)
    area = clean(disc.intersection(LAND), 0.2)
    for k in list(province_geom):
        if k != s['id'] and province_geom[k].intersects(area):
            province_geom[k] = clean(province_geom[k].difference(area), 0.5)
    province_geom[s['id']] = area

# sea zones
SEA = clean(FRAME.difference(LAND), 1.0)
vor = shapely.voronoi_polygons(MultiPoint([s['pt'] for s in sea_seeds]), extend_to=FRAME.buffer(500))
cells = list(vor.geoms)
for s in sea_seeds:
    cell = next(c for c in cells if c.contains(s['pt']))
    g = clean(cell.intersection(SEA), 4.0)
    # keep only the water body that holds the seed, plus pieces connected to it via the cell
    province_geom[s['id']] = g

# ---------- adjacency ----------
print('computing adjacency...')
all_seeds = land_seeds + sea_seeds
order = [s['id'] for s in all_seeds if not province_geom[s['id']].is_empty]
for s in all_seeds:
    if province_geom[s['id']].is_empty: print('  WARN empty province', s['id'])
geoms = [province_geom[i] for i in order]
kinds = {s['id']: s['kind'] for s in all_seeds}
tree = STRtree(geoms)
adj = {i: set() for i in order}
for a, ga in enumerate(geoms):
    for b in tree.query(ga.buffer(1.5)):
        b = int(b)
        if b == a: continue
        ia, ib = order[a], order[b]
        tol = 1.0 if kinds[ia] == kinds[ib] else 2.5
        if ga.distance(geoms[b]) <= tol:
            adj[ia].add(ib); adj[ib].add(ia)

MANUAL_LINKS = [
    ('reggio', 'catania'),        # Strait of Messina
    ('kobenhavn', 'odense'),      # Great Belt
    ('odense', 'aarhus'),         # Little Belt
    ('kerch', 'krasnodar'),       # Kerch Strait
    ('istanbul', 'bursa'),        # Bosporus
    ('gibraltar', 'tetuan'),      # Strait of Gibraltar
    ('ajaccio', 'sassari'),       # Strait of Bonifacio
    ('dover', 'dunkerque'),       # not a land link; removed below if both exist (kept out on purpose)
]
for a, b in MANUAL_LINKS:
    if (a, b) == ('dover', 'dunkerque'): continue
    if a in adj and b in adj:
        adj[a].add(b); adj[b].add(a)

# ---------- export ----------
def ring_coords(r):
    c = np.asarray(r.coords)
    return [round(float(v), 1) for v in c[:-1].ravel()]

def export_geom(g, tol=0.7):
    g = g.simplify(tol, preserve_topology=True)
    out = []
    for p in polys(g):
        if p.area < 0.8: continue
        rings = [ring_coords(p.exterior)] + [ring_coords(h) for h in p.interiors if Polygon(h).area > 0.8]
        if len(rings[0]) >= 6: out.append(rings)
    return out

provinces = []
for s in all_seeds:
    g = province_geom[s['id']]
    if g.is_empty: continue
    center = s['pt'] if g.contains(s['pt']) else g.representative_point()
    if s['kind'] == 'sea':
        center = g.representative_point() if not g.contains(s['pt']) else s['pt']
    largest = max(polys(g), key=lambda p: p.area)
    p = dict(id=s['id'], name=s['name'], kind=s['kind'],
             x=round(center.x, 1), y=round(center.y, 1),
             lat=s['lat'], lon=s['lon'],
             area=round(g.area * KM_PER_PX ** 2),
             poly=export_geom(g, 0.6 if s['kind'] == 'land' else 1.2),
             adj=sorted(adj[s['id']]))
    if s['kind'] == 'land':
        fl = s['flags']
        p.update(owner=s['owner'], terrain=s['terrain'],
                 capital='C' in fl, city='K' in fl, port='P' in fl, naval='N' in fl, oil='O' in fl, res='R' in fl,
                 ind=next((int(f[1]) for f in fl if len(f) == 2 and f[0] == 'I' and f[1].isdigit()), 0),
                 fort=next((int(f[1]) for f in fl if len(f) == 2 and f[0] == 'F' and f[1].isdigit()), 0))
        if s['modern']: p['modern'] = s['modern']
        # coastal land provinces are those next to a sea zone
        p['coastal'] = any(kinds[n] == 'sea' for n in adj[s['id']])
    provinces.append(p)

# shared borders between neighbouring land provinces (drawn as nation / province borders)
print('extracting shared borders...')
edges = []
land_ids = [i for i in order if kinds[i] == 'land']
for a in land_ids:
    for b in adj[a]:
        if kinds[b] != 'land' or b < a: continue
        seg = province_geom[a].boundary.intersection(province_geom[b].buffer(0.9))
        lines = []
        for part in getattr(seg, 'geoms', [seg]):
            if part.geom_type == 'LineString' and part.length > 1.5: lines.append(part)
            elif part.geom_type == 'MultiLineString': lines += [l for l in part.geoms if l.length > 1.5]
        if not lines: continue
        merged = shapely.line_merge(shapely.MultiLineString(lines)) if len(lines) > 1 else lines[0]
        for l in getattr(merged, 'geoms', [merged]):
            l = l.simplify(0.6)
            c = np.asarray(l.coords)
            if len(c) >= 2: edges.append([a, b, [round(float(v), 1) for v in c.ravel()]])
print(f'  {len(edges)} border segments')

neutral_geom = clean(unary_union(neutral), 2.0) if neutral else Polygon()
out = dict(
    meta=dict(name='Europe 1939', width=round(WIDTH), height=round(HEIGHT), kmPerPx=round(KM_PER_PX, 4),
              projection=dict(type='lcc', parallels=[35, 65], origin=[20, 50], xmin=XMIN, ymax=YMAX, scale=SCALE),
              sources=['Natural Earth 1:50m admin-0 (public domain)',
                       'historical-basemaps world_1938 by A. Ourednik (GPL-3.0)']),
    provinces=provinces,
    neutral=export_geom(neutral_geom, 1.0) if not neutral_geom.is_empty else [],
    edges=edges,
)
from build_relief import water
water(out)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w', encoding='utf-8') as fh:
    json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
nl = sum(1 for p in provinces if p['kind'] == 'land'); ns = len(provinces) - nl
isolated = [p['id'] for p in provinces if p['kind'] == 'land' and not any(kinds[n] == 'land' for n in p['adj'])]
print(f'wrote {OUT}: {nl} land, {ns} sea, {os.path.getsize(OUT)/1e6:.2f} MB, {WIDTH:.0f}x{HEIGHT:.0f}px, {KM_PER_PX:.2f} km/px')
print('land provinces with no land neighbour (islands):', isolated)
