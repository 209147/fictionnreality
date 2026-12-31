// Display the full-width label without rewriting previously saved titles or categories.
export const cgLabel=value=>String(value??"").replace(/CG/g,"ＣＧ");
export const searchKey=value=>String(value??"").replace(/ＣＧ/gi,"CG").toLocaleLowerCase();

// A work owns its cover. A fallback is always derived, never copied or saved.
export function groupCGWorks(works,records){
 const groups=new Map(works.map(w=>[w.id,{...w,entries:[]}]));
 for(const record of records){
  if(record.kind!=="cg")continue;
  const key=groups.has(record.workId)?record.workId:"";
  if(!groups.has(key))groups.set(key,{id:"",title:"未分類",entries:[]});
  const group=groups.get(key);
  group.entries.push(record);
  group.cover??=record.photos[0];
 }
 return [...groups.values()];
}
// Count gallery images only, not the cover or entries without images.
export function workImageCount(work){return work.entries.reduce((total,record)=>total+record.photos.length,0);}

export function findCGWorks(groups,matching,query){
 const q=searchKey(query.trim());
 if(!q)return groups;
 const hits=new Set(matching.map(r=>r.id));
 return groups.filter(w=>searchKey(w.title).includes(q)||w.entries.some(r=>hits.has(r.id)));
}

// null is the "all" tab; an empty string represents an unlabelled CG.
export function cgCategory(record){return cgLabel(record.fields?.subtitle).trim();}
export function cgCategories(entries){return [null,...new Set(entries.map(cgCategory))];}
export function filterCGCategory(entries,category){return category===null?entries:entries.filter(r=>cgCategory(r)===cgLabel(category));}
export function cgGalleryEntries(entries,category){return filterCGCategory(entries,category).flatMap(record=>record.photos.length?record.photos.map((photo,photoIndex)=>({record,photo,photoIndex})):[{record,photo:null,photoIndex:0}]);}
