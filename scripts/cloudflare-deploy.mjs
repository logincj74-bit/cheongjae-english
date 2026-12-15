// 청재영어를 원장 Cloudflare 계정에 배포한다.
// 1) npm run build  2) node scripts/cloudflare-deploy.mjs  (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID 필요)
// 빌드 산출물의 자리표시 이름·DB id를 실제 값으로 바꾼 뒤 wrangler deploy를 실행한다.
import {readFileSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';

const NAME = 'cheongjae-english';
const D1_ID = process.env.CHEONGJAE_D1_ID;
if (!D1_ID) throw new Error('CHEONGJAE_D1_ID(운영 D1 데이터베이스 id)를 지정하세요.');
const file = new URL('../dist/server/wrangler.json', import.meta.url);
const config = JSON.parse(readFileSync(file, 'utf8'));
config.name = NAME;
config.workers_dev = true;
config.d1_databases = [{binding: 'DB', database_name: NAME, database_id: D1_ID, migrations_dir: '../../drizzle'}];
config.r2_buckets = [{binding: 'BUCKET', bucket_name: NAME}];
writeFileSync(file, JSON.stringify(config, null, 2));
const run = spawnSync('npx', ['wrangler', 'deploy', '--config', 'dist/server/wrangler.json'], {stdio: 'inherit'});
process.exit(run.status ?? 1);
