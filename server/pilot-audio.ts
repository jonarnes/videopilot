import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';

const token = process.env.PILOT_AUDIO_TOKEN;
const clips = new Map<string,Buffer>();
export function wav(pcm:Buffer){
  const h=Buffer.alloc(44);
  h.write('RIFF');h.writeUInt32LE(pcm.length+36,4);h.write('WAVEfmt ',8);
  h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);
  h.writeUInt32LE(24000,24);h.writeUInt32LE(48000,28);h.writeUInt16LE(2,32);
  h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(pcm.length,40);
  return Buffer.concat([h,pcm]);
}
if(token && token.length>=32){
  createServer(async(req,res)=>{
    const path=req.url||'';
    const fail=(status:number)=>{res.writeHead(status);res.end();};
    if(req.method==='GET'&&path==='/health'){res.end('ok');return;}
    if(req.method==='POST'&&path==='/photo'){
      if(req.headers.authorization!=='Bearer '+token)return fail(401);
      const chunks:Buffer[]=[];
      let size=0;
      try{
        for await(const chunk of req){
          size+=chunk.length;
          if(size>8000000)return fail(413);
          chunks.push(chunk);
        }
      }catch{return fail(400);}
      const data=Buffer.concat(chunks);
      const header=data.subarray(0,8).toString('hex');
      if(!header.startsWith('ffd8ff') && header!=='89504e470d0a1a0a')return fail(415);
      if(clips.size>=120||[...clips.keys()].filter(k=>k.endsWith('.photo')).length>=12)return fail(429);
      const id=randomUUID(),key='/'+id+'.photo';
      clips.set(key,data);
      setTimeout(()=>clips.delete(key),1800000).unref();
      res.writeHead(200,{'Content-Type':'application/json'});
      res.end(JSON.stringify({id}));return;
    }
    if(req.method==='POST'&&path==='/pcm'){
      if(req.headers.authorization!=='Bearer '+token)return fail(401);
      const chunks:Buffer[]=[];let size=0;
      try{
        for await(const b of req){size+=b.length;if(size>672000)return fail(413);chunks.push(b);}
      }catch{return fail(400);}
      if(size<4800||size%2)return fail(422);
      if(clips.size>=120)return fail(429);
      const id=randomUUID(),key='/'+id+'.wav';
      clips.set(key,wav(Buffer.concat(chunks)));
      setTimeout(()=>clips.delete(key),1800000).unref();
      res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({id,seconds:size/48000}));return;
    }
    const data=clips.get(path);
    if(!data||!['GET','HEAD'].includes(req.method||''))return fail(404);
    const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
    const start=m?Number(m[1]):0,end=m&&m[2]?Math.min(data.length-1,Number(m[2])):data.length-1;
    if(start>end)return fail(416);
    if(m)res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+data.length);
    res.writeHead(m?206:200,{'Access-Control-Allow-Origin':'*','Content-Type':path.endsWith('.photo')?(data[0]===255?'image/jpeg':'image/png'):'audio/wav','Content-Length':end-start+1,'Accept-Ranges':'bytes'});
    res.end(req.method==='HEAD'?undefined:data.subarray(start,end+1));
  }).listen(3100,'0.0.0.0');
}else console.warn('Pilot audio disabled: set PILOT_AUDIO_TOKEN (min 32 characters)');
