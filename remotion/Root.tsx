import * as React from 'react';
import {AbsoluteFill, Composition, Img, Sequence, useCurrentFrame} from 'remotion';

type Scene = {text: string; image?: string};
const length = 150;
const parse = (title: string): Scene[] => {
  if (!title.startsWith('pilot:')) {
    return [title, 'Tre scener på femten sekunder', 'Klar for egne bilder'].map(text => ({text}));
  }
  const list = JSON.parse(title.slice(6));
  if (!Array.isArray(list) || list.length !== 3) throw Error('Forventet tre scener');
  return list.map(({text,image}) => {
    if(typeof text !== 'string' || !text.trim() || text.length > 68) throw Error('Ugyldig tekst');
    if(image) {
      const u = new URL(image);
      if(u.protocol !== 'https:' || !['pixabay.com','cdn.pixabay.com'].includes(u.hostname) || u.port || u.username || u.password) throw Error('Ugyldig bildevert');
    }
    return {text,image};
  });
};

const Shot: React.FC<{scene: Scene; index: number}> = ({scene,index}) => {
  const frame = useCurrentFrame();
  const [missing,setMissing] = React.useState(false);
  const progress = frame/(length-1);
  const enter = 1 - Math.pow(1 - Math.min(1,frame/13),3);
  const accent = ['#C5FF61','#79E7FF','#FFCD79'][index];
  return <AbsoluteFill style={{overflow:'hidden',background:'radial-gradient(ellipse at 30% 15%,#2a5463,#091522 75%)',color:'white',fontFamily:'Arial, sans-serif'}}>
    {scene.image && !missing && <Img src={scene.image} onError={()=>setMissing(true)} style={{width:'100%',height:'100%',objectFit:'cover',transform:'scale('+(1.09-0.08*progress)+')'}}/>}
    <AbsoluteFill style={{background:'linear-gradient(180deg, transparent 18%, rgba(4,12,22,.38) 39%, rgba(4,12,22,.96) 77%)'}}/>
    <div style={{position:'absolute',left:80,width:796,bottom:524,transform:'translateY('+(1-enter)*38+'px)',opacity:enter}}>
      <div style={{display:'flex',gap:10,marginBottom:40}}>
        {[0,1,2].map(i=><div key={i} style={{width:94,height:9,background:'#ffffff45',borderRadius:8,overflow:'hidden'}}>
          <div style={{height:'100%',width:(i<index?100:i===index?100*progress:0)+'%',background:accent}}/>
        </div>)}
      </div>
      <div style={{fontSize:scene.text.length>48?72:84,lineHeight:1.09,fontWeight:800,letterSpacing:-2,overflowWrap:'anywhere',textShadow:'0 3px 18px #0009'}}>{scene.text}</div>
    </div>
  </AbsoluteFill>;
};

const Clip: React.FC<{titleText:string}> = ({titleText}) => <>
  {parse(titleText).map((scene,index)=><Sequence key={index} from={index*length} durationInFrames={length}><Shot scene={scene} index={index}/></Sequence>)}
</>;
export const RemotionRoot: React.FC = () => <Composition id="HelloWorld" component={Clip} durationInFrames={3*length} fps={30} width={1080} height={1920} defaultProps={{titleText:'Videopilot'}}/>;
