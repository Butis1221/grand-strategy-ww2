"""Compile geographic provinces into axial cells. Requires scipy and shapely 2."""
import json,math
import numpy as np
from shapely import Polygon,contains_xy
from scipy.optimize import linear_sum_assignment
from scipy.spatial.distance import cdist
from pathlib import Path

data=json.loads(Path('public/data/europe1939.json').read_text())
provs=data['provinces']
pitch=68
cells=[(i-j//2,j) for j in range(1,57) for i in range(1,65)]
xy=np.array([((q+r*.5)*pitch,r*pitch*math.sqrt(.75)) for q,r in cells])
labels=np.full(len(cells),-1)
for i in sorted(range(len(provs)),key=lambda i:provs[i]['kind']=='land'):
    for rings in provs[i]['poly']:
        p=Polygon(*[np.reshape(rings[0],(-1,2)),[np.reshape(h,(-1,2)) for h in rings[1:]]])
        labels[contains_xy(p,*xy.T)]=i
# Preserve every named location exactly once, even for small islands and enclaves.
cost=cdist([(p['x'],p['y']) for p in provs],xy)**2
cost+=np.where(np.arange(len(provs))[:,None]==labels,0,1300)
cost+=np.where(np.array([p['kind']=='sea' for p in provs])[:,None]!=np.array([j>=0 and provs[j]['kind']=='sea' for j in labels]),3200,0)
rows,cols=linear_sum_assignment(cost)
labels[cols]=rows
anchors=set(cols)
tiles=[[q,r,provs[i]['id'],int(k in anchors)] for k,((q,r),i) in enumerate(zip(cells,labels)) if i>=0]
Path('src/data/hex.json').write_text(json.dumps(dict(pitch=pitch,tiles=tiles),separators=(',',':'))+'\n')
print(len(tiles),'cells',len(anchors),'named')
