"""Measure the production preview with Chromium. The narrow viewport emulates layout only."""
import os
from playwright.sync_api import sync_playwright

url = os.environ.get('GAME_URL', 'http://localhost:4173/')
metrics = """
localStorage.setItem('gsww2.settings',JSON.stringify({tutorial:false,lang:'en',speed:3}));
window.draws=0;
for(const c of [WebGLRenderingContext,WebGL2RenderingContext]){
  for(const key of ['drawArrays','drawElements','drawElementsInstanced','drawArraysInstanced']){
    const draw=c.prototype[key];
    if(draw)c.prototype[key]=function(...args){draws++;return draw.apply(this,args)};
  }
}
"""
measure = """async action=>{
  const samples=[];
  const ticker=v.app.ticker;
  const sample=t=>samples.push(t.elapsedMS);
  ticker.add(sample);
  const start=performance.now();
  draws=0;
  if(action==='turn'){
    gs.setState({events:[]});
    await gs.getState().endTurn();
    // Include the render immediately after the last state reconciliation.
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    if(v.unitSprites.size!==Object.keys(g.units).length)throw Error('Missing unit sprites');
  }else{
    const path=['paris','berlin','moskva','koenigsberg','breslau'];
    for(const place of path){
      v.centerOn(place,1.3);
      await new Promise(r=>setTimeout(r,630));
    }
  }
  const duration=performance.now()-start;
  ticker.remove(sample);
  samples.sort((a,b)=>a-b);
  const n=samples.length;
  const textures=[v.atlas.overview,...v.atlas.tiles.values()].filter(Boolean);
  return {action,turn:g.turn,fps:+(n*1000/duration).toFixed(1),p95ms:samples[Math.floor(.95*n)],
    maxMs:samples[n-1],drawsPerFrame:Math.round(draws/n),
    atlasMiB:+(textures.reduce((a,t)=>a+t.texture.width*t.texture.height*4*4/3,0)/1048576).toFixed(1)};
}"""

def run(browser,narrow):
    errors=[]
    page=browser.new_page(viewport={'width':844,'height':390} if narrow else {'width':1280,'height':760},
                          device_scale_factor=2 if narrow else 1,has_touch=narrow,is_mobile=narrow)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if 'fx failed' in m.text else None)
    page.add_init_script(metrics)
    cdp=page.context.new_cdp_session(page)
    cdp.send('Network.enable')
    cdp.send('Network.setCacheDisabled',{'cacheDisabled':True})
    cdp.send('Network.emulateNetworkConditions',dict(offline=False,latency=40,
             downloadThroughput=25_000_000/8,uploadThroughput=5_000_000/8))
    page.goto(url,wait_until='commit')
    page.wait_for_selector('.menu-screen button')
    print(page.viewport_size,'cold menu ms',page.evaluate('Math.round(performance.now())'),flush=True)
    page.locator('.menu-screen').click(position={'x':16,'y':16})
    page.evaluate("gs.getState().startGame('GER',2);gs.setState({events:[]})")
    page.wait_for_function("gs.getState().view?.ready")
    page.evaluate("""()=>{window.v=gs.getState().view;window.g=gs.getState().g;v.centerOn('breslau',1.55,true)}""")
    page.wait_for_function("v.art.imgs.size===v.art.loading.size && v.atlas.overview.visible")
    print(page.evaluate("""()=>{const gl=v.app.renderer.gl;const ext=gl.getExtension('WEBGL_debug_renderer_info');
      return [ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',v.art.imgs.size]}"""),flush=True)
    page.wait_for_timeout(1500)
    if not narrow:
        page.evaluate("""()=>{
          v.app.ticker.stop();
          const x=v.cx,y=v.cy;
          v.firing(undefined,{x:x+50,y},{x:x-35,y},true);
          v.explosion(x-35,y,1.35);
          v.splash(x-130,y+95);
          v.sheet('flak',x+65,y-100,68);
          v.sheet('bomb',x+140,y+95,92);
          v.sheet('smoke',x-160,y-110,91);
          v.tick(101);
          v.app.render();
          const sheets=v.L.fx.children.filter(s=>s.label?.startsWith('effect-'));
          if(sheets.length!==6||sheets.find(s=>s.label==='effect-muzzle').scale.x>=0)throw Error('FX sheet or direction');
        }""")
        page.screenshot(path='docs/screens/effects.png')
        page.evaluate('v.app.ticker.start()')
        page.wait_for_timeout(700)
        assert page.evaluate("v.L.fx.children.every(s=>!s.label?.startsWith('effect-'))")
    for action in ['pan','turn']:
        result=page.evaluate(measure,action)
        print(result,flush=True)
        assert result['drawsPerFrame']>0 and result['fps']>0
    assert result['turn']==2 and not errors,errors
    page.close()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME'))
    run(browser,False)
    run(browser,True)
    browser.close()
