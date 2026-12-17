export type Scene = {photo?:string; credit?:string; text:string; frames:number; highlight?:string; image?:string; video?:string; audio?:string; rate?:number};
export const parse = (title:string):Scene[] => {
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
