import {copy} from './content.js';
import {subtreeIds,categoryIndex,readSelection,writeSelection,toggleCategory,categoryQueryIds,locationKey,serializeLocations,toggleLocations} from './filter-model.js';
import {local,escapeHtml as e} from './model.js';
import {icon,flatten,rootFor,iconFor,toneFor} from './ui.js';
const pickerCopy={
 vi:{confirm:'Xác nhận',clear:'Xóa lựa chọn',selected:n=>`Đã chọn: ${n}`,country:'Quốc gia',countries:{Vietnam:'Việt Nam',Japan:'Nhật Bản'},group:'Nhóm nghề',detail:'Chi tiết nhóm đang xem',city:'Thành phố / quận',all:'Chọn tất cả trong nhóm',countryHint:'Mở quốc gia, rồi chọn địa điểm bên dưới.',categoryHint:'Ô chọn để lọc · Tên nhóm để xem chi tiết',locationHint:'Chọn nhiều địa điểm · Xác nhận để áp dụng',leafHint:'Nhóm này không có phân loại chi tiết hơn.',vnHint:'Danh sách tỉnh/thành theo dữ liệu JobShare gốc.'},
 en:{confirm:'Confirm',clear:'Clear selection',selected:n=>`Selected: ${n}`,country:'Country',countries:{Vietnam:'Vietnam',Japan:'Japan'},group:'Major categories',detail:'Category details',city:'City / ward',all:'Select all in this group',countryHint:'Open a country, then select locations below.',categoryHint:'Checkbox to select · Group name to browse',locationHint:'Select multiple locations · Confirm to apply',leafHint:'This category has no further subdivisions.',vnHint:'Provinces and cities from the original JobShare data.'},
 ja:{confirm:'確定',clear:'選択をクリア',selected:n=>`選択済み：${n}件`,country:'国',countries:{Vietnam:'ベトナム',Japan:'日本'},group:'職種の大分類',detail:'職種の詳細',city:'市区町村',all:'このグループをすべて選択',countryHint:'国を開いて、勤務地を選択してください。',categoryHint:'チェックで選択・分類名で詳細を表示',locationHint:'複数選択できます・確定して適用',leafHint:'この分類には下位分類がありません。',vnHint:'元のJobShareデータに基づく省・市の一覧です。'}
};
function setupPicker({lang,t,tree,master,getSelection,onCommit}){
 const p=pickerCopy[lang],dialog=document.querySelector('#value-picker'),index=categoryIndex(tree);
 let type,draft,catPath=[],expanded=new Set(),country='Japan',region=master.regions[0].id,pref='01',level=0,enabled=new Set(['Japan']),opener;
 const mobile=()=>matchMedia('(max-width:767px)').matches;
 const label=node=>local(node,'name',lang),locLabel=node=>lang==='ja'?node.name:node.en||node.name;
 const count=()=>type==='category'?draft.fieldIds.length+draft.jobTypeIds.length:draft.locations.length;
 const checked=items=>{const n=items.filter(x=>draft.locations.some(y=>locationKey(y)===locationKey(x))).length;return {checked:n===items.length&&n>0,partial:n>0&&n<items.length};};
 function checkRow({key,text,checked=false,partial=false,browse='',active=false,depth=0}){
  return `<div class="multi-row ${active?'is-active':''}" style="--depth:${Math.min(depth,5)}"><label class="multi-check" title="${e(text)}"><input type="checkbox" data-check="${e(key)}" aria-label="${e(text)}" ${checked?'checked':''} ${partial?'data-partial="true"':''}></label>${browse?`<button type="button" class="multi-name" data-browse="${e(browse)}" ${active?'aria-current="true"':''}><span>${e(text)}</span>${icon('chevron')}</button>`:`<label class="multi-name multi-leaf" data-label="${e(key)}">${e(text)}</label>`}</div>`;
 }
 function nav(key,text,active){return `<button type="button" class="multi-nav ${active?'is-active':''}" data-browse="${e(key)}" ${active?'aria-current="true"':''}><span>${e(text)}</span>${icon('chevron')}</button>`;}
 const col=(title,body,extra='')=>`<section class="multi-pane ${extra}"><h3>${e(title)}</h3>${body}</section>`;
 function catRow(node,depth=0){const root=tree.some(x=>x.id===node.id),ids=subtreeIds(node),selected=root?draft.fieldIds.includes(Number(node.id)):ids.every(id=>draft.jobTypeIds.includes(id)),partial=!root&&!selected&&ids.some(id=>draft.jobTypeIds.includes(id)),has=node.children?.length;
  return checkRow({key:`cat:${node.id}`,text:label(node),checked:selected,partial,browse:has?`cat:${node.id}`:'',active:catPath.includes(Number(node.id)),depth});}
 function branch(nodes,depth=0){return nodes.map(n=>catRow(n,depth)+(n.children?.length&&expanded.has(Number(n.id))?branch(n.children,depth+1):'')).join('');}
 function categoryBody(){const root=index.get(catPath[0])||tree[0];
  if(mobile()){const current=index.get(catPath.at(-1));return col(current?label(current):p.group,(current?current.children:tree).map(n=>catRow(n)).join(''));}
  const children=root.children||[];return col(p.group,tree.map(n=>catRow(n)).join(''))+col(label(root),children.length?`<button type="button" class="select-group" data-all-category="${root.id}">${e(p.all)}</button>${branch(children)}`:`<p class="multi-hint">${e(p.leafHint)}</p>`);
 }
 const nodesForPref=()=>master.japan[pref]||[];
 const entriesForPref=()=>nodesForPref().flatMap(n=>(n.wards||[n]).map(x=>x.entry));
 function cityBody(){return `<button type="button" class="select-group" data-all-location>${e(p.all)}</button>`+nodesForPref().map((n,i)=>{
  if(n.wards?.length){const items=n.wards.map(w=>w.entry);return checkRow({key:`city:${i}`,text:locLabel(n),...checked(items),browse:`city:${i}`,active:expanded.has(`city:${i}`)})+(expanded.has(`city:${i}`)?n.wards.map((w,j)=>checkRow({key:`ward:${i}:${j}`,text:lang==='ja'?w.wardName:w.en,...checked([w.entry]),depth:1})).join(''):'');}
  return checkRow({key:`city:${i}`,text:locLabel(n),...checked([n.entry])});
 }).join('');}
 function locationBody(){
  const countries=col(p.country,master.countries.map(c=>checkRow({key:`country:${c}`,text:p.countries[c],checked:enabled.has(c),browse:`country:${c}`,active:country===c})).join('')+`<p class="multi-hint">${e(p.countryHint)}</p>`);
  const provinces=()=>col(t.prefecture,master.vietnam.map((name,i)=>checkRow({key:`vn:${i}`,text:name,...checked([{country:'Vietnam',location:name}])})).join('')+`<p class="multi-hint">${e(p.vnHint)}</p>`);
  const regions=()=>col(t.region,master.regions.map(r=>nav(`region:${r.id}`,lang==='ja'?r.ja:r.en,region===r.id)).join(''));
  const prefectures=()=>col(t.prefecture,(master.regions.find(r=>r.id===region)?.prefectureCodes||[]).map(code=>nav(`pref:${code}`,lang==='ja'?master.prefs[code].ja:master.prefs[code].en,pref===code)).join(''));
  const cities=()=>col(`${lang==='ja'?master.prefs[pref].ja:master.prefs[pref].en} · ${p.city}`,cityBody());
  if(mobile()){if(level===0)return countries;if(country==='Vietnam')return provinces();return level===1?regions():level===2?prefectures():cities();}
  return countries+(!enabled.has(country)?col(p.countries[country],`<p class="multi-hint">${e(p.countryHint)}</p>`):(country==='Vietnam'?provinces():regions()+prefectures()+cities()));
 }
 function render(focusKey,focusType='browse',keepScroll=true){
  const scrolls=keepScroll?[...dialog.querySelectorAll('.multi-pane')].map(x=>x.scrollTop):[];
  const title=type==='category'?t.categoryPicker:t.locationPicker;
  const r=master.regions.find(r=>r.id===region);
  const crumbs=type==='category'?catPath.map(id=>label(index.get(id))).join(' › '):[p.countries[country],...(country==='Japan'?[lang==='ja'?r.ja:r.en,lang==='ja'?master.prefs[pref].ja:master.prefs[pref].en]:[])].slice(0,mobile()?level:3).join(' › ');
  const back=mobile()&&(type==='category'?catPath.length:level)>0;
  dialog.className=`multi-picker type-${type} country-${country}`;
  dialog.innerHTML=`<header class="multi-head">${back?`<button type="button" class="multi-back" data-back aria-label="${e(t.back)}">${icon('left')}</button>`:''}<div><p class="picker-eyebrow">${e(type==='category'?t.category:t.location)}</p><h2 id="multi-title">${e(title)}</h2><p class="multi-subtitle">${e(type==='category'?p.categoryHint:p.locationHint)}</p></div><button type="button" class="multi-close" data-close aria-label="${e(t.close)}">${icon('close')}</button></header>${crumbs?`<p class="multi-crumbs">${e(crumbs)}</p>`:''}<div class="multi-body">${type==='category'?categoryBody():locationBody()}</div><footer class="multi-footer"><div><button type="button" class="clear-selection" data-clear-draft>${e(p.clear)}</button><span role="status" aria-live="polite">${e(p.selected(count()))}</span></div><button type="button" class="btn btn-primary" data-confirm>${e(p.confirm)}${icon('check')}</button></footer>`;
  dialog.querySelectorAll('[data-partial]').forEach(x=>x.indeterminate=true);
  dialog.querySelectorAll('.multi-pane').forEach((x,i)=>x.scrollTop=scrolls[i]||0);
  if(focusKey){const el=[...dialog.querySelectorAll(`[data-${focusType}]`)].find(x=>x.dataset[focusType]===focusKey)||dialog.querySelector('[data-back],[data-check],[data-browse]');el?.focus({preventScroll:true});}
 }
 function close(){dialog.close();opener?.setAttribute('aria-expanded','false');if(!document.querySelector('#filters.open'))document.body.style.overflow='';opener?.focus();}
 function open(kind,button){type=kind;opener=button;draft=structuredClone(getSelection());expanded=new Set();
  if(type==='category'){const first=draft.fieldIds[0]||tree.find(n=>subtreeIds(n).some(id=>draft.jobTypeIds.includes(id)))?.id||tree[0].id;catPath=mobile()?[]:[Number(first)];for(const n of index.values())if(n.children?.length)expanded.add(Number(n.id));}
  else{enabled=new Set(draft.locations.map(l=>l.country));if(!enabled.size)enabled.add('Japan');country=draft.locations[0]?.country||'Japan';pref=draft.locations.find(l=>l.country==='Japan')?.jpId?.split('|')[0]||'13';if(!master.prefs[pref])pref='13';region=master.regions.find(r=>r.prefectureCodes.includes(pref)).id;level=0;}
  render(null,'browse',false);dialog.showModal();button.setAttribute('aria-expanded','true');document.body.style.overflow='hidden';dialog.querySelector('[data-close]').focus();
 }
 document.querySelectorAll('[data-picker-trigger]').forEach(b=>b.addEventListener('click',()=>open(b.dataset.pickerTrigger,b)));
 dialog.addEventListener('cancel',ev=>{ev.preventDefault();close();});
 dialog.addEventListener('click',ev=>{
  const target=ev.target.closest('button,[data-label]');if(!target)return;
  if(target.hasAttribute('data-label')){const input=[...dialog.querySelectorAll('[data-check]')].find(x=>x.dataset.check===target.dataset.label);input?.click();return;}
  if(target.hasAttribute('data-close'))return close();
  if(target.hasAttribute('data-confirm')){onCommit(structuredClone(draft));close();return;}
  if(target.hasAttribute('data-clear-draft')){if(type==='category'){draft.fieldIds=[];draft.jobTypeIds=[];}else draft.locations=[];render();dialog.querySelector('[data-clear-draft]').focus();return;}
  if(target.hasAttribute('data-back')){if(type==='category')catPath.pop();else level=Math.max(0,level-1);render(null,'browse',false);dialog.querySelector('[data-back],[data-browse]')?.focus();return;}
  if(target.hasAttribute('data-all-category')){const ids=(index.get(Number(target.dataset.allCategory)).children||[]).flatMap(subtreeIds);draft.jobTypeIds=ids.every(id=>draft.jobTypeIds.includes(id))?draft.jobTypeIds.filter(id=>!ids.includes(id)):[...new Set([...draft.jobTypeIds,...ids])];render();dialog.querySelector('[data-all-category]')?.focus({preventScroll:true});return;}
  if(target.hasAttribute('data-all-location')){draft.locations=toggleLocations(draft.locations,entriesForPref());enabled.add('Japan');render();dialog.querySelector('[data-all-location]')?.focus({preventScroll:true});return;}
  const browse=target.dataset.browse;if(!browse)return;const [kind,id]=browse.split(':');
  if(kind==='cat'){if(mobile())catPath.push(Number(id));else if(tree.some(n=>n.id===Number(id)))catPath=[Number(id)];else expanded.has(Number(id))?expanded.delete(Number(id)):expanded.add(Number(id));}
  if(kind==='country'){country=id;enabled.add(id);level=1;}
  if(kind==='region'){region=id;pref=master.regions.find(r=>r.id===id).prefectureCodes[0];level=2;expanded.clear();}
  if(kind==='pref'){pref=id;level=3;expanded.clear();}
  if(kind==='city')expanded.has(browse)?expanded.delete(browse):expanded.add(browse);
  render(browse,'browse',!mobile()||kind==='city');
  if(!mobile()&&['country','region','pref'].includes(kind))dialog.querySelector('.multi-pane:last-child').scrollTop=0;
  if(!mobile()&&kind==='cat'&&tree.some(n=>n.id===Number(id)))dialog.querySelector('.multi-pane:last-child').scrollTop=0;
 });
 dialog.addEventListener('change',ev=>{const key=ev.target.dataset.check;if(!key)return;const [kind,id,ward]=key.split(':');
  if(kind==='cat')draft=toggleCategory(draft,index.get(Number(id)),tree.some(n=>n.id===Number(id)));
  if(kind==='country'){if(enabled.has(id)){enabled.delete(id);draft.locations=draft.locations.filter(l=>l.country!==id);}else{enabled.add(id);country=id;}}
  if(kind==='vn'){enabled.add('Vietnam');draft.locations=toggleLocations(draft.locations,[{country:'Vietnam',location:master.vietnam[Number(id)]}]);}
  if(kind==='city'){const n=nodesForPref()[Number(id)];enabled.add('Japan');draft.locations=toggleLocations(draft.locations,(n.wards||[n]).map(x=>x.entry));}
  if(kind==='ward'){enabled.add('Japan');draft.locations=toggleLocations(draft.locations,[nodesForPref()[Number(id)].wards[Number(ward)].entry]);}
  render(key,'check',true);
 });
 matchMedia('(max-width:767px)').addEventListener('change',()=>{if(dialog.open){if(type==='category'&&!catPath.length&&!mobile())catPath=[Number(tree[0].id)];render();}});
 return {isOpen:()=>dialog.open};
}

export {pickerCopy, setupPicker};
