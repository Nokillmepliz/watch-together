"""Reconcile source-backed cast metadata for identical canonical work keys.

Usage: python scripts/reconcile-actor-work-casts.py actor-profiles reviewed-json-dir
Only existing exact work keys are merged. Actor-specific role/plot data is not
changed. The generated JSON directory can be passed to build-actor-directory.mjs.
"""
import json,sys,pathlib,copy
profiles_dir,review_dir=map(pathlib.Path,sys.argv[1:3])
profiles={}
for path in sorted(profiles_dir.glob('*.js')):
    text=path.read_text();data=json.loads(text.split('export default ',1)[1].rstrip().removesuffix(';'))
    profiles[data['id']]=data
for path in sorted(review_dir.glob('*.json')):
    data=json.loads(path.read_text());profiles[data['id']]=data

def namekey(row):
    return ''.join(c for c in (row.get('original') or row.get('name') or '').casefold() if c.isalnum())
def stable_ids(row):
    ids=set()
    for field in ('tvmazeId','koficPersonId','actorId'):
        v=row.get(field)
        if not v:continue
        v=str(v)
        if field=='tvmazeId':ids.add('tvmaze:'+v.removeprefix('tvmaze:'))
        elif field=='koficPersonId':ids.add('kofic:'+v.removeprefix('kofic:'))
        elif v.isdigit():ids.add('tvmaze:'+v)
        else:ids.add(v)
    return ids
def merge_rows(rows):
    out=[]
    for row in rows:
        ids=stable_ids(row);n=namekey(row)
        existing=next((x for x in out if ids&stable_ids(x) or (n and namekey(x)==n and (not ids or not stable_ids(x)))),None)
        if existing is None:out.append(copy.deepcopy(row));continue
        # Older verified labels/character evidence remain authoritative.
        for k,v in row.items():
            if k not in existing or not existing[k]:existing[k]=copy.deepcopy(v)
        if not any('\u0400'<=c<='\u04ff' for c in existing.get('name','')) and any('\u0400'<=c<='\u04ff' for c in row.get('name','')):
            existing['name']=row['name']
    return out
def unique_links(rows):
    seen=set();out=[]
    for row in rows:
        if not row.get('url') or row['url'] in seen:continue
        seen.add(row['url']);out.append(copy.deepcopy(row))
    return out
def merge(a,b):
    out=copy.deepcopy(a)
    for k,v in b.items():
        if k not in out or not out[k]:out[k]=copy.deepcopy(v)
    out['cast']=merge_rows(a.get('cast',[])+b.get('cast',[]))
    out['castTotal']=max(a.get('castTotal') or 0,b.get('castTotal') or 0,len(out['cast']))
    for k in ('sources','titleSources','posterSources','posterAlternatives'):
        links=unique_links(a.get(k,[])+b.get(k,[]))
        if links:out[k]=links
    scope=' · '.join(dict.fromkeys(t.strip() for s in (a.get('scope'),b.get('scope')) if s for t in s.split(' · ') if t.strip()))
    if scope:out['scope']=scope
    out['complete']=bool(a.get('complete') or b.get('complete')) and not ('антолог' in scope.lower() or 'эпизод' in scope.lower())
    eps={}
    for ep in a.get('episodeCasts',[])+b.get('episodeCasts',[]):
        k=str(ep.get('episodeId') or ep.get('id') or (str(ep.get('title'))+' '+str(ep.get('airdate'))))
        if k in eps:
            eps[k]['cast']=merge_rows(eps[k].get('cast',[])+ep.get('cast',[]))
            eps[k]['sources']=unique_links(eps[k].get('sources',[])+ep.get('sources',[]))
        else:eps[k]=copy.deepcopy(ep)
    if eps:out['episodeCasts']=list(eps.values())
    return out
by_work={}
for p in profiles.values():
    for k,entry in p.get('creditCasts',{}).items():
        by_work.setdefault(k,[]).append((p,entry))
changed=set()
def normalized(entry):
    out=copy.deepcopy(entry)
    old=out.get('cast',[])
    out['cast']=merge_rows(old)
    # A provider count larger than the listed roster is evidence of unseen cast.
    # A count exactly matching an old duplicated roster is the observed count.
    known_total=out.get('castTotal') or 0
    out['castTotal']=max(known_total if known_total>len(old) else 0,len(out['cast']))
    return out
for k,rows in by_work.items():
    shared=normalized(rows[0][1])
    for _,entry in rows[1:]: shared=merge(shared,normalized(entry))
    for p,entry in rows:
        if entry!=shared:p['creditCasts'][k]=copy.deepcopy(shared);changed.add(p['id'])
for aid in changed:
    (review_dir/(aid+'.json')).write_text(json.dumps(profiles[aid],ensure_ascii=False,indent=2))
print('Shared exact cast works:',sum(len(v)>1 for v in by_work.values()),'updated profiles:',sorted(changed))
