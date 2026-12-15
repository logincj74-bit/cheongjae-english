import source from '../data/english/vocabulary.json';
export const catalog=source;
export const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^가-힣a-z0-9]/g,'');
export const meanings=(s:string)=>[...new Set([s,...s.split(/[,;\/\n]+/)].map(x=>x.trim()).filter(Boolean))];
export function shuffle<T>(items:T[]){const a=[...items];for(let i=a.length-1;i>0;i--){const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
export function grade(questions:any[],answers:any,keys:Map<number,any>){return questions.map(q=>{const w=source.words.find(w=>w.id===q.id)||{id:q.id,word:q.word||'',meaning:q.expected||''},k=keys.get(w.id),meaning=q.expected||k?.meaning||w.meaning,accepted=q.accepted||[...meanings(meaning),...(k?.aliases||[])];const answer=typeof answers[q.id]==='string'?answers[q.id].trim():'';return {id:w.id,word:w.word,meaning,answer,correct:!!answer&&accepted.some((s:string)=>normalize(s)===normalize(answer))}})}
