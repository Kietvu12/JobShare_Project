const subtreeIds=node=>[Number(node.id),...(node.children||[]).flatMap(subtreeIds)];
function categoryIndex(tree){return new Map(tree.flatMap(function walk(n){return [[Number(n.id),n],...(n.children||[]).flatMap(walk)];}));}
function readSelection(params,tree){
 const index=categoryIndex(tree),roots=new Set(tree.map(n=>Number(n.id)));
 const ids=key=>(params.get(key)||'').split(',').map(Number).filter(id=>index.has(id));
 let fields=ids('fieldIds'),types=ids('jobTypeIds');
 if(!fields.length&&!types.length&&params.get('category')){const id=Number(params.get('category'));if(index.has(id))(roots.has(id)?fields:types).push(id);}
 let locations=[];try{const x=JSON.parse(params.get('locations')||'[]');if(Array.isArray(x))locations=x.filter(v=>v&&['Japan','Vietnam'].includes(v.country)&&typeof v.location==='string').map(v=>({country:v.country,location:v.location,...(typeof v.locationJp==='string'?{locationJp:v.locationJp}:{}),...(typeof v.jpId==='string'?{jpId:v.jpId}:{})}));}catch{}
 if(!locations.length&&params.get('location'))locations=[{country:'Japan',location:params.get('location')}];
 return {fieldIds:[...new Set(fields)],jobTypeIds:[...new Set(types)],locations};
}
function writeSelection(params,selection){
 for(const key of ['fieldIds','jobTypeIds'])selection[key].length?params.set(key,selection[key].join(',')):params.delete(key);
 selection.locations.length?params.set('locations',JSON.stringify(selection.locations)):params.delete('locations');
 params.delete('category');params.delete('location');return params;
}
function toggleCategory(selection,node,isRoot){
 const next=structuredClone(selection),id=Number(node.id);
 if(isRoot){if(next.fieldIds.includes(id)){next.fieldIds=next.fieldIds.filter(x=>x!==id);const branch=new Set(subtreeIds(node));next.jobTypeIds=next.jobTypeIds.filter(x=>!branch.has(x));}else next.fieldIds.push(id);}
 else{const ids=subtreeIds(node),remove=ids.some(x=>next.jobTypeIds.includes(x));next.jobTypeIds=remove?next.jobTypeIds.filter(x=>!ids.includes(x)):[...new Set([...next.jobTypeIds,...ids])];}
 return next;
}
function categoryQueryIds(selection,tree){
 // Original yn(): detailed job types take priority; otherwise expand selected major fields.
 if(selection.jobTypeIds.length)return [...new Set(selection.jobTypeIds)];
 const index=categoryIndex(tree);return [...new Set(selection.fieldIds.flatMap(id=>index.has(id)?subtreeIds(index.get(id)):[id]))];
}
const locationKey=l=>l.jpId?`Japan:${l.jpId}`:`${l.country}:${l.location}`;
// Keep the source API's ||| OR wire format. Legacy jobs often contain only
// municipality romaji (e.g. Meguroku), so include master-derived aliases too.
const serializeLocations=locations=>[...new Set(locations.flatMap(l=>{
 if(l.country!=='Japan'||!l.jpId)return [l.searchTerm||l.locationJp||l.location];
 const name=l.jpId.split('|').slice(1).join('|');
 return [l.locationJp,l.locationJp?.replace(/\s+/g,''),l.location,name,l.location.includes(' ')?l.location.slice(l.location.indexOf(' ')+1):l.location];
}).filter(Boolean))].join('|||');
function toggleLocations(current,items){const keys=new Set(items.map(locationKey)),all=items.every(x=>current.some(y=>locationKey(y)===locationKey(x)));return all?current.filter(x=>!keys.has(locationKey(x))):[...current.filter(x=>!keys.has(locationKey(x))),...items];}

export {subtreeIds, categoryIndex, readSelection, writeSelection, toggleCategory, categoryQueryIds, locationKey, serializeLocations, toggleLocations};
