/** db:reset — remove the database files (schema is recreated by db:init). */
import { rmSync } from 'node:fs';
import path from 'node:path';

for (const candidate of [process.env.MERIDIAN_DB_PATH, process.env.PRISM_DB_PATH, 'data/meridian.db', 'data/prism.db'].filter(Boolean)) {
  const abs = path.resolve(process.cwd(), candidate);
  for (const f of [abs, `${abs}-wal`, `${abs}-shm`, `${abs}-journal`]) {
    try { rmSync(f); console.log('removed', f); } catch { /* absent */ }
  }
}
console.log('Database reset. Run `npm run db:init` to recreate.');
