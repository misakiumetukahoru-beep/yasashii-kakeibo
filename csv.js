import {valid} from './ledger.js';

export const isMonth=value=>typeof value==='string'&&/^20\d\d-(0[1-9]|1[0-2])$/.test(value);
const csvQuote=value=>'"'+String(value).replace(/"/g,'""')+'"';

// Use a visible, non-formula prefix, not a quote or tab that Excel may strip.
// Normalize only a probe to recognize unsafe leading characters; do not rewrite saved text.
export function excelText(value){
 const flat=String(value).replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu,' ');
 const lead=flat.normalize('NFKC').replace(/^[\s'"]+/u,'');
 return /^[=+\-@\u2212\u2010-\u2015]/u.test(lead)?'文字: '+flat:flat;
}

export function createCsv(records, month=null){
 if(month!==null&&!isMonth(month))throw new TypeError('Invalid month');
 if(!Array.isArray(records)||!records.every(valid))throw new TypeError('Invalid ledger');
 const selected=records.filter(r=>month===null||r.date.slice(0,7)===month).sort((a,b)=>a.date.localeCompare(b.date));
 if(!selected.length)return null;
 const start=selected[0].date.slice(0,7),end=selected.at(-1).date.slice(0,7);
 const rows=[['日付','店名','内容','費目','金額（円）'].map(csvQuote).join(',')];
 for(const r of selected){
  for(const entry of r.items){
   const fields=[r.date,r.store==='（店名なし）'?'':r.store,entry.name,entry.category];
   // Dates and integer amounts have already been validated. No user-entered formula is emitted as a number.
   rows.push(fields.map((value,i)=>csvQuote(i===0?value:excelText(value))).join(',')+','+String(entry.amount));
  }
 }
 return {
  filename:month===null?'やさしい家計簿_全期間_'+start+(start===end?'':'〜'+end)+'.csv':'やさしい家計簿_'+month+'.csv',
  content:'\uFEFF'+rows.join('\r\n')+'\r\n',
  count:rows.length-1,
 };
}
