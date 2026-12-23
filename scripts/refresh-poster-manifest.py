"""Regenerate the per-poster content revisions used by the Service Worker."""
from pathlib import Path
import hashlib,json,re
root=Path(__file__).resolve().parents[1]
data={p.name:hashlib.sha256(p.read_bytes()).hexdigest()[:16] for p in sorted((root/'assets').glob('*-poster.webp'))}
path=root/'poster-cache.js'
source=path.read_text()
source,n=re.subn(r'const POSTER_REVISIONS=Object\.freeze\(\{[^\n]*\}\);',
                 'const POSTER_REVISIONS=Object.freeze('+json.dumps(data,separators=(',',':'))+');',source)
assert n==1
path.write_text(source)
