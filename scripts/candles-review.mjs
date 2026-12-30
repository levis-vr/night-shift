import assert from 'node:assert/strict';

// Derive the expected test response from the exact rendered paper's clues.
export function solveCandles(text){
 const flat=text.replace(/\s+/g,' ');
 assert.match(flat,/разнёс 25 свечей/);
 assert.match(flat,/вдвое больше свечей, чем в конюшню/);
 assert.match(flat,/на одну свечу больше, чем в конюшню/);
 assert.match(flat,/на три свечи больше, чем в лазарет/);
 assert.match(flat,/на одну свечу меньше, чем на кухню/);
 assert.match(flat,/Архив\s+Лазарет\s+Кухня\s+Конюшня\s+Караульная/);
 const candidates=[];
 for(let stable=1;stable<=9;stable++){
  const kitchen=stable*2,infirmary=stable+1,archive=infirmary+3,guard=kitchen-1;
  const row=[archive,infirmary,kitchen,stable,guard];
  if(row.every(n=>n>=1&&n<=9)&&new Set(row).size===5&&row.reduce((sum,n)=>sum+n,0)===25)candidates.push(row.join(''));
 }
 assert.equal(candidates.length,1);
 return candidates[0];
}
