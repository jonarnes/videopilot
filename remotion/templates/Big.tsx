import * as React from 'react';
import {
  AbsoluteFill, Audio, Composition, Easing, Img, OffthreadVideo, Sequence,
  interpolate, useCurrentFrame,
} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Anton';

const {fontFamily: ANTON} = loadFont('normal', {weights: ['400'], subsets: ['latin', 'latin-ext']});

type Scene = {photo?:string; credit?:string; text:string; frames:number; highlight?:string; image?:string; video?:string; audio?:string; rate?:number};
const parse = (title:string):Scene[] => {
  const v2=/^pilot[24]:/.test(title);
  const rows = v2 ? JSON.parse(title.slice(7)) : title.startsWith('pilot:') ?
    JSON.parse(title.slice(6)) : [title,'En idé blir til en video','Klar for egne bilder'].map(text=>({text}));
  if(!Array.isArray(rows)||![3,4,5,6].includes(rows.length)) throw Error('Ugyldig antall scener');
  const scenes=rows.map(({text,frames,highlight,image,video,audio,rate,photo,credit},index)=>{
    if(photo!==undefined||credit!==undefined){
      if(index!==0||image||video||typeof photo!=='string'||!/^[a-f0-9-]{36}$/.test(photo)||
        typeof credit!=='string'||!credit.trim()||credit.length>70)throw Error('Ugyldig åpningsbilde eller kreditering');
    }
    if(typeof text!=='string'||!text.trim()||text.length>68)throw Error('Ugyldig tekst');
    for(const src of [image,video])if(src){
      const url=new URL(src);
      if(url.protocol!=='https:'||!['cdn.pixabay.com','pixabay.com'].includes(url.hostname)||url.port||url.username||url.password)throw Error('Ugyldig mediekilde');
    }
    if(v2&&(!Number.isInteger(frames)||frames<1))throw Error('Ugyldig varighet');
    if(audio&&(!/^[a-f0-9-]{36}$/.test(audio)||!Number.isFinite(rate)||rate<1||rate>1.2))throw Error('Ugyldig lyd');
    return {text,frames:v2?frames:150,highlight,image,video,audio,rate,photo,credit};
  });
  const total=scenes.reduce((n,s)=>n+s.frames,0);if(total<180||total>450)throw Error('Ugyldig spilletid');
  return scenes;
};

const ACID = '#B6FF00';
const TEXT_W = 860;          // x 70 → 930, clear of TikTok's right-side buttons
const TEXT_TOP = 260;        // text block lives between y 260 and 1400
const TEXT_H = 1140;
const MAX_SIZE = 260;
const CHAR_EM = 0.5;         // approx. Anton uppercase width per char, in em
const clamp = {extrapolateLeft:'clamp', extrapolateRight:'clamp'} as const;
const out = {...clamp, easing:Easing.out(Easing.cubic)};
const inn = {...clamp, easing:Easing.in(Easing.cubic)};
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

const Shot:React.FC<{s:Scene;index:number;count:number;continuous:boolean}> = ({s,index,count,continuous}) => {
  const f = useCurrentFrame();
  const [badPhoto,disablePhoto] = React.useState(false);
  const t = (f+1)/s.frames;
  const last = index === count-1;

  // Layout: wrap, then size every line to fill the width, then shrink all if too tall
  const layout = React.useMemo(()=>{
    const words:Word[] = []; const re=/\S+/g; let m;
    while((m=re.exec(s.text))) words.push({w:m[0],a:m.index,b:m.index+m[0].length});
    const len = s.text.length;
    const maxChars = len<=24 ? 9 : len<=44 ? 11 : 13;
    const lines = wrap(words, maxChars);
    const sizes = lines.map(l=>{
      const chars = l.reduce((n,w)=>n+w.w.length,0) + l.length-1;
      return Math.min(MAX_SIZE, TEXT_W/(chars*CHAR_EM));
    });
    const total = sizes.reduce((n,x)=>n+x*0.95,0);
    const k = Math.min(1, TEXT_H/total);
    return {lines, sizes:sizes.map(x=>x*k)};
  },[s.text]);
  const hs = s.highlight ? s.text.indexOf(s.highlight) : -1;
  const he = hs + (s.highlight?.length ?? 0);

  // In: scale up from 0.6. Hold: slow breathe. Out: fly through (not on last scene).
  const outLen = Math.max(6, Math.min(10, Math.floor(s.frames*0.15)));
  const inScale = interpolate(f,[0,8],[0.6,1],out);
  const breathe = 1 + 0.04*t;
  const o = last ? 0 : interpolate(f,[s.frames-outLen,s.frames-1],[0,1],inn);
  const textScale = inScale*breathe*(1+3.5*o);
  const mediaMove = `translateX(${(index%2?1:-1)*(t-.5)*4}%) scale(${1.06+.05*t+.4*o})`;

  const hasMedia = s.photo || s.video || (s.image && !badPhoto);

  return <AbsoluteFill style={{overflow:'hidden',background:'#0a0a0a',color:'#fff',fontFamily:ANTON}}>
    {s.audio&&!continuous?<Audio src={'http://127.0.0.1:3100/'+s.audio+'.wav'} playbackRate={s.rate||1}/>:null}

    <AbsoluteFill style={{opacity:.32}}>
      {s.photo?<Img src={'http://127.0.0.1:3100/'+s.photo+'.photo'} style={{...full,transform:mediaMove}}/>
        :s.video?<OffthreadVideo muted src={s.video} style={{...full,transform:mediaMove}}/>
        :s.image&&!badPhoto?<Img src={s.image} onError={()=>disablePhoto(true)} style={{...full,transform:mediaMove}}/>:null}
    </AbsoluteFill>
    {!hasMedia?<div style={{position:'absolute',left:60,top:300,color:ACID,fontSize:520,opacity:.12,
      transform:`translateY(${60-110*t}px) rotate(-7deg)`}}>0{index+1}</div>:null}

    {s.audio||continuous?<div style={{position:'absolute',top:160,left:70,background:'#000c',borderRadius:12,
      padding:'10px 18px',fontSize:31,fontFamily:'Arial,sans-serif',fontWeight:700}}>KI-generert stemme</div>:null}

    {/* Stacked type */}
    <div style={{position:'absolute',left:70,width:TEXT_W,top:TEXT_TOP,height:TEXT_H,display:'flex',
      flexDirection:'column',justifyContent:'center',alignItems:'center',textAlign:'center',
      textTransform:'uppercase',lineHeight:.95,transform:`scale(${textScale})`,opacity:1-o}}>
      {layout.lines.map((line,k)=>{
        const lo = interpolate(f,[2*k,2*k+5],[0,1],out);
        return <div key={k} style={{fontSize:layout.sizes[k],whiteSpace:'nowrap',opacity:lo,
          transform:`translateY(${(1-lo)*30}px)`}}>
          {line.map((w,j)=>{
            const H = hs>=0 && w.a<he && w.b>hs;
            return <React.Fragment key={j}>{j?' ':''}<span style={{color:H?ACID:'#fff'}}>{w.w}</span></React.Fragment>;
          })}
        </div>;
      })}
    </div>

    {s.photo&&s.credit?<div style={{position:'absolute',top:1430,left:70,maxWidth:766,padding:'12px 18px',
      borderRadius:12,background:'rgba(2,12,19,.87)',fontFamily:'Arial,sans-serif',fontSize:34,lineHeight:1.18,
      fontWeight:600,overflowWrap:'anywhere',opacity:1-o}}>{s.credit}</div>:null}
  </AbsoluteFill>;
};

const Clip:React.FC<{titleText:string}> = ({titleText}) => {
  const scenes = parse(titleText);
  const continuous = titleText.startsWith('pilot4:');
  return <>
    {continuous&&scenes[0].audio?<Audio src={'http://127.0.0.1:3100/'+scenes[0].audio+'.wav'}/>:null}
    {scenes.map((s,i)=><Sequence key={i} from={scenes.slice(0,i).reduce((n,x)=>n+x.frames,0)} durationInFrames={s.frames}>
      <Shot s={s} index={i} count={scenes.length} continuous={continuous}/>
    </Sequence>)}
  </>;
};

export const RemotionRoot:React.FC = () => <Composition id="HelloWorld" component={Clip} width={1080} height={1920}
  durationInFrames={450} fps={30} defaultProps={{titleText:'Videopilot'}}
  calculateMetadata={({props})=>({durationInFrames:parse(props.titleText).reduce((sum,s)=>sum+s.frames,0)})}/>;