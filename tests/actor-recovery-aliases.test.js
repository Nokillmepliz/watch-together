import test from 'node:test';
import assert from 'node:assert/strict';
import {actorCatalogMembers,actorDirectory} from '../actor-index.js';
test('four recovered cast contexts and duplicate alias rows use one confirmed actor',()=>{
 for(const [w,id,alias] of [['2826','82140','Пэ Су-бин'],['2826','82141','Хван Джон-ым'],['2826','82146','Ли Да-хи'],['52863','75768','Ё Джин-гу'],['70384','83496','Ким Ми Гён'],['91455','83496','Ким Ми Гён'],['64232','260343','Ан Дон Гу'],['54146','250095','Син До Хён'],['52863','285161','Чхве Сон-ын'],['66734','257228','Мун Сан Мин']]){
  const rows=actorCatalogMembers[w];assert.equal(rows.filter(x=>x.actorId===id).length,1);assert.equal(rows.filter(x=>!x.actorId&&x.name===alias).length,0);assert.ok(rows.find(x=>x.actorId===id).rolePhoto);
  assert.ok(actorDirectory.find(a=>a.id===id).workKeys.includes('tvmaze:'+w));
 }
});
