import grid from '../data/hex.json';
import type {MapData, ProvinceDef} from './types';

export const pitch=grid.pitch;
const radius=pitch/Math.sqrt(3);
const dirs=[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]];
export const regions:Record<string,string[]>={};
export function hexMap(raw:MapData):MapData {
  if(raw.provinces[0]?.region)return raw;
  const base=new Map(raw.provinces.map(p=>[p.id,p]));
  if(grid.tiles.some(row=>!base.has(String(row[2]))))
    throw new Error('Province data changed. Rebuild the grid with scripts/hex_grid.py');
  const cells=new Map<string,ProvinceDef>();
  const edges:MapData['edges']=[];
  for(const id in regions)delete regions[id];
  for(const row of grid.tiles){
    const [q,r,region,anchor]=row as [number,number,string,number];
    const parent=base.get(region)!;
    const id=anchor?region:'@'+q+','+r;
    const x=pitch*(q+r/2),y=1.5*radius*r;
    const ring:number[]=[];
    for(let i=0;i<6;i++){
      const angle=(i-.5)*Math.PI/3;
      ring.push(x+radius*Math.cos(angle),y+radius*Math.sin(angle));
    }
    const cell:ProvinceDef={...(anchor?parent:{}),id,region,x,y,kind:parent.kind,name:parent.name,
      lat:parent.lat,lon:parent.lon,owner:parent.owner,area:pitch*pitch*Math.sqrt(.75)*raw.meta.kmPerPx**2,
      terrain:!anchor&&parent.terrain==='U'?'P':parent.terrain,poly:[[ring]],adj:[]};
    cells.set(q+','+r,cell);
    (regions[region]??=[]).push(id);
  }
  for(const [key,p] of cells){
    const [q,r]=key.split(',').map(Number);
    const ring=p.poly[0][0];
    dirs.forEach(([a,b],i)=>{
      const n=cells.get((q+a)+','+(r+b));
      if(!n)return;
      p.adj.push(n.id);
      if(p.kind==='land'&&n.kind==='sea')p.coastal=true;
      if(i<3 && p.kind==='land' && n.kind==='land')edges.push([p.id,n.id,ring.slice(i*2,i*2+4)]);
    });
  }
  return {...raw,provinces:[...cells.values()],edges};
}
