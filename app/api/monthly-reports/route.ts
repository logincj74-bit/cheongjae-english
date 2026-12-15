import {formGet,formPost,formDelete} from '../../../lib/form-records';
import {monthly_reports} from '../../../lib/form-validators';
export const dynamic='force-dynamic';
export const GET=(req:Request)=>formGet(req,'monthly-reports');
export const POST=(req:Request)=>formPost(req,'monthly-reports',monthly_reports);
export const DELETE=(req:Request)=>formDelete(req,'monthly-reports');
