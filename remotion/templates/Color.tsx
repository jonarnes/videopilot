import {parse, Scene} from '../scenes';
import * as React from 'react';
import {
  AbsoluteFill, Audio, Easing, Img, OffthreadVideo, Sequence,
  interpolate, spring, useCurrentFrame, useVideoConfig,
} from 'remotion';
import {loadFont} from '@remotion/google-fonts/ArchivoBlack';

const {fontFamily: ARCHIVO} = loadFont('normal', {weights: ['400'], subsets: ['latin', 'latin-ext']});



// One loud colour per scene (up to 6 scenes)
const POP = ['#C6FF00','#FF6B1A','#00E0FF','#FF3DA5','#FFE500','#9B7BFF'];
const INK = '#111111';
const clamp = {extrapolateLeft:'clamp', extrapolateRight:'clamp'} as const;
const full:React.CSSProperties = {width:'100%',height:'100%',objectFit:'cover'};

type Word = {w:string; a:number; b:number};
const wrap = (words:Word[], max:number):Word[][] => {
  const lines:Word[][] = []; let cur:Word[] = []; let n = 0;
  for (const w of words) {
    const add = (cur.length ? 1 : 0) + w.w.length;
    if (cur.length && n + add > max) { lines.push(cur); cur = [w]; n = w.w.length; }
    else { cur.push(w); n += add; }
  }
  if (cur.length) lines.push(cur);
  return lines;
};

const Shot:React.FC<{s:Scene;index:number;count:number;continuous:boolean}> = ({s,index,continuous}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const [badPhoto,disablePhoto] = React.useState(false);
  const t = (f+1)/s.frames;
  const pop = POP[index % POP.length];
  const tilt = index % 2 ? 2 : -2;

  // Media card: springy scale-in + slow drift inside the card
  const cardIn = spring({frame:f,fps,config:{damping:12,stiffness:180,mass:.7}});
  const drift = `translateX(${(index%2?1:-1)*(t-.5)*4}%) scale(${1.06+.06*t})`;

  // Giant number slams in
  const numScale = interpolate(f,[0,5],[2,1],{...clamp,easing:Easing.out(Easing.cubic)});
  const numOpacity = interpolate(f,[0,2],[0,1],clamp);

  // Text: words with char ranges (multi-word highlight), adaptive size
  const words = React.useMemo(()=>{
    const out:Word[] = []; const re=/\S+/g; let m;
    while((m=re.exec(s.text))) out.push({w:m[0],a:m.index,b:m.index+m[0].length});
    return out;
  },[s.text]);
  const len = s.text.length;
  const [size,maxChars] = len<=26 ? [100,12] : len<=44 ? [84,14] : [70,18];
  const lines = wrap(words, maxChars);
  const hs = s.highlight ? s.text.indexOf(s.highlight) : -1;
  const he = hs + (s.highlight?.length ?? 0);
  const step = Math.max(3, Math.min(5, Math.floor(s.frames*0.35/lines.length)));

  const hasMedia = s.photo || s.video || (s.image && !badPhoto);

  return <AbsoluteFill style={{overflow:'hidden',background:pop,color:INK,fontFamily:ARCHIVO}}>
    {s.audio&&!continuous?<Audio src={'http://127.0.0.1:3100/'+s.audio+'.wav'} playbackRate={s.rate||1}/>:null}

    {/* Media card */}
    <div style={{position:'absolute',left:90,right:90,top:230,height:760,borderRadius:48,overflow:'hidden',
      border:'26px solid #fff',background:INK,transform:`rotate(${tilt}deg) scale(${.85+.15*cardIn})`}}>
      {s.photo?<Img src={'http://127.0.0.1:3100/'+s.photo+'.photo'} style={{...full,transform:drift}}/>
        :s.video?<OffthreadVideo muted src={s.video} style={{...full,transform:drift}}/>
        :s.image&&!badPhoto?<Img src={s.image} onError={()=>disablePhoto(true)} style={{...full,transform:drift}}/>:null}
      {!hasMedia?<AbsoluteFill style={{background:`repeating-linear-gradient(135deg,${INK} 0 60px,#1d1d1d 60px 120px)`}}/>:null}
      {s.photo&&s.credit?<div style={{position:'absolute',left:24,right:24,bottom:24,width:'fit-content',maxWidth:'100%',
        padding:'10px 16px',borderRadius:12,background:'rgba(0,0,0,.8)',color:'#fff',fontFamily:'Arial,sans-serif',
        fontSize:30,lineHeight:1.18,fontWeight:600,overflowWrap:'anywhere'}}>{s.credit}</div>:null}
    </div>

    {/* Giant #1 #2 #3 */}
    <div style={{position:'absolute',top:110,left:40,fontSize:300,lineHeight:1,color:'#fff',
      WebkitTextStroke:`18px ${INK}`,paintOrder:'stroke fill',opacity:numOpacity,
      transform:`scale(${numScale}) rotate(-8deg)`,transformOrigin:'left top'}}>#{index+1}</div>

    {s.audio||continuous?<div style={{position:'absolute',top:160,right:70,background:INK,color:'#fff',borderRadius:12,
      padding:'10px 18px',fontSize:31,fontFamily:'Arial,sans-serif',fontWeight:700}}>KI-generert stemme</div>:null}

    {/* Native-style text boxes, one per line */}
    <div style={{position:'absolute',top:1050,left:70,right:150}}>
      {lines.map((line,k)=>{
        const start = 4 + k*step;
        const p = spring({frame:f-start,fps,config:{damping:10,stiffness:220,mass:.6}});
        return <div key={k} style={{marginBottom:18}}>
          <span style={{display:'inline-block',background:'#fff',padding:'10px 28px',borderRadius:22,
            fontSize:size,lineHeight:1.15,textTransform:'uppercase',opacity:f>=start?1:0,
            transform:`scale(${p}) rotate(${k%2?1.5:-1.5}deg)`,transformOrigin:'left center'}}>
            {line.map((w,j)=>{
              const H = hs>=0 && w.a<he && w.b>hs;
              return <React.Fragment key={j}>{j?' ':''}{H
                ?<span style={{background:INK,color:pop,padding:'0 16px',borderRadius:14}}>{w.w}</span>
                :w.w}</React.Fragment>;
            })}
          </span>
        </div>;
      })}
    </div>
  </AbsoluteFill>;
};

export const Clip:React.FC<{titleText:string}> = ({titleText}) => {
  const scenes = parse(titleText);
  const continuous = titleText.startsWith('pilot4:');
  return <>
    {continuous&&scenes[0].audio?<Audio src={'http://127.0.0.1:3100/'+scenes[0].audio+'.wav'}/>:null}
    {scenes.map((s,i)=><Sequence key={i} from={scenes.slice(0,i).reduce((n,x)=>n+x.frames,0)} durationInFrames={s.frames}>
      <Shot s={s} index={i} count={scenes.length} continuous={continuous}/>
    </Sequence>)}
  </>;
};
