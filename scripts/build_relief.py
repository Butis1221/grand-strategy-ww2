"""Bake Natural Earth 10m into the game's spherical LCC. See docs/CHANGELOG.md."""
import json, os, sys
from pathlib import Path
import numpy as np
import shapefile
from shapely.geometry import shape, box
from shapely.ops import transform
from rasterio.warp import reproject, Resampling, transform as project
from rasterio import open as raster, Affine
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter

root=Path(__file__).resolve().parents[1]
cache=Path(os.environ.get('NE_DATA',root/'data-src'))
dest=root/'public/data/europe1939.json'
radius=6371000
crs='+proj=lcc +lat_1=35 +lat_2=65 +lat_0=50 +lon_0=20 +R=6371000 +units=m +no_defs'

def water(data):
    meta=data['meta']
    p=meta['projection']
    def xy(x,y):
        x,y=project('EPSG:4326',crs,x,y)
        return (np.array(x)/radius-p['xmin'])*p['scale'],(p['ymax']-np.array(y)/radius)*p['scale']
    frame=box(0,0,meta['width'],meta['height'])
    major=set('Rhine Meuse Seine Loire Elbe Oder Vistula Danube Dnieper Don Volga Neva Po'.split())
    found=set()
    for kind,slug in [('rivers','rivers_lake_centerlines'),('lakes','lakes')]:
        paths=[]
        with shapefile.Reader(str(cache/f'ne_10m_{slug}.zip')) as reader:
            for rec in reader.iterShapeRecords(bbox=(-45,15,110,79)):
                name=rec.record['name_en'] or rec.record['name']
                rank=rec.record['scalerank']
                if rank>6 and name not in major:continue
                geom=transform(xy,shape(rec.shape.__geo_interface__)).buffer(0) if kind=='lakes' else transform(xy,shape(rec.shape.__geo_interface__))
                geom=geom.intersection(frame).simplify(.48)
                for line in getattr(geom,'geoms',[geom]):
                    if line.is_empty or line.length<3:continue
                    if kind=='lakes':
                        if line.area<3 or line.geom_type!='Polygon':continue
                        line=line.exterior
                    elif line.geom_type!='LineString':continue
                    found.add(name)
                    paths.append([name,min(2,rank) if name in major else rank,np.round(np.array(line.coords).flatten(),1).tolist()])
        data[kind]=paths
        print(kind,len(paths))
    assert not major-found,major-found
    credit='Natural Earth 1:10m rivers, lakes and cross-blended relief (public domain)'
    if credit not in meta['sources']:meta['sources'].append(credit)

def bake(data):
    meta=data['meta']
    w,h=meta['width'],meta['height']
    p=meta['projection']
    mask=Image.new('L',(w,h),1)
    pen=ImageDraw.Draw(mask)
    for polygons in [data['neutral']]+[q['poly'] for q in data['provinces'] if q['kind']=='land']:
        for rings in polygons:
            pen.polygon(rings[0],fill=0)
            for hole in rings[1:]:pen.polygon(hole,fill=1)
    distance=distance_transform_edt(np.asarray(mask)).astype('f')
    ocean=np.array([16,43,64])+np.exp(-distance[:,:,None]/23)*[46,92,92]+np.exp(-distance[:,:,None]/2.2)*[73,74,55]
    ocean+=np.exp(-((distance[:,:,None]-5)/.8)**2)*[17,24,25]
    target=root/'public/relief'
    target.mkdir(exist_ok=True)
    raster_path=cache/'HYP_HR_SR_OB_DR.tif'
    step=radius/p['scale']/2
    affine=Affine(step,0,p['xmin']*radius,0,-step,p['ymax']*radius)
    with raster(raster_path) as src:
        import rasterio
        for y in range(0,h*2,2048):
            for x in range(0,w*2,2048):
                a=np.empty((3,min(2048,h*2-y),min(2048,w*2-x)),dtype='uint8')
                reproject(rasterio.band(src,[1,2,3]),a,src_crs='EPSG:4326',dst_crs=crs,
                    dst_transform=affine*Affine.translation(x,y),resampling=Resampling.bilinear)
                rgb=a.transpose(1,2,0).astype('f')
                lum=rgb.mean(axis=2)
                detail=lum-gaussian_filter(lum,8)
                land=rgb*.32+(153+.08*lum+detail*2.5)[:,:,None]
                rows,cols=lum.shape
                sl=np.s_[y//2:(y+rows)//2,x//2:(x+cols)//2]
                sea=np.repeat(np.repeat(ocean[sl],2,0),2,1)
                watermask=np.repeat(np.repeat(distance[sl],2,0),2,1)>0
                sea+=detail[:,:,None]*.42
                tile=np.where(watermask[:,:,None],sea,land)
                Image.fromarray(np.clip(tile,0,255).astype('uint8')).save(target/f'{x//2048}-{y//2048}.webp',quality=88)
if __name__=='__main__':
    data=json.loads(dest.read_text())
    water(data)
    dest.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
    if '--water-only' not in sys.argv:bake(data)

def overview():
    target=root/'public/relief'
    preview=Image.new('RGB',(2200,1672))
    for file in target.glob('[0-9]-[0-9].webp'):
        x,y=map(int,file.stem.split('-'))
        with Image.open(file) as tile:
            preview.paste(tile.reduce(4),(x*512,y*512))
    preview.save(target/'atlas.webp',quality=91)
if __name__=='__main__' and '--water-only' not in sys.argv:
    overview()
