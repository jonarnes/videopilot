import * as React from 'react';
import {AbsoluteFill, Audio, Composition, Img, OffthreadVideo, Sequence, useCurrentFrame} from 'remotion';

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
const full:React.CSSProperties={width:'100%',height:'100%',objectFit:'cover'};
const Shot:React.FC<{s:Scene;index:number;count:number;continuous:boolean}>=({s,index,count,continuous})=>{
  const f=useCurrentFrame();
  const [badPhoto,disablePhoto]=React.useState(false);
  const t=(f+1)/s.frames;
  const k=1-Math.pow(1-Math.min(1,(f+1)/6),3);
  const accent=index%2?'#75EDFF':'#D5FF70';
  const move='translateX('+((index%2?1:-1)*(t-.5)*4)+'%) scale('+(1.05+.055*(1-k)+.065*t)+')';
  const word=s.highlight||'';
  const i=word?s.text.indexOf(word):-1;
  const size=s.text.length>48?70:s.text.length>34?79:index===0?106:92;
  return <AbsoluteFill style={{overflow:'hidden',background:'radial-gradient(circle at 25% 25%,#236274,#071620 82%)',color:'white',fontFamily:'Arial,sans-serif'}}>
    {s.audio&&!continuous?<Audio src={'http://127.0.0.1:3100/'+s.audio+'.wav'} playbackRate={s.rate||1}/>:null}
    {s.photo?<Img src={'http://127.0.0.1:3100/'+s.photo+'.photo'} style={{...full,transform:move}}/>:s.video?<OffthreadVideo muted src={s.video} style={{...full,transform:move}}/>:s.image&&!badPhoto?
      <Img src={s.image} onError={()=>disablePhoto(true)} style={{...full,transform:move}}/>:null}
    {!s.photo&&!s.video&&(!s.image||badPhoto)?<div style={{position:'absolute',left:76,top:302,color:accent,fontSize:440,fontWeight:900,opacity:.42,transform:'translateY('+(60-110*t)+'px) rotate(-7deg)'}}>0{index+1}</div>:null}
    <AbsoluteFill style={{background:'linear-gradient(180deg,#01101900 8%,#03121C45 32%,#03121CEB 71%,#03121CFA 100%)'}}/>
    {s.audio||continuous?<div style={{position:'absolute',top:190,left:78,background:'#041421cc',borderRadius:12,padding:'10px 18px',fontSize:31,fontWeight:700}}>KI-generert stemme</div>:null}
    <div style={{position:'absolute',left:78,width:800,bottom:538,transform:'translateY('+(1-k)*32+'px) scale('+(0.944+0.056*k)+')',opacity:0.7+0.3*k}}>
      <div style={{display:'flex',gap:10,marginBottom:38}}>
        {Array.from({length:count},(_,j)=><div key={j} style={{width:410/count,height:10,borderRadius:6,background:'#ffffff59',overflow:'hidden'}}>
          <div style={{width:(j<index?100:j===index?t*100:0)+'%',height:'100%',background:accent}}/>
        </div>)}
      </div>
      <div style={{fontSize:size,fontWeight:800,letterSpacing:-2,lineHeight:1.09,overflowWrap:'anywhere',textShadow:'0 3px 16px #000c'}}>
        {i<0?s.text:<>{s.text.slice(0,i)}<span style={{color:accent}}>{word}</span>{s.text.slice(i+word.length)}</>}
      </div>
    </div>
    {s.photo && s.credit ? <div style={{position:'absolute',top:1410,left:78,maxWidth:766,
      padding:'12px 18px',borderRadius:12,background:'rgba(2,12,19,.87)',color:'#fff',
      fontSize:34,lineHeight:1.18,fontWeight:600,overflowWrap:'anywhere',whiteSpace:'normal'}}>
      {s.credit}
    </div>:null}
  </AbsoluteFill>;
};
const Clip:React.FC<{titleText:string}>=({titleText})=>{
  const scenes=parse(titleText);
  const continuous=titleText.startsWith('pilot4:');
  return <>{continuous&&scenes[0].audio?<Audio src={'http://127.0.0.1:3100/'+scenes[0].audio+'.wav'}/>:null}{scenes.map((s,i)=><Sequence key={i} from={scenes.slice(0,i).reduce((n,x)=>n+x.frames,0)} durationInFrames={s.frames}>
    <Shot s={s} index={i} count={scenes.length} continuous={continuous}/>
  </Sequence>)}</>;
};
export const RemotionRoot:React.FC=()=> <Composition id="HelloWorld" component={Clip} width={1080} height={1920} durationInFrames={450} calculateMetadata={({props})=>({durationInFrames:parse(props.titleText).reduce((sum,s)=>sum+s.frames,0)})} fps={30} defaultProps={{titleText:'Videopilot'}}/>;
