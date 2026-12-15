import {fail} from './security';
const inks=['black','purple','blue'];
export function checkedInk(value:any){
 if(value==null)return null;
 if(!value||typeof value!=='object'||value.version!==1||!Array.isArray(value.strokes)||value.strokes.length>400)fail('손글씨 형식을 확인해주세요.');
 let total=0;const strokes=value.strokes.map((stroke:any)=>{
  if(!stroke||!inks.includes(stroke.ink)||![2,4,6].includes(stroke.width)||!Array.isArray(stroke.points)||!stroke.points.length||stroke.points.length>2000)fail('손글씨 선 정보를 확인해주세요.');
  total+=stroke.points.length;if(total>10000)fail('필기가 너무 깁니다. 일부 내용을 키보드로 적거나 필기를 줄여주세요.');
  const points=stroke.points.map((point:any)=>{if(!Array.isArray(point)||point.length!==2||point.some((n:any)=>typeof n!=='number'||!Number.isFinite(n))||point[0]<0||point[0]>1000||point[1]<0||point[1]>650)fail('손글씨 좌표를 확인해주세요.');return point.map((n:number)=>Math.round(n*10)/10);});
  return {ink:stroke.ink,width:stroke.width,points};
 });return strokes.length?{version:1,strokes}:null;
}
export function checkedWriting(value:any){if(value==null)return {};if(typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!['plan','content','question'].includes(key)))fail('손글씨 항목을 확인해주세요.');return {plan:checkedInk(value.plan),content:checkedInk(value.content),question:checkedInk(value.question)};}
export const hasInk=(value:any)=>!!value?.strokes?.length;
export function writingSize(data:any){if(new TextEncoder().encode(JSON.stringify(data)).length>1200000)fail('기록의 필기 용량이 가득 찼습니다. 일부 코멘트는 짧은 텍스트로 남겨주세요.');}
