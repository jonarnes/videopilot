import {parse, Scene} from '../scenes';
import * as React from 'react';
import {
  AbsoluteFill, Audio, Easing, Img, OffthreadVideo, Sequence,
  interpolate, useCurrentFrame,
} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Anton';

const {fontFamily: ANTON} = loadFont('normal', {weights: ['400'], subsets: ['latin', 'latin-ext']});

// ---- Edit per video ----
const TAG_TEXT = 'BREAKING';
// ------------------------



const RED = '#E10600';
const YELLOW = '#FFD400';
const clamp = {extrapolateLeft:'clamp', extrapolateRight:'clamp'} as const;
const out = {...clamp, easing:Easing.out(Easing.cubic)};
const full:React.CSSProperties = {width:'100%',height:'100%',objectFit:'cover'};

const Shot:React.FC<{s:Scene;index:number;count:number;continuous:boolean}> = ({s,index,count,continuous}) => {
  const f = useCurrentFrame();
  const [badPhoto,disablePhoto] = React.useState(false);
  const t = (f+1)/s.frames;

  const move = `translateX(${(index%2?1:-1)*(t-.5)*4}%) scale(${1.06+.05*t})`;
  const tagIn = interpolate(f,[0,6],[0,1],out);
  const textIn = interpolate(f,[3,10],[0,1],out);
  // Small camera shake when the tag lands
  const shake = f>=5&&f<12 ? Math.sin(f*2.6)*interpolate(f,[5,12],[12,0],clamp) : 0;
  const dot = .3 + .7*Math.abs(Math.sin(f/5));

  const len = s.text.length;
  const size = len<=26 ? 120 : len<=44 ? 100 : 84;
  const i = s.highlight ? s.text.indexOf(s.highlight) : -1;
  const hasMedia = s.photo || s.video || (s.image && !badPhoto);

  return <AbsoluteFill style={{overflow:'hidden',background:'#0b0f14',color:'#fff',fontFamily:ANTON}}>
    {s.audio&&!continuous?<Audio src={'http://127.0.0.1:3100/'+s.audio+'.wav'} playbackRate={s.rate||1}/>:null}

    <AbsoluteFill style={{transform:`translateX(${shake}px)`}}>
      {s.photo?<Img src={'http://127.0.0.1:3100/'+s.photo+'.photo'} style={{...full,transform:move}}/>
        :s.video?<OffthreadVideo muted src={s.video} style={{...full,transform:move}}/>
        :s.image&&!badPhoto?<Img src={s.image} onError={()=>disablePhoto(true)} style={{...full,transform:move}}/>:null}
      {!hasMedia?<div style={{position:'absolute',left:60,top:240,color:RED,fontSize:520,opacity:.25,
        transform:`translateY(${60-110*t}px) rotate(-7deg)`}}>0{index+1}</div>:null}
      <AbsoluteFill style={{background:'linear-gradient(180deg,#0000 0%,#0005 30%,#000c 52%,#000d 100%)'}}/>

      {/* Scene counter */}
      <div style={{position:'absolute',top:150,right:70,background:'#000',padding:'6px 26px',borderRadius:14,fontSize:60}}>
        {index+1}/{count}
      </div>

      {s.audio||continuous?<div style={{position:'absolute',top:160,left:70,background:'#000c',borderRadius:12,
        padding:'10px 18px',fontSize:31,fontFamily:'Arial,sans-serif',fontWeight:700}}>KI-generert stemme</div>:null}

      {s.photo&&s.credit?<div style={{position:'absolute',top:240,left:70,maxWidth:766,padding:'12px 18px',
        borderRadius:12,background:'rgba(2,12,19,.87)',fontFamily:'Arial,sans-serif',fontSize:34,lineHeight:1.18,
        fontWeight:600,overflowWrap:'anywhere'}}>{s.credit}</div>:null}

      {/* Red tag slams in from the left */}
      <div style={{position:'absolute',top:690,left:70-(1-tagIn)*700,background:RED,padding:'10px 40px',
        display:'flex',alignItems:'center',gap:26,fontSize:76,letterSpacing:4}}>
        <div style={{width:34,height:34,borderRadius:'50%',background:'#fff',opacity:dot}}/>
        {TAG_TEXT}
      </div>

      {/* Boxed headline */}
      <div style={{position:'absolute',top:830,left:70,right:150,opacity:textIn,
        transform:`translateY(${(1-textIn)*80}px)`,lineHeight:1.42}}>
        <span style={{background:'#000000e6',padding:'4px 24px',fontSize:size,textTransform:'uppercase',
          WebkitBoxDecorationBreak:'clone',boxDecorationBreak:'clone'}}>
          {i<0?s.text:<>{s.text.slice(0,i)}<span style={{color:YELLOW}}>{s.highlight}</span>{s.text.slice(i+s.highlight!.length)}</>}
        </span>
      </div>
    </AbsoluteFill>
  </AbsoluteFill>;
};

// Ticker lives outside the scenes so it scrolls without restarting on each cut
// Ticker lives outside the scenes so it scrolls without restarting on each cut.
// It shows the text of every scene, joined with bullets.
const TICKER_SPEED = 8;        // px per frame
const CHAR_W = 31;             // approx. Anton width per character at 56px

const Ticker:React.FC<{text:string}> = ({text}) => {
  const g = useCurrentFrame();
  const unit = text.toUpperCase() + '  •  ';
  const reps = Math.max(2, Math.ceil(2200 / (unit.length * CHAR_W)));
  const half = Array(reps).fill(unit).join('');
  const halfPx = half.length * CHAR_W;
  const shift = ((g * TICKER_SPEED) / (2 * halfPx) * 100) % 50;
  return <div style={{position:'absolute',left:0,right:0,top:1440,height:96,background:YELLOW,overflow:'hidden',
    whiteSpace:'pre',display:'flex',alignItems:'center'}}>
    <div style={{width:'max-content',fontFamily:ANTON,fontSize:56,color:'#111',
      transform:`translateX(${-shift}%)`}}>{half}{half}</div>
  </div>;
};

export const Clip:React.FC<{titleText:string}> = ({titleText}) => {
  const scenes = parse(titleText);
  const continuous = titleText.startsWith('pilot4:');
  const tickerText = scenes.map(s => s.text.trim()).join('  •  ');
  return <AbsoluteFill>
    {continuous&&scenes[0].audio?<Audio src={'http://127.0.0.1:3100/'+scenes[0].audio+'.wav'}/>:null}
    {scenes.map((s,i)=><Sequence key={i} from={scenes.slice(0,i).reduce((n,x)=>n+x.frames,0)} durationInFrames={s.frames}>
      <Shot s={s} index={i} count={scenes.length} continuous={continuous}/>
    </Sequence>)}
    <Ticker text={tickerText}/>
  </AbsoluteFill>;
};
