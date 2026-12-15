import definitions from '../../../public/form-definitions.json';
import {validateRecord} from '../../../public/form-core.js';
import {formGet,formPost,formDelete} from '../../../lib/form-records';
import {handled,fail} from '../../../lib/security';
export const dynamic='force-dynamic';
const def=(req:Request)=>{const d=definitions.find(d=>d.key===new URL(req.url).searchParams.get('type'));if(!d)fail('양식을 확인해주세요.');return d};
export const GET=(req:Request)=>handled(async()=>formGet(req,def(req).key));
export const POST=(req:Request)=>handled(async()=>formPost(req,def(req).key,(data:any)=>validateRecord(def(req),data)));
export const DELETE=(req:Request)=>handled(async()=>formDelete(req,def(req).key));
