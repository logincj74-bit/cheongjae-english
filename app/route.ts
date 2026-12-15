import html from "./home.html?raw";
import {env} from 'cloudflare:workers';
import {repairConfirmedStudyDates} from '../lib/confirmed-study-date-repair';
export async function GET() {
 // Fixed owner-confirmed deployment backfill. No request parameters or public write API.
 try{if(env.DB)await repairConfirmedStudyDates(env.DB);}catch{console.error('Confirmed study-date repair did not complete; original records remain protected by its atomic transaction.');}
 return new Response(html, {headers:{"Content-Type":"text/html; charset=utf-8"}});
}
