// The same frontend supports an optional authenticated server. GitHub Pages has
// no API endpoint and remains explicitly in local demo mode.
export async function fetchSession(){
 const response=await fetch('./api/session',{cache:'no-store',credentials:'same-origin',headers:{Accept:'application/json'}});
 if(response.status===404||!response.headers.get('content-type')?.includes('application/json'))return null;
 if(!response.ok)throw Error('Не удалось получить состояние');
 const data=await response.json();return data.mode==='shared'?data:null;
}
export async function request(path,data){
 const response=await fetch('./api/'+path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(data)});
 const json=await response.json();if(!response.ok)throw Error(json.error||'Не удалось выполнить действие');return json;
}
