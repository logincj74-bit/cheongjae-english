import {formGet,formPost,formDelete} from '../../../lib/form-records';
import {error_notes} from '../../../lib/form-validators';
export const dynamic='force-dynamic';
export const GET=(req:Request)=>formGet(req,'error-notes');
export const POST=(req:Request)=>formPost(req,'error-notes',error_notes);
export const DELETE=(req:Request)=>formDelete(req,'error-notes');
