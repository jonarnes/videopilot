import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {stat,rename,rm} from 'node:fs/promises';

const run = promisify(execFile);
const limit = 5 * 1024 * 1024;

export async function fitNotion(file:string,seconds:number) {
  const original = (await stat(file)).size;
  if(original <= limit) return;
  if(!(seconds>0 && Number.isFinite(seconds))) throw Error('Invalid duration');
  const tmp = file+'.notion.mp4';
  let kbps = Math.floor(limit*0.94*8/1000/seconds-128);
  try {
    for(let attempt=0;attempt<3 && kbps>200;attempt++){
      await run('ffmpeg',['-nostdin','-v','error','-y','-i',file,
        '-map','0:v:0','-map','0:a:0?','-c:v','libx264','-threads','2',
        '-preset','veryfast','-pix_fmt','yuv420p','-b:v',kbps+'k',
        '-maxrate',kbps+'k','-bufsize',kbps+'k','-c:a','aac','-b:a','128k',
        '-movflags','+faststart',tmp],{timeout:120000});
      const size=(await stat(tmp)).size;
      if(size>0 && size<=limit){
        await rename(tmp,file);
        console.info('Notion MP4 bytes',original,'->',size);
        return;
      }
      kbps=Math.floor(kbps*0.88*limit/size);
    }
    throw Error('Could not fit MP4 under 5 MiB');
  } finally {await rm(tmp,{force:true});}
}
