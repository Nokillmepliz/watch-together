// Private Google Sheets attachment + feedback protocol; no public asset URLs.
export const FEEDBACK_ATTACHMENT_TAB='FeedbackAttachments';
export const FEEDBACK_ATTACHMENT_HEADER=Object.freeze(['watch-together-attachment-v1','chunk','base64']);
export const ATTACHMENT_CHUNK=30000;
export const MAX_ATTACHMENT_BYTES=1024*1024;
export const MAX_ATTACHMENTS=3;
export const FEEDBACK_STATUSES=new Set(['new','in_progress','needs_info','done','declined']);
const EVENT_ID=/^[A-Za-z0-9_-]{1,128}$/;
const mimes=new Set(['image/png','image/jpeg','image/webp']);
const validId=id=>typeof id==='string'&&EVENT_ID.test(id);
export function attachmentName(value){
 if(typeof value!=='string')return null;
 const n=value.trim();return n&&n.length<=120&&!/[\x00-\x1f\x7f/\\]/.test(n)?n:null;
}
export function cleanAttachments(value){
 if(value===undefined)return [];
 if(!Array.isArray(value)||value.length>MAX_ATTACHMENTS)return null;
 const seen=new Set(),out=[];
 for(const a of value){
  if(!a||!validId(a.id)||seen.has(a.id)||!attachmentName(a.name)||!mimes.has(a.mime)||!Number.isInteger(a.size)||a.size<12||a.size>MAX_ATTACHMENT_BYTES||!Number.isSafeInteger(a.start)||a.start<2||a.start>1000000||a.count!==Math.ceil(Math.ceil(a.size/3)*4/ATTACHMENT_CHUNK))return null;
  seen.add(a.id);out.push({id:a.id,name:attachmentName(a.name),mime:a.mime,size:a.size,start:a.start,count:a.count});
 }
 return out;
}
export function cleanFeedbackAction(body){
 if(!['feedback','feedback-reply','feedback-answer'].includes(body?.type))return null;
 const type=body.type, attachments=cleanAttachments(body.attachments);
 if(!attachments||typeof body.text!=='string'||body.text.trim().length>2000)return null;
 const text=body.text.trim();if(!text&&!attachments.length)return null;
 const action={type,text};
 if(type==='feedback'){
  if(body.subject!==undefined){const subject=typeof body.subject==='string'?body.subject.trim():null;if(subject===null||subject.length>120)return null;if(subject)action.subject=subject}
 }else{
  if(!validId(body.id))return null;action.id=body.id;
  if(type==='feedback-answer'){
   if(!FEEDBACK_STATUSES.has(body.status)||body.status==='new')return null;action.status=body.status;
   if(body.link!==undefined&&body.link!==''){
    if(typeof body.link!=='string'||body.link.length>2048)return null;
    try{const u=new URL(body.link);if(u.protocol!=='https:'||u.username||u.password)return null;action.link=u.href}catch{return null}
   }
  }
 }
 if(attachments.length)action.attachments=attachments;
 return action;
}
export function imageSignature(bytes,mime){
 if(!(bytes instanceof Uint8Array)||bytes.length<12)return false;
 const prefix=(...expected)=>expected.every((v,i)=>bytes[i]===v);
 if(mime==='image/png')return prefix(137,80,78,71,13,10,26,10);
 if(mime==='image/jpeg')return prefix(255,216,255);
 return mime==='image/webp'&&prefix(82,73,70,70)&&bytes[8]===87&&bytes[9]===69&&bytes[10]===66&&bytes[11]===80;
}
export function attachmentRows(id,bytes,mime){
 if(!validId(id)||bytes.length>MAX_ATTACHMENT_BYTES||!imageSignature(bytes,mime))throw Error('Разрешены только настоящие изображения PNG, JPG или WebP до 1 МБ.');
 let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
 const encoded=btoa(binary),rows=[];
 for(let i=0;i<encoded.length;i+=ATTACHMENT_CHUNK)rows.push([id,rows.length,encoded.slice(i,i+ATTACHMENT_CHUNK)]);
 return rows;
}
export function appendedAttachmentStart(response,count){
 const match=/^(?:'FeedbackAttachments'|FeedbackAttachments)!A(\d+):C(\d+)$/.exec(response?.updates?.updatedRange||'');
 if(!match||Number(match[1])<2||Number(match[2])-Number(match[1])+1!==count||response.updates.updatedRows!==count)throw Error('Google не подтвердил сохранение изображения. Попробуйте ещё раз.');
 return Number(match[1]);
}
export function decodeAttachment(rows,ref){
 const validated=cleanAttachments([ref]);
 if(!validated||!Array.isArray(rows)||rows.length!==ref.count)throw Error('Изображение отсутствует или повреждено.');
 let encoded='';
 for(let i=0;i<rows.length;i++){
  const row=rows[i];if(!Array.isArray(row)||row.length!==3||row[0]!==ref.id||row[1]!==i||typeof row[2]!=='string'||row[2].length>ATTACHMENT_CHUNK||!(/^[A-Za-z0-9+/]+={0,2}$/).test(row[2])||(i<rows.length-1&&(row[2].length!==ATTACHMENT_CHUNK||row[2].includes('='))))throw Error('Изображение отсутствует или повреждено.');
  encoded+=row[2];
 }
 if(encoded.length!==Math.ceil(ref.size/3)*4)throw Error('Изображение отсутствует или повреждено.');
 let binary;try{binary=atob(encoded)}catch{throw Error('Изображение отсутствует или повреждено.')}
 const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
 if(bytes.length!==ref.size||!imageSignature(bytes,ref.mime)||btoa(binary)!==encoded)throw Error('Изображение отсутствует или повреждено.');
 return bytes;
}
export function feedbackAttachmentRefs(wish){
 return [...(wish?.attachments||[]),...(wish?.messages||[]).flatMap(message=>message.attachments||[])];
}
