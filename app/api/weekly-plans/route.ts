import {formGet,formPost,formDelete} from '../../../lib/form-records';
import {weekly_plans} from '../../../lib/form-validators';
export const dynamic='force-dynamic';
export const GET=(req:Request)=>formGet(req,'weekly-plans');
export const POST=(req:Request)=>formPost(req,'weekly-plans',weekly_plans);
export const DELETE=(req:Request)=>formDelete(req,'weekly-plans');
