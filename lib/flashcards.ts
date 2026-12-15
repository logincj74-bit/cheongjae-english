import {catalog} from './vocabulary';
import {db,obj,fail,now} from './security';
const key='flashcard-catalog';
export async function readFlashcards(){
  const row=await db().prepare('SELECT value FROM app_settings WHERE key=?').bind(key).first<any>();
  return {row,state:row?obj(row.value):{version:0,nextWord:1000000,nextSet:10000,sets:[],words:[]}};
}
export function mergedFlashcards(state:any){
  const overrides=new Map(state.words.map((word:any)=>[word.id,word]));
  const words=[...catalog.words.map(word=>overrides.get(word.id)||word),...state.words.filter((word:any)=>word.id>=1000000)];
  return {sets:[...catalog.sets,...state.sets],words:words as any[]};
}
export async function activeFlashcards(){const {state}=await readFlashcards(),all=mergedFlashcards(state);return {...all,words:all.words.filter(word=>!word.deletedAt&&!word.purgedAt)}}
export async function writeFlashcards(row:any,state:any){
  state.version++;state.updatedAt=now();const value=JSON.stringify(state);
  const result=row?await db().prepare('UPDATE app_settings SET value=? WHERE key=? AND value=?').bind(value,key,row.value).run():await db().prepare('INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO NOTHING').bind(key,value).run();
  if(!result.meta.changes)fail('다른 화면에서 단어장이 변경되었습니다. 다시 불러와 주세요.',409);
}
