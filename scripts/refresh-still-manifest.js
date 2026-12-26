// Public exact catalog still URLs only. No private, auth, page or other network requests.
import {catalog} from '../catalog.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
// Actual public CDN samples returned ACAO * and >= 7-day max-age on 26 Dec 2026.
const eligible=new Set(['image.tmdb.org','static.tvmaze.com','images.plex.tv','0.soompi.io','1.vikiplatform.com','dnm.nflximg.net','talkimg.imbc.com','is1-ssl.mzstatic.com','occ-0-3428-41.1.nflxso.net','disney.images.edge.bamgrid.com']);
const local={},remote=new Set();
for(const film of catalog)for(const still of film.stills||[])for(const record of [still,...(still.fallbacks||[])])for(const field of ['url','full','large','uhd','fallback']){
 const url=record[field];if(typeof url!=='string')continue;
 if(/^\.\/assets\/\d+-still-\d+(?:-full|-large|-uhd)?\.webp$/.test(url)){
  const name=url.slice('./assets/'.length);
  local[name]=createHash('sha256').update(readFileSync(new URL('../assets/'+name,import.meta.url))).digest('hex').slice(0,16);
 }else if(url.startsWith('https://')){
  const parsed=new URL(url);
  if(!parsed.username&&!parsed.password&&eligible.has(parsed.host))remote.add(parsed.href);
 }
}
writeFileSync(new URL('../still-cache-manifest.js',import.meta.url),'// Generated from public catalog by scripts/refresh-still-manifest.js.\nself.WT_STILL_MANIFEST='+JSON.stringify({local:Object.fromEntries(Object.entries(local).sort()),remote:[...remote].sort()})+';\n');
