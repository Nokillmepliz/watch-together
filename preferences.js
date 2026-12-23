// Appearance preferences belong to this browser, never to the shared Google sheet.
export const DESCRIPTION_SIZE_KEY='watch-together-description-size-v1';
export const DEFAULT_DESCRIPTION_SIZE=16;
export function normalizeDescriptionSize(value){
 const size=Number(value);return [14,16,18].includes(size)?size:DEFAULT_DESCRIPTION_SIZE;
}
export function readDescriptionSize(storage){
 try{return normalizeDescriptionSize(storage.getItem(DESCRIPTION_SIZE_KEY))}catch{return DEFAULT_DESCRIPTION_SIZE}
}
export function saveDescriptionSize(storage,value){
 const size=normalizeDescriptionSize(value);
 try{storage.setItem(DESCRIPTION_SIZE_KEY,String(size))}catch{}
 return size;
}
