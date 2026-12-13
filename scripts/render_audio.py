"""Original sound design and score. Run from repo root with numpy, scipy and ffmpeg."""
import json, re, subprocess, sys, wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

R = 48000
out = Path('public/audio')
out.mkdir(parents=True, exist_ok=True)
masters = Path(sys.argv[1]).resolve()
assert not masters.is_relative_to(Path.cwd())
masters.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(1939)
rand = rng.uniform
def sin(phase):
    return np.sin(2*np.pi*phase)

def noise(t, lo, hi):
    v = sosfilt(butter(2, [lo, hi], fs=R, btype='band', output='sos'), rng.normal(size=len(t)))
    return v / (np.std(v)+1e-8)

def add(x, v, start, level=1):
    p = int(start*R)
    if p < len(x):
        x[p:p+len(v)] += v[:len(x)-p]*level

def clock(seconds):
    return np.arange(int(seconds*R))/R

def decay(t, seconds):
    return np.exp(-t/seconds)

def render(name, x, music=False):
    path = masters/(name+'.wav')
    with wave.open(str(path),'wb') as w:
        w.setparams((x.ndim,2,R,0,'NONE',''))
        w.writeframes((x*(24000/np.max(abs(x)))).astype('<i2').tobytes())
    encode(path,music)

def measure(path):
    # Pad only the analysis signal so sub-400 ms clicks have a complete EBU block.
    report=subprocess.run(['ffmpeg','-nostats','-hide_banner','-i',str(path),
        '-af','apad=pad_dur=0.4,ebur128=peak=true','-f','null','-'],
        check=True,capture_output=True,text=True).stderr.split('Summary:')[-1]
    return tuple(float(re.search(key+r':\s+([-0-9.inf]+)',report)[1]) for key in ('I','Peak'))

def encode(path,music=False):
    name=path.stem
    if not music:
        family=name[:-1]
        target=-22 if family in beds else -20 if family in ui else -18 if family in loops else -17
        loudness,peak=measure(path)
        trim=min(target-loudness,-2.6-peak)
    for ext, codec, rate in [('ogg','libopus',112 if music else 64),('mp3','libmp3lame',160 if music else 64)]:
        dest=out/(name+'.'+ext)
        gain=0 if music else trim
        for _ in range(5):
            filters='loudnorm=I=-20:TP=-2:LRA=10,' if music else ''
            filters+=f'volume={gain:.2f}dB'
            subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(path),
                '-af',filters,'-ar','48000','-c:a',codec,'-b:a',str(rate)+'k',str(dest)],check=True)
            # Lossy coding can raise intersample peaks. Always retry from the WAV.
            _,decoded_peak=measure(dest)
            if decoded_peak<=-1.1:break
            gain-=decoded_peak+1.5
        else:raise ValueError(f'Peak ceiling exceeded in {dest}')

motors=dict(light=82,medium=62,heavy=44,diesel=34,truck=54,halftrack=47,motorcycle=106,
            fighter=97,radial=75,twin=64,bomber=43,jet=216,marine=29)
beds='wind sea rain countryside front'.split()
loops=[*motors,'tracks','march',*beds]
bursts=dict(gunfire=4,rip=20,bren=9,maxim=9,smg=11,strafe=16,flak=5,bofors=2.4)
shots=dict(tankLight=112,tank=75,tankHeavy=59,siege=40,artillery=56,howitzer=44,
           cannon=37,secondary=66,destroyer=82,small=104,explosion=58,large=38,
           cookoff=49,collapse=71,impact=55,underwater=35,penetrate=80,flakHeavy=95,boom=46)
sweeps=dict(whistle=(1700,410),bomb=(1220,200),siren=(320,1100),katyusha=(360,90),
            nebel=(820,290),ricochet=(2300,570),torpedo=(350,67),dive=(410,208))
chords=dict(victory=[50,57,62,66,69],defeat=[53,52,48,45,38],capture=[57,62,65],
            capitulate=[58,53,50,45],fanfare=[50,57,65,69],event=[45,52,53])
metal=dict(click=1720,select=990,build=2710,error=146,turn=610,stamp=177,deploy=125,
           typewriter=1130,latch=1790,clang=634,ping=1080,news=825,horn=111,klaxon=323)
ui=[*chords,*list(metal)[:8],'paper','news','radio']
layers=dict(tank=['latch','boom'],tankHeavy=['latch','boom'],siege=['latch','boom'],
            cannon=['boom','secondary'],explosion=['small','boom'],large=['boom','collapse'],
            event=['radio','news'],turn=['paper'],build=['click'],select=['paper'],
            deploy=['latch'],capture=['stamp'],penetrate=['clang'],gunfire=['latch'])
def effect(id):
    length = 6 if id in beds else 1.5 if id in loops else 2 if id in chords else .31 if id in ui and id not in ['radio','news'] else 1.4
    t=clock(length)
    x=t*0
    if id in motors:
        f=motors[id]*rand(.93,1.06)
        phase=f*t+.15*sin(t*3)+.035*sin(t*11)
        for j in range(1,15):
            x+=sin(phase*j+rand())/j**.78
            if id in ['twin','bomber']:
                x+=sin((phase+1.9*t)*j)/j**.85
        x+=noise(t,30,600)*(.35+.21*sin(phase/3))
        if id=='jet': x=noise(t,110,5200)+.35*sin(phase*9)
        if id=='diesel': x*=1+.7*sin(phase/2)
    elif id in beds:
        low,high={'wind':(125,660),'sea':(150,2600),'rain':(950,9900),'front':(32,116),'countryside':(230,940)}[id]
        x=noise(t,low,high)*(.46+.2*sin(t*.32)+.15*sin(t*.57))
        for _ in range(6):
            a=rand(.2,5.5)
            if id in ['sea','countryside']:
                f=rand(730,960) if id=='sea' else rand(1840,3030)
                x+=.27*sin(f*t+8*sin(t*4))*np.exp(-((t-a)/(.17 if id=='sea' else .06))**2)
            if id=='front': add(x,noise(t,35,190)*decay(t,.35),a)
    elif id in ['tracks','march']:
        for a in np.arange(0,1.5,.075 if id=='tracks' else .25):
            add(x,(noise(t,140,2200)+sin(rand(790,1120)*t) if id=='tracks' else noise(t,80,480))*decay(t,.045),a,rand(.5,1))
    elif id in shots or id in bursts:
        f=shots.get(id,rand(136,240))*rand(.9,1.1)
        starts=np.arange(0,.71,1/bursts[id]) if id in bursts else [0,.15,.37] if id in ['cannon','cookoff'] else [0]
        for a in starts:
            d=.06 if id in bursts else 17/f
            v=(noise(t,f*.6,f*3)*.9+sin(f*t+2*(1-decay(t,.04))))*decay(t,d)
            v+=noise(t,630,8400)*decay(t,.014)*1.6+noise(t,190,1900)*decay(t,d*1.6)*.37
            add(x,v,a+rand(0,.009),rand(.55,1))
        for i in range(18):
            add(x,noise(t[:4800],540,5200)*decay(t[:4800],.012),rand(.12,1.12),.13)
        if id=='underwater': x=sosfilt(butter(3,290,fs=R,output='sos'),x)
        x=np.tanh(x*.65)
        add(x,x.copy(),.153,.2)
        add(x,x.copy(),.295,.12)
    elif id in sweeps:
        a,b=sweeps[id]
        for k in range(5 if id in ['katyusha','nebel'] else 1):
            p=(a*t+(b-a)*t*t/(2*length))*rand(.95,1.05)
            v=sin(p)+.3*sin(2*p)+noise(t,250,2600)*(.7 if id!='siren' else .18)
            if id=='nebel': v+=sin(.97*p+sin(8*t))
            add(x,v*np.sin(np.pi*t/length)**2,k*.14)
    elif id in metal:
        f=metal[id]*rand(.93,1.07)
        d=.03 if id in ui else .28
        x=noise(t,170,5200)*decay(t,.011)
        for j in [1,1.49,2.05,3.12,4.23]:
            x+=sin(f*t*j)*decay(t,d/j**.5)/j**.6
        if id in ['news','horn','klaxon','ping']:
            x=(sin(f*t)+.3*sin(f*t*2)+.16*sin(f*t*3))* (decay(t,.5) if id=='ping' else np.sin(np.pi*t/length)**2)
            if id in ['news','klaxon']: x*=(sin(t*4)>-.15)
        if id in ['typewriter','build','turn']: add(x,x.copy(),.11,.8)
    elif id in chords:
        for i,n in enumerate(chords[id]):
            f=440*2**((n-69)/12)
            v=sum(sin(t*f*j+rand())/j for j in range(1,8))
            add(x,v*(1-decay(t,.03))*decay(t,.48),.15*i)
    else:
        x=noise(t,480,6200)*(.6+.4*sin(t*rand(7,18)))*decay(t,length*.44)
        if id=='splash': x+=noise(t,50,460)*decay(t,.36)
    if id in loops:
        n=R//5
        ramp=np.linspace(0,1,n)
        x[-n:]=x[-n:]*(1-ramp)+x[:n]*ramp
        return x[n:]
    return x*np.minimum(1,t*1500)*np.minimum(1,(length-t)*12)

def bank():
    table={}
    for id in [*loops,*bursts,*shots,*sweeps,*metal,*chords,'paper','radio','splash']:
        bus='ambience' if id in beds else 'ui' if id in ui else 'sfx'
        table[id]=dict(files=[id+str(i) for i in range(3)],bus=bus,gain=.27 if id in loops else .46 if id in ui else .59,
            pitch=[.96,1.04],priority=4 if id in chords else 3 if id in ui else 2 if id in loops else 1,
            voices=1 if id in loops or id in chords else 3,loop=id in loops,
            layers=[dict(id=s,ms=[10,120][i],gain=.46) for i,s in enumerate(layers.get(id,[]))])
        for file in table[id]['files']:
            render(file,effect(id))
    (out/'manifest.json').write_text(json.dumps(table,indent=2)+'\n')

def credits():
    src='https://github.com/Butis1221/grand-strategy-ww2/blob/main/scripts/render_audio.py'
    (out/'CREDITS.md').write_text('# Original recordings and score\n\nFile | Source | Author | Licence\n---|---|---|---\n'+''.join(
        f'{p.name} | {src} | Grand Strategy contributors (original synthesis) | GPL-3.0-or-later\n'
        for p in sorted(out.iterdir()) if p.suffix in ['.ogg','.mp3'])+''.join(
        f'orders/{p.name} | https://github.com/espeak-ng/espeak-ng | Grand Strategy contributors (original orders synthesized with eSpeak NG) | GPL-3.0-or-later\n'
        for p in sorted((out/'orders').glob('*.mp3'))))

if __name__=='__main__' and 'bank' in sys.argv:
    bank()
    credits()

# "Letters from the North". Four eight-bar phrases over a descending bass.
def score(track):
    bars=32 if track=='menu' else 16
    beat=1 if track=='menu' else .875
    duration=bars*4*beat
    mix=np.zeros((int(R*(duration+6)),2),dtype='f')
    def note(at,n,beats,voice,gain,pan):
        t=clock(beats*beat+.8)
        f=440*2**((n-69)/12)
        if voice=='snare':
            v=noise(t,720,8200)*decay(t,.073)+sin(196*t)*decay(t,.05)
        elif voice=='drum':
            v=(sin(f*t+1.3*(1-decay(t,.064)))+.4*noise(t,80,390))*decay(t,.57)
        else:
            v=t*0
            piano=voice=='keys'
            for detune in ([0] if piano else [-.003,0,.003]):
                phase=f*(t*(1+detune)+(.00014*sin(t*rand(4,5)) if not piano else 0))
                for j,a in enumerate({'strings':[1,.55,.36,.28,.17,.09,.1,.12,.06],
                                      'horn':[1,.83,.71,.48,.24,.09],'keys':[1,.5,.13,.23,.08,.04]}[voice],1):
                    v+=a*sin(phase*j+rand())*(decay(t,2/j) if piano else 1)
            v*=(1-decay(t,.005 if piano else .14))*decay(np.maximum(t-beats*beat,0),.19)
            if not piano:v*=.42*(.84+.16*sin(t*.46))
        add(mix,v[:,None]*np.sqrt([1-pan,1+pan]),beat*at+rand(.002,.025),gain)
    roots=[38,34,41,36,31,34,33,33,38,41,36,43,34,31,33,38]
    melody=[[62,65,69],[70,69,65],[60,65,67],[64,62,60],[58,62,67],[65,62,58],[61,64,69],[67,64,61],
            [74,72,69],[69,67,65],[64,67,72],[70,69,67],[65,70,74],[72,70,67],[69,64,61],[62,57,50]]
    for i in range(bars):
        root=roots[i%16]
        third=3 if root in [38,31,43] else 4
        a=i*4
        if track in ['menu','calm','base']:
            for j,step in enumerate([0,7,third+12,19]):
                note(a,root+step,4,'strings',[.46,.22,.22,.14][j],[-.12,.26,-.53,.55][j])
            if track!='base':
                for j,p in enumerate(melody[i%16]):
                    note(a+[0,2,3][j],p+(12 if track=='calm' else -12 if i<8 else 0),[1.93,.94,.92][j],
                         'keys' if track=='calm' else 'strings' if i>=16 else 'horn',.52,.16)
            if track=='calm':note(a+1,38,.25,'drum',.085,0)
        if track in ['menu','battle']:
            note(a,root,.5,'drum',.66,0)
            for k in ([1,3,3.75] if i%4!=3 else [1,2.5,3,3.25,3.5,3.75]):
                note(a+k,50,.1,'snare',.16 if k%1==0 else .07,-.35)
            if track=='battle' or i>=16:
                note(a+2,root+12,1.38,'horn',.45,-.15)
                note(a+3.5,root+7,.46,'horn',.36,.22)
        if track=='tension' or (track=='menu' and i>=8):
            for j,step in enumerate([0,7,12,7,third+12,12,7,12]):
                note(a+j*.5,root+step,.29,'strings',.34 if not j%2 else .24,(-1)**j*.38)
    size=int(duration*R)
    mix[:6*R]+=mix[size:]
    ir=noise(clock(2),150,5900)*decay(clock(2),.39)
    for side in range(2):
        wet=fftconvolve(mix[:size,side],ir*.002)
        mix[:size,side]+=wet[:size]
        mix[:len(wet)-size,side]+=wet[size:]
    render('score-'+track,mix[:size],True)

if __name__=='__main__' and 'music' in sys.argv:
    for track in ['menu','calm','base','tension','battle']:
        score(track)
    credits()

if __name__=='__main__' and 'remaster' in sys.argv:
    from concurrent.futures import ThreadPoolExecutor
    files=json.loads((out/'manifest.json').read_text())
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(encode,[masters/(f+'.wav') for entry in files.values() for f in entry['files']]))
    credits()
