import {cgTextParts,cgSymbolClass,cgSymbolInsertion} from "./cg-symbols.js?v=face-31";
// Preserve the original Markdown in the form textarea while displaying block styles inline.
export function markdownBlock(line){
  const match=String(line).match(/^(#{1,3}|-#|>|-) +/);
  return {prefix:match?.[0]||"",kind:({"#":"h1","##":"h2","###":"h3",">":"quote","-#":"subtext","-":"list"})[match?.[1]]||"plain",text:String(line).slice(match?.[0].length||0)};
}
// Inline styles retain their original delimiters in the editable source. The
// rendered delimiters stay invisible even while editing, preserving raw offsets.
const MARKERS=[["***","strong-em"],["**","strong"],["__","u"],["~~","s"],["*","em"],["_","em"],["`","code"]];
export function markdownInlineParts(text,depth=0,highlight=false){
 const ranges=new Map();if(highlight){let offset=0;for(const part of cgTextParts(text)){if(part.symbol)ranges.set(offset,part);offset+=part.text.length;}}
 const out=[];let pos=0,plain="";
 const flush=()=>{if(plain){out.push({type:"text",text:plain});plain="";}};
 while(pos<text.length){
  if(ranges.has(pos)){flush();const part=ranges.get(pos);out.push({type:"symbol",text:part.text,face:part.face});pos+=part.text.length;continue;}
  if(text[pos]==="\\"&&/[\\*_~`]/.test(text[pos+1]||"")){plain+=text.slice(pos,pos+2);pos+=2;continue;}
  let matched=false;
  if(depth<12)for(const [mark,type] of MARKERS){
   if(!text.startsWith(mark,pos)||!text[pos+mark.length]||/\s/.test(text[pos+mark.length]))continue;
   if(mark==="_"&&/[A-Za-z0-9]/.test(text[pos-1]||""))continue;
   let end=text.indexOf(mark,pos+mark.length);
   while(end!==-1&&(end===pos+mark.length||/\s/.test(text[end-1])||text[end-1]==="\\"||[...ranges].some(([a,part])=>a<=end&&end<a+part.text.length)))end=text.indexOf(mark,end+mark.length);
   if(end<0)continue;
   flush();const value=text.slice(pos+mark.length,end);
   out.push({type,mark,children:type==="code"?[{type:"text",text:value}]:markdownInlineParts(value,depth+1,highlight)});
   pos=end+mark.length;matched=true;break;
  }
  if(!matched){plain+=text[pos];pos++;}
 }
 flush();return out;
}
export function markdownInlineRaw(parts){return parts.map(part=>part.type==="text"||part.type==="symbol"?part.text:part.mark+markdownInlineRaw(part.children)+part.mark).join("");}
function paintInline(doc,target,parts){
 for(const part of parts){
  if(part.type==="text"){target.append(doc.createTextNode(part.text));continue;}
  if(part.type==="symbol"){const span=doc.createElement("span");span.className=cgSymbolClass(part);span.textContent=part.text;target.append(span);continue;}
  const start=doc.createElement("span"),end=doc.createElement("span"),formatted=doc.createElement("span");
  start.className=end.className="markdown-editor-marker";start.textContent=end.textContent=part.mark;
  start.setAttribute("aria-hidden","true");end.setAttribute("aria-hidden","true");
  formatted.className="markdown-editor-inline-"+part.type;
  paintInline(doc,formatted,part.children);target.append(start,formatted,end);
 }
}
export function createMarkdownEditor(field,{symbols=false,singleLine=false,signal}={}){
  const doc=field.ownerDocument,view=doc.createElement("div");
  view.className="markdown-editor"+(symbols?" cg-symbol-editor":"")+(singleLine?" cg-symbol-single":"");view.dataset.field=field.name;
  view.contentEditable="plaintext-only";view.setAttribute("role","textbox");view.setAttribute("aria-multiline",String(!singleLine));view.setAttribute("aria-label",field.getAttribute("aria-label")||field.name);
  view.setAttribute("aria-placeholder",field.placeholder||"");view.dataset.placeholder=field.placeholder||"";
  view.spellcheck=false;field.spellcheck=false;view.style.setProperty("--editor-rows",String(Math.max(1,field.rows||1)));
  field.hidden=true;field.after(view);
  let composing=false,last=field.value,history=[],future=[],restoring=false;
  const normalized=s=>{const value=s.replace(/\r\n?/g,"\n").replace(/\u00a0/g,symbols?"\u00a0":" ");return singleLine?value.replace(/\n/g," "):value;};
  const rows=()=>Array.from(view.children);
  function makeRow(line){
    const block=singleLine?{prefix:"",kind:"plain",text:line}:markdownBlock(line),row=doc.createElement("div");
    row.className="markdown-editor-line markdown-editor-"+block.kind;row.dataset.prefix=block.prefix;
    paintInline(doc,row,singleLine?cgTextParts(block.text).map(p=>({text:p.text,face:p.face,type:p.symbol?"symbol":"text"})):markdownInlineParts(block.text,0,symbols));
    if(!block.text)row.append(doc.createElement("br"));
    return row;
  }
  function render(raw){
    const top=view.scrollTop,fragment=doc.createDocumentFragment();
    for(const line of raw.split("\n"))fragment.append(makeRow(line));
    view.replaceChildren(fragment);view.scrollTop=top;view.dataset.empty=String(raw==="");
  }
  function rowText(row){return normalized(row.textContent||"");}
  function read(){
    // Native typing keeps each block as a direct child; Enter and paste are handled below.
    return Array.from(view.childNodes,n=>n.nodeType===1?(n.dataset.prefix||"")+rowText(n):normalized(n.textContent||"")).join("\n");
  }
  function rawOffset(node,offset){
    const all=Array.from(view.childNodes);
    if(node===view){let n=0;for(let i=0;i<Math.min(offset,all.length);i++)n+=(all[i].dataset?.prefix||"").length+rowText(all[i]).length+1;return Math.min(read().length,n);}
    let row=node;while(row&&row.parentNode!==view)row=row.parentNode;
    if(!row)return 0;
    let start=0;for(const r of all){if(r===row)break;start+=(r.dataset?.prefix||"").length+rowText(r).length+1;}
    if(row.nodeType!==1)return start+offset;
    const range=doc.createRange();range.selectNodeContents(row);range.setEnd(node,offset);
    return start+(row.dataset.prefix||"").length+normalized(range.toString()).length;
  }
  function selection(){
    const sel=doc.getSelection();if(!sel?.rangeCount||!view.contains(sel.anchorNode)||!view.contains(sel.focusNode))return {start:field.value.length,end:field.value.length};
    const a=rawOffset(sel.anchorNode,sel.anchorOffset),b=rawOffset(sel.focusNode,sel.focusOffset);let start=Math.min(a,b),end=Math.max(a,b);
    if(start!==end&&read().slice(start,end).includes("\n")){const lineStart=start===0?0:read().lastIndexOf("\n",start-1)+1;const block=markdownBlock(read().slice(lineStart).split("\n")[0]);if(start===lineStart+block.prefix.length)start=lineStart;}
    return {start,end};
  }
  function point(index){
    let start=0;const all=rows();
    for(let i=0;i<all.length;i++){
      const row=all[i],prefix=row.dataset.prefix||"",text=rowText(row),end=start+prefix.length+text.length;
      if(index<=end||i===all.length-1){
        const offset=Math.max(0,Math.min(text.length,index-start-prefix.length));
        const walker=doc.createTreeWalker(row,4);let remain=offset,node;
        while(node=walker.nextNode()){if(remain<=node.length)return [node,remain];remain-=node.length;}
        return [row,0];
      }start=end+1;
    }return [view,0];
  }
  function setSelection(start,end=start){
    const range=doc.createRange(),a=point(start),b=point(end),sel=doc.getSelection();range.setStart(...a);range.setEnd(...b);sel.removeAllRanges();sel.addRange(range);
  }
  function dispatch(){field.dispatchEvent(new Event("input",{bubbles:true}));}
  function compatible(raw){
    const lines=raw.split("\n");
    return view.childNodes.length===lines.length&&rows().length===lines.length&&rows().every((row,i)=>{
      const expected=makeRow(lines[i]);
      return row.dataset.prefix===expected.dataset.prefix&&row.className===expected.className&&row.innerHTML===expected.innerHTML;
    });
  }
  function update(raw,start,end=start,{record=true,emit=true,force=false}={}){
    raw=normalized(raw);
    if(field.maxLength>=0&&raw.length>field.maxLength){raw=raw.slice(0,field.maxLength);start=Math.min(start,raw.length);end=Math.min(end,raw.length);}
    const old=last;
    if(record&&!restoring&&old!==raw){history.push({raw:old,caret:Math.min(start,old.length)});if(history.length>100)history.shift();future=[];}
    last=raw;field.value=raw;
    if(force||!compatible(raw)){render(raw);if(doc.activeElement===view)setSelection(start,end);}
    view.dataset.empty=String(raw==="");
    if(emit&&old!==raw)dispatch();
  }
  function replace(start,end,text){const raw=field.value;const value=raw.slice(0,start)+text+raw.slice(end),caret=start+text.length;update(value,caret,caret,{force:true});}
  function input(){if(composing)return;const pos=selection();update(read(),pos.start,pos.end);}
  view.addEventListener("input",input);
  view.addEventListener("compositionstart",()=>{composing=true;});
  view.addEventListener("compositionend",()=>{composing=false;input();});
  view.addEventListener("paste",e=>{if(field.disabled||field.readOnly)return;e.preventDefault();const pos=selection();replace(pos.start,pos.end,normalized(e.clipboardData?.getData("text/plain")||""));});
  view.addEventListener("drop",e=>e.preventDefault());
  view.addEventListener("beforeinput",e=>{
    if(composing||e.isComposing||field.disabled||field.readOnly)return;
    const type=e.inputType,pos=selection(),raw=field.value;
    if(type==="insertParagraph"||type==="insertLineBreak"){e.preventDefault();if(!singleLine)replace(pos.start,pos.end,"\n");return;}
    if(type==="deleteContentBackward"||type==="deleteContentForward"){
      if(pos.start!==pos.end&&raw.slice(pos.start,pos.end).includes("\n")){e.preventDefault();replace(pos.start,pos.end,"");return;}
      if(pos.start!==pos.end)return;
      const lineStart=raw.lastIndexOf("\n",pos.start-1)+1,block=singleLine?{prefix:""}:markdownBlock(raw.slice(lineStart).split("\n")[0]);
      if(type==="deleteContentBackward"&&block.prefix&&pos.start===lineStart+block.prefix.length){e.preventDefault();replace(lineStart,pos.start,"");return;}
      if(type==="deleteContentBackward"&&pos.start===lineStart&&lineStart>0){e.preventDefault();replace(lineStart-1,lineStart,"");return;}
      if(type==="deleteContentForward"&&raw[pos.start]==="\n"){const next=markdownBlock(raw.slice(pos.start+1).split("\n")[0]);e.preventDefault();replace(pos.start,pos.start+1+next.prefix.length,"");return;}
    }
  });
  view.addEventListener("keydown",e=>{
    if(composing||e.isComposing||!(e.ctrlKey||e.metaKey))return;
    const undo=e.key.toLowerCase()==="z"&&!e.shiftKey,redo=e.key.toLowerCase()==="y"||e.key.toLowerCase()==="z"&&e.shiftKey;
    if(!undo&&!redo)return;e.preventDefault();
    const from=undo?history:future,to=undo?future:history,step=from.pop();if(!step)return;
    to.push({raw:field.value,caret:selection().start});restoring=true;update(step.raw,step.caret,step.caret,{record:false,force:true});restoring=false;
  });
  function sync(){last=field.value;history=[];future=[];render(last);}
  field.addEventListener("archive-value-change",sync);
  field.addEventListener("invalid",e=>{e.preventDefault();view.focus();view.setAttribute("aria-invalid","true");});
  view.addEventListener("input",()=>view.removeAttribute("aria-invalid"));
  const updateDisabled=()=>{view.contentEditable=field.disabled||field.readOnly?"false":"plaintext-only";view.setAttribute("aria-disabled",String(field.disabled));};
  new MutationObserver(updateDisabled).observe(field,{attributes:true,attributeFilter:["disabled","readonly"]});updateDisabled();
  let saved={start:last.length,end:last.length};
  if(symbols)doc.addEventListener("selectionchange",()=>{const sel=doc.getSelection();if(sel?.rangeCount&&view.contains(sel.anchorNode)&&view.contains(sel.focusNode))saved=selection();},{signal});
  function insertText(text){
    const sel=doc.getSelection(),pos=sel?.rangeCount&&view.contains(sel.anchorNode)&&view.contains(sel.focusNode)?selection():saved;
    const result=cgSymbolInsertion(field.value,pos.start,pos.end,text,field.maxLength);if(!result)return false;
    const left=view.scrollLeft,top=view.scrollTop;view.focus({preventScroll:true});update(result.value,result.caret,result.caret,{force:true});saved={start:result.caret,end:result.caret};view.scrollLeft=left;view.scrollTop=top;return true;
  }
  render(last);
  return {view,selection,insertText,select(start,end=start){view.focus();setSelection(start,end);},setRaw(raw,caret){view.focus();update(raw,caret,caret,{force:true,emit:false});}};
}
