import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
if (existsSync('.env')) {
  console.log('Keeping existing .env.');
} else {
  writeFileSync('.env', `ROLEPREP_ENCRYPTION_KEY=${randomBytes(32).toString('base64')}\nROLEPREP_ADDR=127.0.0.1:8080\nROLEPREP_DB=.sqlite/roleprep.db\nROLEPREP_DEMO=false\n`, { mode: 0o600, flag: 'wx' });
  console.log('Created private .env with a new encryption key. Keep this key to decrypt saved provider credentials.');
}
