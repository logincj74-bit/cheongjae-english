import {formGet,formPost,formDelete} from '../../../lib/form-records';
import {student_records} from '../../../lib/form-validators';
export const dynamic='force-dynamic';
export const GET=(req:Request)=>formGet(req,'student-records');
export const POST=(req:Request)=>formPost(req,'student-records',student_records);
export const DELETE=(req:Request)=>formDelete(req,'student-records');
