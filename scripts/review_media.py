"""Browser smoke test. Start Vite on 5173, install Playwright and optionally set CHROME."""
import os
from playwright.sync_api import sync_playwright

base = os.environ.get('GAME_URL','http://localhost:5173/')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--enable-unsafe-swiftshader'])
    errors=[]
    page=browser.new_page(viewport={'width':1280,'height':760})
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'?audiolab')
    page.wait_for_selector('main b')
    page.screenshot(path='docs/screens/audio-lab.png')
    for i in range(5):
        page.locator('button').nth(i).click()
        page.wait_for_timeout(1600)
    page.locator('button').nth(5).click()
    page.evaluate('''async()=>{
      const audio=window.reviewAudio;

      const meter=audio.mixer.c.createAnalyser();
      meter.fftSize=4096;
      window.peak=(node)=>{
        const samples=new Float32Array(node.fftSize);
        node.getFloatTimeDomainData(samples);
        return samples.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
      };
      audio.mixer.output.connect(meter);
      window.masterMeter=meter;
    }''')
    for i,track in enumerate(['menu','calm','base','tension','battle']):
        page.locator('header button').nth(i+6).click()
        page.wait_for_function('(name)=>reviewAudio.score.parts.has(name)',arg=track,timeout=15000)
        page.evaluate('''name=>{
          const meter=reviewAudio.mixer.c.createAnalyser();
          reviewAudio.score.parts.get(name).gain.connect(meter);
          window.stemMeter=meter;
        }''',track)
        page.wait_for_function('peak(stemMeter)>.001',timeout=4500)
        print(track,'stem peak',page.evaluate('peak(stemMeter)'),flush=True)
    page.locator('button').nth(5).click()
    page.locator('input[type=search]').fill('tankHeavy')
    assert page.locator('main b').count()==1
    page.locator('input[type=search]').fill('')
    page.locator('button').first.click()
    peaks=page.evaluate('''async()=>{
      const peaks=[];
      for(let i=0;i<150;i++){
        peaks.push(peak(masterMeter));
        await new Promise(r=>setTimeout(r,16));
      }
      return peaks;
    }''')
    print('Battle sample peak',max(peaks),flush=True)
    assert .02 < max(peaks) < .89
    page.locator('button').nth(5).click()
    result=page.evaluate("""async()=>{
      const audio=window.reviewAudio;
      const mixer=audio.mixer;
      await mixer.ready;
      const ids=Object.keys(mixer.bank);
      const files=ids.flatMap(id=>mixer.bank[id].files);
      await Promise.all(files.map(file=>mixer.load(file)));
      const choices=[];
      for(let i=0;i<10;i++){
        mixer.play('tank');
        await new Promise(r=>setTimeout(r,20));
        choices.push(mixer.last.get('tank'));
      }
      if(choices.some((v,i)=>i>0&&v===choices[i-1]))throw Error('repeated variant');
      for(let i=0;i<100;i++)mixer.play(ids[i%ids.length]);
      await new Promise(r=>setTimeout(r,200));
      if(mixer.voices.size>28)throw Error('voice limit');
      return [mixer.c.state,files.length,mixer.voices.size,choices];
    }""")
    print('Context, decoded files, active voices and successive variants',result,flush=True)
    assert result[0]=='running' and result[1]>=234
    page.route('**/audio/*.ogg',lambda r:r.abort())
    page.route('**/audio/click*.mp3',lambda r:r.abort())
    page.reload()
    page.wait_for_selector('main b')
    page.locator('button').nth(0).click()
    page.evaluate("""async()=>{
      const audio=window.reviewAudio;
      await audio.start();
      await audio.mixer.load('tank0');
      audio.play('click');
      await new Promise(r=>setTimeout(r,800));
      if(audio.last.click===undefined)throw Error('synthesis fallback');
    }""")
    print('MP3 and synth fallbacks passed',flush=True)
    page.unroute_all()
    page.route('**/relief/**',lambda r:r.abort())
    page.route('**/art/terrain/*',lambda r:r.abort())
    page.add_init_script("""localStorage.setItem('gsww2.settings',JSON.stringify({tutorial:false,lang:'en',speed:3}))""")
    page.goto(base)
    page.wait_for_selector('.menu-screen')
    page.locator('.menu-screen').click(position={'x':15,'y':15})
    page.evaluate("gs.getState().startGame('GER',2);gs.setState({events:[]})")
    page.wait_for_function("gs.getState().view?.ready")
    page.wait_for_timeout(1200)
    turn=page.evaluate("""async()=>{
      const {view:v,g}=gs.getState();
      if(!v.unitSprites.size||v.L.land.alpha!==1)throw Error('map fallback');
      await gs.getState().endTurn();
      return g.turn;
    }""")
    print('Turn with missing map textures',turn,flush=True)
    assert turn==2 and not errors, errors
    page.close()
    browser.close()
