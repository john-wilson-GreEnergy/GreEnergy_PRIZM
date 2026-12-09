import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';

type Edit={description:string;actor:string;at:string};
type State={revision:number;entries:Record<string,Edit>;history:({code:string;previous:Edit|null}&Edit)[]};
export class TranslationStore {
  constructor(private file:string){}
  read():State{
    try{
      const s=JSON.parse(fs.readFileSync(this.file,'utf8'));
      if(!Number.isSafeInteger(s.revision)||!s.entries||!Array.isArray(s.history))throw Error('Invalid translation store.');
      return s;
    }catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return {revision:0,entries:{},history:[]};throw error;}
  }
  save(code:unknown,description:unknown,revision:unknown,actor:string){
    if(typeof code!=='string'||!/^\d{1,9}$/.test(code)||typeof description!=='string'||!description.trim()||description.length>600)throw Error('Enter a valid EMS code and a description of up to 600 characters.');
    const state=this.read();
    if(revision!==state.revision)throw Error('Translations changed. Refresh before saving again.');
    const next={description:description.trim(),actor,at:new Date().toISOString()};
    state.history.push({code,previous:state.entries[code]??null,...next});
    state.entries[code]=next;state.revision++;
    const body=JSON.stringify(state);
    if(Buffer.byteLength(body)>4*1024*1024)throw Error('Translation audit is full.');
    fs.mkdirSync(path.dirname(this.file),{recursive:true,mode:0o700});
    const temp=this.file+'.'+randomUUID();
    try{fs.writeFileSync(temp,body,{mode:0o600,flag:'wx'});fs.renameSync(temp,this.file);}
    finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}
    return state.revision;
  }
}
export const translationStore=new TranslationStore(path.resolve('.prizm-data/ems-notification-translations.json'));
