import {DatabaseSync} from 'node:sqlite';
import {transformSync} from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';const nodeRequire=createRequire(import.meta.url);
export function harness(getUser=()=>null){
 const sql=new DatabaseSync(':memory:');for(const file of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+file,'utf8').replaceAll('--> statement-breakpoint',''));
 const DB={prepare(query){let args=[];const statement={bind(...values){args=values;return statement},async first(){return sql.prepare(query).get(...args)||null},async all(){return {results:sql.prepare(query).all(...args)}},async run(){return {meta:{changes:Number(sql.prepare(query).run(...args).changes)}}}};return statement},async batch(statements){sql.exec('BEGIN');try{const results=[];for(const s of statements)results.push(await s.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}};
 const objects=new Map(),BUCKET={async put(key,bytes){objects.set(key,new Uint8Array(bytes))},async get(key,options){let bytes=objects.get(key);if(bytes&&options?.range)bytes=bytes.slice(options.range.offset,options.range.offset+options.range.length);return bytes?{body:bytes,arrayBuffer:async()=>bytes.buffer}:null},async delete(key){objects.delete(key)}};
 const env={DB,BUCKET},cache=new Map();
 function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file).exports;if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file,'utf8'));const module={exports:{}};cache.set(file,module);let source=fs.readFileSync(file,'utf8');if(file.endsWith('/lib/security.ts'))source=source.replace('catch(e){if(e instanceof AppError)','catch(e){if(!(e instanceof AppError))console.error(e);if(e instanceof AppError)');const code=transformSync(source,{loader:file.endsWith('.ts')?'ts':'js',format:'cjs'}).code;const require=name=>{if(name==='cloudflare:workers')return {env,waitUntil:p=>p.catch(()=>{})};if(name.endsWith('chatgpt-auth'))return {getChatGPTUser:async()=>{const u=getUser();return u?.userId==='owner'?{...u,email:'logincj@daum.net'}:null}};if(name.startsWith('.')){let resolved=path.resolve(path.dirname(file),name);if(!fs.existsSync(resolved))resolved+='.ts';return load(resolved)}return nodeRequire(name)};new Function('exports','module','require',code)(module.exports,module,require);return module.exports}
 return {sql,DB,BUCKET,env,load,objects};
}
