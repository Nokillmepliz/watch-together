// Private current-presence cells in the already shared spreadsheet.
// No append, profile names, page/url, or history in the application.
export const PRESENCE_TAB='Presence';
export const PRESENCE_HEADER=['watch-together-presence-v1','consent','expires-ms'];
export const HEARTBEAT_MS=55000, PRESENCE_TTL_MS=110000;
const SHEET_ID=184031286;
const memberIds=profiles=>Object.keys(profiles||{}).sort((a,b)=>Number(!!profiles[b].admin)-Number(!!profiles[a].admin)||a.localeCompare(b));
export function parsePresence(rows,ids,now=Date.now()){
 if(!Array.isArray(rows)||JSON.stringify(rows[0])!==JSON.stringify(PRESENCE_HEADER))throw Error('Не удалось проверить таблицу статусов.');
 return ids.map((id,i)=>{
  const row=rows[i+1]||[];
  if(row[0]!==id)throw Error('Участники таблицы статусов не совпадают.');
  const enabled=row[1]===true,expiry=Number(row[2]||0);
  return {enabled,expiry,status:enabled?(Number.isFinite(expiry)&&expiry>=0&&expiry<=now+PRESENCE_TTL_MS+10000?(expiry>now?'online':'offline'):'unknown'):'unknown'};
 });
}
export class PresenceClient{
 constructor(drive,{now=Date.now,storage=globalThis.localStorage}={}){this.drive=drive;this.now=now;this.storage=storage}
 context(){
  const d=this.drive,c=d.requireConnection(),last=d.last?.data;
  if(!d.connected||d.connecting||last?.user?.id!==c.actor)throw Error('Войдите в общую фильмотеку.');
  const ids=memberIds(last.profiles);if(ids.length!==2||!ids.includes(c.actor))throw Error('Статус доступен только двум участникам.');
  const i=ids.indexOf(c.actor);
  return {c,ids,i,base:'https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(c.fileId)};
 }
 valid(x){if(this.drive.connection!==x.c||!this.drive.connected||this.drive.connecting||this.drive.last?.data?.user?.id!==x.c.actor)throw Error('Подключение изменилось.')}
 range(x,r){return x.base+'/values/'+encodeURIComponent("'"+PRESENCE_TAB+"'!"+r)}
 async exists(x){
  const res=await this.drive.api(x.base+'?fields=sheets.properties(title,sheetId)',x.c.token);
  this.valid(x);return (res.sheets||[]).some(s=>s.properties?.title===PRESENCE_TAB);
 }
 async rows(x){
  const res=await this.drive.api(this.range(x,'A1:C3')+'?valueRenderOption=UNFORMATTED_VALUE',x.c.token);
  this.valid(x);return parsePresence(res.values,x.ids,this.now());
 }
 async read(x=this.context()){
  if(!await this.exists(x))return {exists:false,own:false,other:'unknown'};
  const data=await this.rows(x);
  return {exists:true,own:data[x.i].enabled,other:data[x.i].enabled?data[1-x.i].status:'unknown',otherExpiry:data[x.i].enabled?data[1-x.i].expiry:0};
 }
 async create(x){
  // Atomic initialization, private by virtue of the existing Drive ACL.
  // Concurrent first activation: only one addSheet will succeed.
  const rows=[PRESENCE_HEADER,...x.ids.map(id=>[id,false,0])].map(r=>({values:r.map(v=>({userEnteredValue:typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{boolValue:v}:{numberValue:v}}))}));
  try{await this.drive.api(x.base+':batchUpdate',x.c.token,{method:'POST',body:JSON.stringify({requests:[
   {addSheet:{properties:{sheetId:SHEET_ID,title:PRESENCE_TAB,gridProperties:{rowCount:3,columnCount:3}}}},
   {updateCells:{start:{sheetId:SHEET_ID,rowIndex:0,columnIndex:0},rows,fields:'userEnteredValue'}}]})})}
  catch(e){if(!await this.exists(x))throw e}
  this.valid(x);
 }
 async put(x,columns,values){
  this.valid(x);const row=x.i+2;
  const r=columns==='BC'?'B'+row+':C'+row:'C'+row;
  await this.drive.api(this.range(x,r)+'?valueInputOption=RAW',x.c.token,{method:'PUT',body:JSON.stringify({values:[values]})});
  this.valid(x);
 }
 rateKey(x){return 'wt-presence-rate-v1:'+x.c.fileId+':'+x.i}
 async consent(enabled,visible=true){
  const x=this.context();
  if(!await this.exists(x)){
   if(!enabled)return {exists:false,own:false,other:'unknown'};
   await this.create(x)
  }
  await this.rows(x); // never overwrite an unexpected tab/schema
  await this.put(x,'BC',[!!enabled,enabled&&visible?this.now()+PRESENCE_TTL_MS:0]);
  try{if(enabled&&visible)this.storage?.setItem(this.rateKey(x),String(this.now()));else this.storage?.removeItem(this.rateKey(x))}catch{}
  return this.read(x)
 }
 // Same browser tabs share a short lease to avoid redundant heartbeats.
 // It contains only the time of a write, not presence state or credentials.
 async heartbeat(visible=()=>true){
  const x=this.context(),status=await this.read(x);
  if(!status.own||!visible())return status;
  const key=this.rateKey(x);
  const write=async()=>{
   this.valid(x);if(!visible())return;
   const now=this.now();let last=0;
   try{last=Number(this.storage?.getItem(key)||0)}catch{}
   if(last<=now&&now-last<HEARTBEAT_MS-3000)return;
   // Revalidate consent after claiming the lease (another tab may revoke).
   const fresh=await this.rows(x);if(!fresh[x.i].enabled||!visible())return;
   try{this.storage?.setItem(key,String(now))}catch{}
   // Heartbeats never write consent, so even an in-flight write cannot undo revocation.
   await this.put(x,'C',[now+PRESENCE_TTL_MS]);
  };
  if(globalThis.navigator?.locks?.request){await navigator.locks.request(key,{ifAvailable:true},async lock=>{if(lock)await write()})}
  else await write();
  return this.read(x)
 }
}
