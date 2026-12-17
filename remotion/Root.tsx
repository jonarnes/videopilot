import * as React from 'react';
import {Composition} from 'remotion';
import {Clip as Breaking} from './templates/Breaking';
import {Clip as Color} from './templates/Color';
import {Clip as Punch} from './templates/Punch';
import {parse} from './scenes';

const templates = {Breaking, Color, Punch};
function select(title:string) {
  if (!title.startsWith('pilot4:')) return Punch;
  const name = JSON.parse(title.slice(7))?.[0]?.template ?? 'Punch';
  if (name !== 'Breaking' && name !== 'Color' && name !== 'Punch') {
    throw new Error('Ukjent videomal');
  }
  return templates[name as keyof typeof templates];
}
const Video:React.FC<{titleText:string}> = ({titleText}) => {
  const Clip = select(titleText);
  return <Clip titleText={titleText}/>;
};
export const RemotionRoot:React.FC = () => (
  <Composition id="HelloWorld" component={Video} width={1080} height={1920}
    durationInFrames={450} fps={30} defaultProps={{titleText:'Videopilot'}}
    calculateMetadata={({props})=>{
      select(props.titleText);
      return {durationInFrames:parse(props.titleText).reduce((n,s)=>n+s.frames,0)};
    }}/>
);
