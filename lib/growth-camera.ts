import {db} from './security';
export async function cameraSchema(){await db().prepare(`CREATE TABLE IF NOT EXISTS growth_camera_sessions (
 id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, study_date TEXT NOT NULL,
 started_at TEXT NOT NULL, expires_at TEXT NOT NULL, file_id TEXT UNIQUE,
 captured_at TEXT, received_at TEXT
)`).run();}
export const captureView=(r:any)=>r?.received_at?{source:'camera',capturedAt:r.captured_at,receivedAt:r.received_at,sessionStartedAt:r.started_at}:null;
