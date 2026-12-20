export const cats=['食費','日用品','交通費','交際費','娯楽・趣味','美容・衣服','医療費','水道光熱費','住居費','通信費','教育費','特別出費','その他','未分類'];
export const normalize=s=>String(s||'').normalize('NFKC').trim();
export function dateOK(s){
 if(!/^20\d\d-\d\d-\d\d$/.test(s))return false;
 const d=new Date(s+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s;
}
export const sum=items=>items.reduce((a,x)=>a+x.amount,0);
export function valid(r){return r&&dateOK(r.date)&&typeof r.store==='string'&&r.store.trim().length>0&&r.store.length<=80&&Number.isInteger(r.total)&&r.total>0&&r.total<=9999999&&Array.isArray(r.items)&&r.items.length>0&&r.items.length<=100&&r.items.every(x=>x&&typeof x.name==='string'&&x.name.trim().length>0&&x.name.length<=100&&Number.isInteger(x.amount)&&x.amount!==0&&Math.abs(x.amount)<=9999999&&cats.includes(x.category))&&sum(r.items)===r.total;}
