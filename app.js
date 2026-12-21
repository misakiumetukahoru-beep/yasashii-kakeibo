import {cats,normalize,dateOK,sum,valid} from './ledger.js';
import {createCsv,isMonth} from './csv.js';
const $=id=>document.getElementById(id);
const storageKey='smartphone-class-ledger-v1';
const noShop='（店名なし）';
const yen=n=>n.toLocaleString('ja-JP')+' 円';
let records=[], snapshot=null, canSave=true, editing=null, pendingDelete=null;
function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function localDay(d=new Date()){
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function read(){
 try{
  const raw=localStorage.getItem(storageKey);
  const data=JSON.parse(raw??'[]');
  if(!Array.isArray(data)||!data.every(valid))throw Error();
  snapshot=raw;records=data;canSave=true;return true;
 }catch{
  canSave=false;$('status').textContent='保存済みの記録を開けません。上書きしない設定にしています。';return false;
 }
}
function saveRecords(next){
 if(!canSave)return false;
 try{
  if(localStorage.getItem(storageKey)!==snapshot){
   read();editing=null;resetForm($('day').value);
   render();$('status').textContent='別の画面で明細が変わりました。入力し直してください。';return false;
  }
  const raw=JSON.stringify(next);
  localStorage.setItem(storageKey,raw);snapshot=raw;records=next;return true;
 }catch{
  $('status').textContent='保存できませんでした。入力内容は残しています。ブラウザーの空き容量や設定をご確認ください。';return false;
 }
}
function field(parent,label,control){
 const l=el('label',label);l.append(control);parent.append(l);return control;
}
function row(item={}){
 const div=el('div');div.className='line-item';
 const name=el('input');name.maxLength=100;name.required=true;name.value=item.name??'';name.placeholder='例：牛乳';field(div,'商品名・内容',name);
 const amount=el('input');amount.inputMode='numeric';amount.maxLength=12;amount.required=true;amount.value=item.amount??'';amount.placeholder='例：198';field(div,'金額（円）',amount);
 const cat=el('select'),blank=el('option','費目を選ぶ');blank.value='';blank.disabled=true;cat.required=true;cat.append(blank);
 for(const c of cats){const option=el('option',c);option.value=c;cat.append(option);}
 cat.value=item.category??'';field(div,'費目',cat);
 div.values=()=>({name:name.value.trim(),amount:parseAmount(amount.value),category:cat.value});
 div.inputs={name,amount,cat};$('rows').append(div);return div;
}
function parseAmount(raw){
 const text=normalize(raw);
 return /^-?(?:\d{1,7}|\d{1,3}(?:,\d{3}){1,2})$/.test(text)&&Math.abs(Number(text.replace(/,/g,'')))<=9999999?Number(text.replace(/,/g,'')):null;
}
function resetForm(date=localDay()){
 editing=null;$('day').value=date||localDay();$('shop').value='';$('shop-box').open=false;
 $('rows').replaceChildren();row();$('cancel').hidden=true;$('save').textContent='家計簿に追加';$('entry-title').textContent='支出を入力';clearWarning();
}
function clearWarning(){$('possible').hidden=true;$('override').checked=false;}
function edit(index){
 if(!canSave)return;
 pendingDelete?.remove();pendingDelete=null;$('historymsg').textContent='';
 const rec=records[index];editing=index;$('day').value=rec.date;$('shop').value=rec.store===noShop?'':rec.store;$('shop-box').open=!!$('shop').value;
 $('rows').replaceChildren();
 for(const item of rec.items)row(item);
 $('cancel').hidden=false;$('save').textContent='訂正を保存';$('entry-title').textContent='明細を訂正';
 $('status').textContent='直したい欄を変えてから保存してください。';clearWarning();$('entry-title').focus();
}
function render(){
 pendingDelete=null;
 const typed=$('month').value;
 const month=/^20\d\d-(0[1-9]|1[0-2])$/.test(typed)?typed:localDay().slice(0,7), group=new Map();
 const selected=records.map((r,i)=>({r,i})).filter(({r})=>r.date.slice(0,7)===month).sort((a,b)=>b.r.date.localeCompare(a.r.date)||b.i-a.i);
 $('monthly').textContent=yen(selected.reduce((n,{r})=>n+r.total,0));
 for(const {r} of selected)for(const x of r.items)group.set(x.category,(group.get(x.category)||0)+x.amount);
 $('groups').replaceChildren(...cats.filter(c=>group.has(c)).map(c=>el('li',c+'：'+yen(group.get(c)))));
 const h=$('history');h.replaceChildren();
 if(!selected.length)h.append(el('p','この月の登録はありません。'));
 for(const {r,i} of selected){
  const d=el('details');d.className='entry-history';
  d.append(el('summary',[r.date,r.items.length===1?r.items[0].name:(r.store===noShop?'支出':r.store),yen(r.total)].join('　')));
  if(r.items.length===1&&r.store!==noShop)d.append(el('p',r.store));
  for(const x of r.items)d.append(el('p',x.name+' ／ '+x.category+' ／ '+yen(x.amount)));
  const actions=el('div');actions.className='buttons';
  const b=el('button','この明細を訂正');b.type='button';b.onclick=()=>edit(i);actions.append(b);
  const del=el('button','削除する');del.type='button';del.className='danger';actions.append(del);d.append(actions);h.append(d);
  del.onclick=()=>{
   if(!canSave){$('historymsg').textContent='現在の明細を開けないため削除できません。';return;}
   if(editing!==null){$('historymsg').textContent='先に訂正を保存するか、取り消してください。';return;}
   pendingDelete?.remove();
   const box=el('div');box.className='delete-confirm';pendingDelete=box;
   box.append(el('p',r.date+'の「'+(r.items.length===1?r.items[0].name:'この明細')+'」（'+yen(r.total)+'）を削除しますか？'));
   const confirm=el('button','この明細を削除');confirm.type='button';confirm.className='danger';
   const cancel=el('button','やめる');cancel.type='button';
   cancel.onclick=()=>{box.remove();pendingDelete=null;del.focus();};
   confirm.onclick=()=>{
    if(pendingDelete!==box||records[i]!==r||editing!==null)return;
    const next=records.filter((_,j)=>i!==j);
    if(saveRecords(next)){render();$('historymsg').textContent='明細を1件削除しました。';}
    else $('historymsg').textContent='削除は確定しませんでした。明細を開き直して確認してください。';
   };
   const choices=el('div');choices.className='buttons';choices.append(cancel,confirm);
   box.append(choices);d.append(box);cancel.focus();
  };
 }
}
const recordKey=r=>JSON.stringify([r.date,normalize(r.store),r.total,r.items.map(x=>[normalize(x.name),x.amount,x.category])]);
function fail(message,input){$('status').textContent=message;input?.focus();}
function submit(e){
 e.preventDefault();if(!canSave)return fail('このブラウザーでは保存できません。');
 const date=$('day').value, store=$('shop').value.trim()||noShop, lines=[...$('rows').children];
 if(!dateOK(date))return fail('日付を確認してください。',$('day'));
 const items=lines.map(r=>r.values()); const prior=editing===null?null:records[editing];
 for(let i=0;i<items.length;i++){
  const x=items[i],f=lines[i].inputs;
  if(!x.name)return fail('商品名・内容を入力してください。',f.name);
  if(!x.amount||(x.amount<0&&!(prior?.items[i]?.amount<0)))return fail('金額は1円から9,999,999円までの整数で入力してください。',f.amount);
  if(!cats.includes(x.category))return fail('費目を選んでください。',f.cat);
 }
 const total=sum(items);
 const rec={date,store,items,total,id:prior?.id??'',hash:prior?.hash??'',...(prior?.entryId?{entryId:prior.entryId}:{})};
 if(!valid(rec))return fail('合計額をご確認ください。');
 const duplicate=records.some((r,i)=>i!==editing&&recordKey(r)===recordKey(rec));
 if(duplicate&&!(prior&&recordKey(prior)===recordKey(rec))&&!$('override').checked){
  $('possible').hidden=false;return fail('同じ内容の支出が登録済みです。別の買い物なら、下の欄にチェックしてから追加してください。',$('override'));
 }
 const next=records.slice();
 if(editing===null){if(typeof globalThis.crypto?.randomUUID!=='function')return fail('安全な接続（HTTPS）でアプリを開き直してください。');rec.entryId=globalThis.crypto.randomUUID();next.push(rec);}else next[editing]=rec;
 const wasEdit=editing!==null; $('historymsg').textContent='';
 if(saveRecords(next)){
  resetForm(date);$('month').value=date.slice(0,7);render();
  $('status').textContent=wasEdit?'訂正を保存しました。':items[0].category+'に '+yen(total)+' を追加しました。';
 }
}
function savedCopy(r){
 return {date:r.date,store:r.store,total:r.total,items:r.items.map(x=>({name:x.name,amount:x.amount,category:x.category})),
  id:typeof r.id==='string'?r.id.slice(0,28):'',hash:/^[a-f0-9]{64}$/.test(r.hash)?r.hash:'',
  ...(/^[a-f0-9-]{36}$/.test(r.entryId)?{entryId:r.entryId}:{})};
}
read();resetForm();$('month').value=records.map(x=>x.date).sort().at(-1)?.slice(0,7)||localDay().slice(0,7);render();
if($('month').type==='text')$('month').placeholder='例：2027-03';
$('entry').addEventListener('submit',submit);
$('entry').addEventListener('input',e=>{if(e.target.id!=='override'){clearWarning();if(canSave)$('status').textContent='';}});
$('month').addEventListener('input',render);
$('cancel').onclick=()=>{resetForm();$('status').textContent='訂正を取り消しました。';$('entry-title').focus();};
$('backup').onclick=()=>{
 if(!records.length){$('backupmsg').textContent='まだ登録された記録はありません。';return;}
 const url=URL.createObjectURL(new Blob([JSON.stringify({format:storageKey,records})],{type:'application/json'})),a=el('a');
 a.href=url;a.download='やさしい家計簿_'+localDay()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
 $('backupmsg').textContent='控えを作りました。スマホの保存先をご確認ください。';
};
$('restore').onclick=()=>$('backupfile').click();
$('backupfile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 const msg=$('backupmsg');
 if(!canSave){msg.textContent='現在の明細を開けないため、上書きしませんでした。';return;}
 if(file.size>8*1024*1024){msg.textContent='控えが大きすぎます。';return;}
 try{
  const d=JSON.parse(await file.text());
  if(d.format!==storageKey||!Array.isArray(d.records)||!d.records.every(valid))throw Error();
  const next=records.slice();
  const ids=new Set(next.map(r=>r.entryId).filter(Boolean)), hashes=new Set(next.map(r=>r.hash).filter(Boolean)), keys=new Set(next.map(recordKey));
  for(const record of d.records){
   const x=savedCopy(record),key=recordKey(x);
   if((x.entryId?ids.has(x.entryId):keys.has(key))||(x.hash&&hashes.has(x.hash)))continue;
   next.push(x);keys.add(key);if(x.entryId)ids.add(x.entryId);if(x.hash)hashes.add(x.hash);
  }
  const added=next.length-records.length;
  if(added&&!saveRecords(next)){msg.textContent='控えを追加できませんでした。';return;}
  if(added){$('month').value=next.map(x=>x.date).sort().at(-1).slice(0,7);render();}
  msg.textContent=added+'件を追加しました。重複は追加していません。';
 }catch{msg.textContent='この家計簿の控えとして読み込めませんでした。';}
};

// CSV export reads only; refresh from this origin's saved ledger without writing or changing the form.
function exportCsv(scope){
 const info=$('csvmsg');
 const rawMonth=$('month').value;
 const month=scope==='all'?null:(rawMonth||localDay().slice(0,7));
 if(month!==null&&!isMonth(month)){info.textContent='「表示する月」を年と月で選んでください。例：2027-03';return;}
 let url=null;
 try{
  const saved=JSON.parse(localStorage.getItem(storageKey)??'[]');
  const file=createCsv(saved,month);
  if(!file){
   info.textContent=scope==='all'?'まだ登録された明細がありません。':month.replace('-','年')+'月の明細がありません。';
   return;
  }
  const a=el('a');url=URL.createObjectURL(new Blob([file.content],{type:'text/csv;charset=utf-8'}));
  a.href=url;a.download=file.filename;a.hidden=true;document.body.append(a);
  try{a.click();}finally{a.remove();}
  info.textContent=file.count+'件のCSVを用意しました。ダウンロード先をご確認ください。';
 }catch{
  info.textContent='CSVを作れませんでした。保存済みの明細を開き直してご確認ください。';
 }finally{
  if(url)setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
}
$('csv-month').onclick=()=>exportCsv('month');
$('csv-all').onclick=()=>exportCsv('all');
$('month').addEventListener('input',()=>{$('csvmsg').textContent='';});
