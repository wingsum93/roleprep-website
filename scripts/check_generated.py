from pathlib import Path
import hashlib,subprocess,sys
files=[Path('backend/internal/api/api.gen.go'),Path('frontend/src/api/schema.gen.ts')]
before={p:hashlib.sha256(p.read_bytes()).digest() for p in files}
subprocess.run(['make','generate'],check=True)
changed=[str(p) for p in files if hashlib.sha256(p.read_bytes()).digest()!=before[p]]
if changed:
 print('Generated contract drift:',', '.join(changed));sys.exit(1)
print('Generated Go handlers and TypeScript client schema match backend/api/openapi.json.')
