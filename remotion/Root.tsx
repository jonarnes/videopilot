import * as React from 'react';
import {AbsoluteFill, Composition, Img, OffthreadVideo, Sequence, useCurrentFrame} from 'remotion';

type Scene = {text:string; frames:number; highlight?:string; image?:string; video?:string};
const parse = (title:string):Scene[] => {
  const v2=title.startsWith('pilot2:');
  const rows = v2 ? JSON.parse(title.slice(7)) : title.startsWith('pilot:') ?
    JSON.parse(title.slice(6)) : [title,'En idé blir til en video','Klar for egne bilder'].map(text=>({text}));
  if(!Array.isArray(rows)||![3,4,5].includes(rows.length)) throw Error('Ugyldig antall scener');
  const scenes=rows.map(({text,frames,highlight,image,video})=>{
    if(typeof text!=='string'||!text.trim()||text.length>68)throw Error('Ugyldig tekst');
    for(const src of [image,video])if(src){
      const url=new URL(src);
      if(url.protocol!=='https:'||!['cdn.pixabay.com','pixabay.com'].includes(url.hostname)||url.port||url.username||url.password)throw Error('Ugyldig mediekilde');
    }
    if(v2&&(!Number.isInteger(frames)||frames<1))throw Error('Ugyldig varighet');
    return {text,frames:v2?frames:150,highlight,image,video};
  });
  if(scenes.reduce((n,s)=>n+s.frames,0)!==450)throw Error('Forventet 15 sekunder');
  return scenes;
};
const full:React.CSSProperties={width:'100%',height:'100%',objectFit:'cover'};
const Shot:React.FC<{s:Scene;index:number;count:number}>=({s,index,count})=>{
  const f=useCurrentFrame();
  const [badPhoto,disablePhoto]=React.useState(false);
  const t=(f+1)/s.frames;
  const k=1-Math.pow(1-Math.min(1,(f+1)/9),3);
  const accent='#D5FF70';
  const word=s.highlight||'';
  const i=word?s.text.indexOf(word):-1;
  const size=s.text.length>48?70:s.text.length>34?79:index===0?96:88;
  return <AbsoluteFill style={{overflow:'hidden',background:'radial-gradient(circle at 25% 25%,#236274,#071620 82%)',color:'white',fontFamily:'Arial,sans-serif'}}>
    {s.video?<OffthreadVideo muted src={s.video} style={full}/>:s.image&&!badPhoto?
      <Img src={s.image} onError={()=>disablePhoto(true)} style={{...full,transform:'scale('+(1.01+t*.08)+')'}}/>:null}
    <AbsoluteFill style={{background:'linear-gradient(180deg,#01101900 8%,#03121C45 32%,#03121CEB 71%,#03121CFA 100%)'}}/>
    <div style={{position:'absolute',left:78,width:800,bottom:508,transform:'translateY('+(1-k)*25+'px)',opacity:0.7+0.3*k}}>
      <div style={{display:'flex',gap:10,marginBottom:38}}>
        {Array.from({length:count},(_,j)=><div key={j} style={{width:410/count,height:10,borderRadius:6,background:'#ffffff59',overflow:'hidden'}}>
          <div style={{width:(j<index?100:j===index?t*100:0)+'%',height:'100%',background:accent}}/>
        </div>)}
      </div>
      <div style={{fontSize:size,fontWeight:800,letterSpacing:-2,lineHeight:1.09,overflowWrap:'anywhere',textShadow:'0 3px 16px #000c'}}>
        {i<0?s.text:<>{s.text.slice(0,i)}<span style={{color:accent}}>{word}</span>{s.text.slice(i+word.length)}</>}
      </div>
    </div>
  </AbsoluteFill>;
};
const Clip:React.FC<{titleText:string}>=({titleText})=>{
  const scenes=parse(titleText);
  return <>{scenes.map((s,i)=><Sequence key={i} from={scenes.slice(0,i).reduce((n,x)=>n+x.frames,0)} durationInFrames={s.frames}>
    <Shot s={s} index={i} count={scenes.length}/>
  </Sequence>)}</>;
};
export const RemotionRoot:React.FC=()=> <Composition id="HelloWorld" component={Clip} width={1080} height={1920} durationInFrames={450} fps={30} defaultProps={{titleText:'Videopilot'}}/>;
