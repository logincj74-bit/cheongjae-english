import {active,owner,handled,json,origin,body,fail,safe,now,audit} from '../../../lib/security';
import {readFlashcards,mergedFlashcards,writeFlashcards} from '../../../lib/flashcards';
export const dynamic='force-dynamic';
export function GET(req:Request){return handled(async()=>{owner(await active(req));const {state}=await readFlashcards(),all=mergedFlashcards(state);return json({version:state.version,...all})})}
export function POST(req:Request){return handled(async()=>{
  origin(req);const a=owner(await active(req)),b=await body(req,1500000),{row,state}=await readFlashcards();
  if(b.version!==state.version)fail('다른 화면에서 단어장이 변경되었습니다. 다시 불러와 주세요.',409);
  const all=mergedFlashcards(state);
  if(b.action==='import'){
    const title=safe(b.title,120);if(!title||!Array.isArray(b.words)||!b.words.length||b.words.length>1000)fail('단어장 이름과 1~1,000개 단어를 확인해주세요.');
    if(all.words.length+b.words.length>12000)fail('단어장 전체 등록 한도를 초과했습니다.');
    const words=b.words.map((word:any)=>({word:safe(word.word,120),meaning:safe(word.meaning,1000)}));
    if(words.some((word:any)=>!word.word||!word.meaning))fail('모든 행에 영단어와 뜻을 입력해주세요.');
    const setId=state.nextSet++;state.sets.push({id:setId,title,ids:[]});
    for(const word of words)state.words.push({id:state.nextWord++,set:setId,...word,sourceNo:null});
  }else if(b.action==='save'){
    const original=all.words.find(word=>word.id===Number(b.id));if(!original||original.deletedAt||original.purgedAt)fail('수정할 단어를 확인해주세요.');
    const word=safe(b.word,120),meaning=safe(b.meaning,1000);if(!word||!meaning)fail('영단어와 뜻을 입력해주세요.');
    const edited={...original,word,meaning,updatedAt:now()};state.words=state.words.filter((entry:any)=>entry.id!==original.id);state.words.push(edited);
  }else{
    if(!['archive','restore','purge'].includes(b.action)||!b.confirm||!Array.isArray(b.ids)||!b.ids.length||b.ids.length>12000)fail('선택한 단어와 관리 작업을 확인해주세요.');
    const ids=[...new Set(b.ids.map(Number))];const selected=ids.map(id=>all.words.find(word=>word.id===id));
    if(selected.some(word=>!word||word.purgedAt||b.action!=='archive'&&!word.deletedAt))fail('선택한 단어 상태가 변경되었습니다. 다시 확인해주세요.',409);
    for(const word of selected){const edited={...word,updatedAt:now()};if(b.action==='archive')edited.deletedAt=now();if(b.action==='restore')edited.deletedAt=null;if(b.action==='purge'){edited.purgedAt=now();edited.word='';edited.meaning='';}state.words=state.words.filter((entry:any)=>entry.id!==edited.id);state.words.push(edited);}
  }
  await writeFlashcards(row,state);await audit(a,'flashcard-'+b.action,'catalog');return json({ok:true,version:state.version});
})}
