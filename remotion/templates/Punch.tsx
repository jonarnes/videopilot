import {parse, Scene} from '../scenes';
import * as React from 'react';
import {
  AbsoluteFill, Audio, Easing, Img, OffthreadVideo, Sequence,
  interpolate, spring, useCurrentFrame, useVideoConfig,
} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Anton';

const {fontFamily: ANTON} = loadFont('normal', {weights: ['400'], subsets: ['latin', 'latin-ext']});



const YELLOW = '#FFE500';
const OUTLINE = [
  '0 7px 0 #000','7px 0 0 #000','-7px 0 0 #000','0 -7px 0 #000',
  '5px 5px 0 #000','-5px 5px 0 #000','5px -5px 0 #000','-5px -5px 0 #000',
  '0 14px 34px rgba(0,0,0,.6)',
].join(',');
const clamp = {extrapolateLeft:'clamp', extrapolateRight:'clamp'} as const;
const full:React.CSSProperties = {width:'100%',height:'100%',objectFit:'cover'};

const Shot:React.FC<{s:Scene;index:number;count:number;continuous:boolean}> = ({s,index,count,continuous}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const [badPhoto,disablePhoto] = React.useState(false);
  const t = (f+1)/s.frames;

  // Zoom punch on cut + slow Ken Burns drift
  const punch = interpolate(f,[0,8],[0.14,0],{...clamp,easing:Easing.out(Easing.cubic)});
  const move = `translateX(${(index%2?1:-1)*(t-.5)*4}%) scale(${1.04+.05*t+punch})`;
  const flash = interpolate(f,[0,3],[1,0],clamp);

  // Words with character ranges so multi-word highlights work
  const words = React.useMemo(()=>{
    const out:{w:string;a:number;b:number}[] = []; const re=/\S+/g; let m;
    while((m=re.exec(s.text))) out.push({w:m[0],a:m.index,b:m.index+m[0].length});
    return out;
  },[s.text]);
  const hs = s.highlight ? s.text.indexOf(s.highlight) : -1;
  const he = hs + (s.highlight?.length ?? 0);
  const step = Math.max(2, Math.min(4, Math.floor(s.frames*0.4/words.length)));
  const len = s.text.length;
  const size = len<=20?150:len<=34?132:len<=48?116:100;

  const hasMedia = s.photo || s.video || (s.image && !badPhoto);

  return <AbsoluteFill style={{overflow:'hidden',background:'#0b1a24',color:'white',fontFamily:ANTON}}>
    {s.audio&&!continuous?<Audio src={'http://127.0.0.1:3100/'+s.audio+'.wav'} playbackRate={s.rate||1}/>:null}

    {s.photo?<Img src={'http://127.0.0.1:3100/'+s.photo+'.photo'} style={{...full,transform:move}}/>
      :s.video?<OffthreadVideo muted src={s.video} style={{...full,transform:move}}/>
      :s.image&&!badPhoto?<Img src={s.image} onError={()=>disablePhoto(true)} style={{...full,transform:move}}/>:null}

    {!hasMedia?<div style={{position:'absolute',left:60,top:260,color:YELLOW,fontSize:520,opacity:.22,
      transform:`translateY(${60-110*t}px) rotate(-7deg) scale(${1+punch})`}}>0{index+1}</div>:null}

    {/* Readability: overall dim + bottom fade for the credit */}
    <AbsoluteFill style={{background:'rgba(0,0,0,.28)'}}/>
    <AbsoluteFill style={{background:'linear-gradient(180deg,#0000 60%,#000a 100%)'}}/>

    {/* Progress segments */}
    <div style={{position:'absolute',top:140,left:70,right:70,display:'flex',gap:12}}>
      {Array.from({length:count},(_,j)=><div key={j} style={{flex:1,height:12,borderRadius:6,background:'#ffffff55',overflow:'hidden'}}>
        <div style={{height:'100%',background:YELLOW,width:(j<index?100:j===index?t*100:0)+'%'}}/>
      </div>)}
    </div>

    {s.audio||continuous?<div style={{position:'absolute',bottom:0,right:0,background:'#000c',borderRadius:12,
      padding:'10px 18px',fontSize:15,fontFamily:'Arial,sans-serif',fontWeight:700}}>KI-generert stemme</div>:null}

    {/* Punch captions */}
    <div style={{position:'absolute',left:70,width:860,top:620,textAlign:'center',lineHeight:1.08,
      fontSize:size,textTransform:'uppercase'}}>
      {words.map(({w,a,b},j)=>{
        const H = hs>=0 && a<he && b>hs;
        const p = spring({frame:f-j*step,fps,config:{damping:11,stiffness:220,mass:.6}});
        return <span key={j} style={{display:'inline-block',margin:'0 12px 14px',
          opacity:f>=j*step?1:0,transform:`scale(${p}) rotate(${H?-3:0}deg)`,
          ...(H?{background:YELLOW,color:'#111',padding:'0 22px',borderRadius:18}:{textShadow:OUTLINE})}}>{w}</span>;
      })}
    </div>

    {s.photo&&s.credit?<div style={{position:'absolute',top:1410,left:70,maxWidth:766,padding:'12px 18px',
      borderRadius:12,background:'rgba(2,12,19,.87)',color:'#fff',fontFamily:'Arial,sans-serif',
      fontSize:34,lineHeight:1.18,fontWeight:600,overflowWrap:'anywhere'}}>{s.credit}</div>:null}

    {/* White flash on cut */}
    {flash>0?<AbsoluteFill style={{background:'#fff',opacity:flash}}/>:null}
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
