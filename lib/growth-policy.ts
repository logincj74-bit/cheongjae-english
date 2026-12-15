export const dayBefore=(date:string)=>new Date(Date.parse(date+'T00:00:00Z')-86400000).toISOString().slice(0,10);
export const editableStudyDay=(date:string,today:string)=>date>=dayBefore(today)&&date<=today;
export function defaultStudyDay(time:string){const kst=new Date(Date.parse(time)+9*3600000),today=kst.toISOString().slice(0,10);return kst.getUTCHours()<6?dayBefore(today):today;}
export function familyStudyData(data:any,owner:boolean){if(owner)return data;const {commentTrash,...visible}=data;return visible;}

export function needsExplicitStudyDate(date:string,time:string){const kst=new Date(Date.parse(time)+9*3600000),today=kst.toISOString().slice(0,10);return date===today&&defaultStudyDay(time)!==today;}
