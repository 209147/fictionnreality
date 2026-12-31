// Store repeated values as strings, preserving existing D1 records.
const separator={alias:"⸝",role:"．"};
const splitter={alias:/[⸝、]|\s+\/\s+/u,role:/[．·・‧•、]|\s+\/\s+/u};
export function splitCharacterField(kind,value){
 return String(value??"").split(splitter[kind]).map(v=>v.trim()).filter(Boolean);
}
export function serializeCharacterField(kind,values){
 return values.flatMap(v=>splitCharacterField(kind,v)).join(separator[kind]);
}
export function formatCharacterField(kind,value){
 return splitCharacterField(kind,value).join(kind==="alias"?" ⸝ ":"．");
}
// The profile heading has no delimiters for unfilled optional fields.
export function characterHeadingParts(title,fields={}){
 const age=String(fields.age??"").trim(),aliases=splitCharacterField("alias",fields.alias).join("⸝");
 return [String(title??"").trim(),[age,aliases].filter(Boolean).join("．")].filter(Boolean);
}
export function characterMultiField(doc,kind,label,value){
 const wrap=doc.createElement("div");wrap.className="field character-multi-field";
 const header=doc.createElement("div");header.className="character-multi-head";
 const heading=doc.createElement("span");heading.textContent=label;
 const add=doc.createElement("button");add.type="button";add.className="subtle character-multi-add";add.textContent="+";add.setAttribute("aria-label","新增"+label);
 header.append(heading,add);
 const hidden=doc.createElement("input");hidden.type="hidden";hidden.name=kind;hidden.value=value||"";
 const list=doc.createElement("div");list.className="character-multi-rows";
 wrap.append(header,hidden,list);
 let rows=[];
 function updateButtons(){
  rows.forEach(({input,remove},i)=>{input.setAttribute("aria-label",label+" "+(i+1));remove.hidden=rows.length===1;remove.setAttribute("aria-label","移除"+label+" "+(i+1));});
 }
 function sync(){
  hidden.value=serializeCharacterField(kind,rows.map(r=>r.input.value));
  hidden.dispatchEvent(new Event("input",{bubbles:true}));
 }
 function append(text="",focus=false){
  const row=doc.createElement("div"),input=doc.createElement("input"),remove=doc.createElement("button");
  row.className="character-multi-row";input.type="text";input.spellcheck=false;input.maxLength=160;input.value=text;
  remove.type="button";remove.className="subtle character-multi-remove";remove.textContent="×";
  const entry={row,input,remove};rows.push(entry);row.append(input,remove);list.append(row);
  input.addEventListener("input",sync);
  remove.onclick=()=>{if(rows.length<=1)return;const i=rows.indexOf(entry);rows.splice(i,1);row.remove();updateButtons();sync();rows[Math.max(0,i-1)].input.focus();};
  updateButtons();if(focus)input.focus();
 }
 const values=splitCharacterField(kind,value);for(const v of values.length?values:[""])append(v);
 add.onclick=()=>append("",true);
 return wrap;
}
