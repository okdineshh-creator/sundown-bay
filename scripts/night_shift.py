"""Night Shift, an original 32-bar instrumental for Sundown Bay.

Run with Python 3, NumPy, SciPy and FFmpeg on PATH. All notes, instruments
and drum sounds are rendered here. No recorded tracks or samples are used.
"""
from pathlib import Path
import subprocess
from functools import lru_cache
import numpy as np
from scipy import signal

SR = 48000
BEAT = 25600               # 112.5 BPM
BARS = 32
LENGTH = BARS * 4 * BEAT    # exactly 3,200 AAC frames
Q = BEAT / SR
rng = np.random.default_rng(67267)
tau = 2 * np.pi
out = Path(__file__).resolve().parents[1] / 'public/audio/night-shift.m4a'
out.parent.mkdir(parents=True, exist_ok=True)


def freq(note):
    return 440 * 2 ** ((note - 69) / 12)


def seconds(duration):
    return np.arange(round(duration * SR)) / SR


def noise(t):
    return rng.normal(size=len(t))


def filt(x, cutoff, kind='lowpass', order=2):
    return signal.sosfilt(signal.butter(order, cutoff, kind, fs=SR, output='sos'), x, axis=0)


def gate(t, attack=0.002, release=0.02):
    return np.minimum(1, t / attack) * np.minimum(1, (t[-1] - t) / release)


def bus():
    return np.zeros((LENGTH, 2), dtype=np.float32)


drums, room, bass, bed, strings, notes = (bus() for _ in range(6))
duck = np.ones(LENGTH, dtype=np.float32)


def put(dest, pos, x, level, pan=0):
    # Circular timeline. Every release and pre-beat pickup crosses the loop.
    start = round(pos * BEAT) % LENGTH
    stop = min(start + len(x), LENGTH)
    g = level * np.sqrt([1 - pan, 1 + pan])
    event = x[:, None] * g if x.ndim == 1 else x * g
    dest[start:stop] += event[:stop-start]
    dest[:len(event)-(stop-start)] += event[stop-start:]


def kick(pos, level):
    t = seconds(.39)
    phase = tau * (49*t + 1.01*(1-np.exp(-t*81)) + .56*(1-np.exp(-t*430)))
    sub = np.sin(phase) * np.exp(-t*9.4)
    transient = filt(noise(t), 6700) * np.exp(-t*400)
    put(drums, pos, np.tanh(1.48*sub + .23*transient)*gate(t,.0005), level*.84)
    i = round(pos*BEAT)
    duck[i:i+len(t)] = 1 - .57 * level * np.exp(-t*9.8)


def snare(pos, level):
    t = seconds(.35)
    p = tau*(178*t + .48*(1-np.exp(-t*130)))
    skin = (np.sin(p)+.52*np.sin(p*1.64))*np.exp(-t*28)
    air = filt(noise(t), [1150, 10100], 'bandpass') * np.exp(-t*16)
    body = np.tanh(.68*skin + air*.97) * gate(t,.0007)
    put(drums,pos,body,.38*level)
    put(room,pos,body,.20*level)
    # A slightly late stereo handclap behind the main backbeat.
    for pan in (-.56, .56):
        env = np.exp(-t*18)*.36
        for offset in (.004, .011, .023):
            dt = t - offset - rng.uniform(0, .002)
            env += (dt>0) * np.exp(-dt*266)
        clap = filt(noise(t), [800, 6300], 'bandpass')*env*gate(t)
        put(drums,pos,clap,level*.29,pan)
        put(room,pos,clap,level*.25,pan)


def hat(pos, strength, opened=False, pan=.27):
    t = seconds(.34 if opened else .099)
    bright = filt(noise(t), [6400, 14600], 'bandpass', 3)
    metal = sum(np.sign(np.sin(tau*h*t)) for h in [2832,4082,5733,7728])
    air = bright + .08 * filt(metal, 7000, 'highpass')
    h = air * np.exp(-t*(11 if opened else 49))*gate(t,.0006)
    put(drums,pos,h,strength*.152,pan)


def tom(pos, n):
    t = seconds(.34)
    p = tau*(freq(n)*t + .54*(1-np.exp(-t*75)))
    hit = (np.sin(p)+.27*np.sin(p*1.52)+.34*noise(t)*np.exp(-t*134))*np.exp(-t*14)
    put(drums,pos,hit*gate(t),.34,(n-48)*.043)
    put(room,pos,hit*gate(t),.17)


def low(pos, n, beats, accent=1):
    t = seconds(beats*Q)
    # Clean sub and a separate short, saturated string attack.
    p = tau*(freq(n)*t+.024*(1-np.exp(-t*100)))
    sub = np.sin(p)
    pick = np.sin(2*p+.15*np.sin(4*p)) + .51*np.sin(3*p) + .19*np.sin(5*p)
    sound = np.tanh(1.2*sub + pick*(.19 + .54*np.exp(-t*12)))
    put(bass,pos,sound*gate(t,.003,.026)*np.exp(-t*.91),.485*accent)


@lru_cache(None)
def pad(n, beats):
    t = seconds(beats*Q+.42)
    env = (1-np.exp(-t*9))*np.exp(-np.maximum(0,t-beats*Q)*8)*gate(t)
    f = freq(n)
    sound = np.zeros((len(t),2))
    for c in range(2):
        phase = tau*(t*f*(.997+c*.006)+.057*np.sin(tau*t*.54+c*.5))
        for h in range(1,11):
            sound[:,c] += (np.sin(h*phase + h*.9)/h**1.27)*np.exp(-.018*h*h)
    return sound * env[:, None]


def keys(pos,chord,beats):
    for i,n in enumerate(chord):
        put(bed,pos, pad(n,beats),.041,(-.45,.13,.45,-.13)[i])
        t=seconds(1.15)
        phase=tau*freq(n-12)*t
        tine=np.sin(phase+1.22*np.exp(-t*10)*np.sin(2.003*phase))
        put(bed,pos+i*.009,tine*np.exp(-t*3.6)*gate(t,.004),.058,(i-1.5)*.24)


@lru_cache(None)
def pluck(n,length):
    # A damped string with inharmonic partials and a little pitch drift.
    t=seconds(length*Q+.08)
    f=freq(n)
    p=tau*(t*f+.034*np.sin(32*t)*np.minimum(1,t*2)+.021*(1-np.exp(-t*63)))
    y=np.zeros(len(t))
    for h in range(1,18):
        brightness=np.sin(.78*h)*np.sin(1.15*h)
        y += (brightness/h**1.01)*np.sin(p*h*(1+.000026*h*h))*np.exp(-t*(2.6+h*1.36))
    y+=.12*filt(noise(t),4800)*np.exp(-t*315)
    return np.tanh(y*1.57)*gate(t,.0016,.068)


# Gmaj9, Bm9, A6/9, Dmaj9/F# and minor/suspended turnarounds.
G=(31,[59,62,66,69])
B=(35,[57,62,66,73])
A=(33,[59,61,64,66])
F=(30,[57,61,64,66])
E=(28,[55,59,62,66])
DM=(38,[57,61,64,66])
FS=(30,[57,61,64,68])
form=[G,B,A,F,G,E,B,A, G,B,A,F,G,E,B,FS, E,G,DM,A,E,G,F,FS, G,B,A,F,G,E,B,A]
for bar,(root,chord) in enumerate(form):
    start=bar*4
    short=16<=bar<20
    fill=bar%8==7
    keys(start,chord,3.23 if fill else 3.8)
    rhythm=[(0,1.0),(1.51,.89),(2.0,.95)]
    if bar%2: rhythm=[(0,1.0),(.765,.73),(1.51,.92),(2.50,.91)]
    if short: rhythm=[(0,.88),(2.51,.74)]
    if not fill and not short and bar%4==2: rhythm.append((3.52,.77))
    for off,g in rhythm: kick(start+off,g)
    for off in ([2.013] if short else [1.012,3.017]):
        snare(start+off,.91 if short else 1.)
    if not short and bar%4==1: snare(start+2.78,.19)
    for j in range(8):
        if short and not j%2: continue
        if fill and j>=6: break
        off=j*.5+rng.uniform(-.006,.006)
        hat(start+off,(.39 if not j%2 else .83)*rng.uniform(.78,1.1),j==7 and bar%2==0)
        if not short and (j in [2,5] or bar>=24):
            hat(start+off+.268,rng.uniform(.23,.39),False,-.55)
    if fill:
        for j,n in enumerate([53,50,45]):
            tom(start+3.27+j*.244,n)
    elif bar%4==3: hat(start+3.76,.51,False,-.6)

    nxt=form[(bar+1)%BARS][0]
    if short: line=[(0,root,1.86,1),(2.5,root,1.38,.94)]
    else:
        line=[(0,root,.7,1),(.76,root+12,.22,.52),(1.49,root,.43,.9),
              (2,root,.46,.86),(2.51,root+7,.35,.72),(3.24,root+12,.24,.67),
              (3.54,nxt-2 if nxt>=32 else nxt+2,.38,.68)]
        if bar%2: line[3:]=[(2.5,root,.67,.96),(3.26,root+12,.23,.6),(3.54,nxt+2,.42,.7)]
        if fill:line=line[:3]+[(2.49,root,.74,.98)]
    for off,n,dur,g in line: low(start+off,n,dur,g)

    if not short:
        for j,off in enumerate([.509,1.769,2.515,3.505]):
            if (fill and j>1) or (bar%2 and j==2): continue
            for i,n in enumerate(chord[:3]):
                put(strings,start+off+i*.014,pluck(n,.21 if j!=2 else .39),.078 if j!=1 else .059,-.4)
    if bar in [0,8,16,24]:
        t=seconds(2.9)
        cym=filt(noise(t),[4700,14400],'bandpass')*np.exp(-t*2.23)*gate(t,.004)
        put(drums,start,cym,.115,-.45)
        rise=filt(noise(t),[1600,6700],'bandpass')*np.exp((t-2.9)*1.8)*gate(t,.004,.05)
        put(room,start-2.9/Q,rise,.087,.42)
    if 8<=bar<16 or 20<=bar<32:
        for j,i in enumerate([0,1,3,2,1,2,0,1]):
            put(notes,start+j*.5,pluck(chord[i]+12,.46),.045 if j%2 else .067,.34)
    if bar%4 in [0,1,3] and (bar<8 or bar>=16):
        seq={0:[(.76,2,.4),(1.49,3,.76),(2.74,2,.45)],1:[(.04,1,.75),(1.7,0,.48),(2.48,2,.9)],3:[(1.24,1,.34),(1.74,2,.49),(2.51,1,.75)]}
        for off,i,dur in seq[bar%4]:
            put(notes,start+off,pluck(chord[i]+12,dur),.112 if not short else .087,-.12)

# Circular stereo echoes and decorrelated early reflections.
echo=notes + .57*strings
for j in range(1,5):
    room += np.roll(echo[:,::(-1 if j%2 else 1)],round(BEAT*.75*j),axis=0)*.47**j
room += strings*.26 + bed*.32 + notes*.31
wet=bus()
for c in range(2):
    t=seconds(1.38)
    ir=filt(noise(t),[290,6800],'bandpass')*np.exp(-t*5.5)*gate(t,.07)
    ir[:720]=0
    ir/=np.sqrt(np.sum(ir**2))
    result=signal.oaconvolve(room[:,c],ir)
    wet[:,c]=result[:LENGTH]
    wet[:len(result)-LENGTH,c]+=result[LENGTH:]

mix=drums + duck[:,None]*(bass+bed+strings+notes+wet*.57)+.38*room
def wrap_filter(x,cutoff,kind):
    return filt(np.concatenate([x[-SR:],x]),cutoff,kind)[SR:]
mix=wrap_filter(mix,29,'highpass')
mix=wrap_filter(mix,16600,'lowpass')
mix=np.tanh(mix*1.18)*.64
print('Stereo RMS dBFS',20*np.log10(np.mean(mix**2)**.5),'peak',20*np.log10(abs(mix).max()))
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-',
                '-c:a','aac','-b:a','192k','-movflags','+faststart','-metadata','title=Night Shift',str(out)],
                input=mix.astype('<f4').tobytes(),check=True)
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-',
                '-c:a','libopus','-b:a','128k','-metadata','title=Night Shift',str(out.with_suffix('.ogg'))],
                input=mix.astype('<f4').tobytes(),check=True)
