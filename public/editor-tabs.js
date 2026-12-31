// Keep the reading tabs in the same order as the editor, even for a partial record.
export function mountReadingSections(container,entries,label){
 if(!entries.length)return null;
 const {section}=mountEditorTextTabs(container,entries,label);
 section.classList.add("detail-tabs");
 return section;
}

// Keep all panels mounted so switching tabs preserves form values and text content.
let sequence=0;
export function mountEditorTextTabs(container,entries,label="文字內容分頁"){
 if(!entries.length)return null;
 const doc=container.ownerDocument,section=doc.createElement("section"),list=doc.createElement("div"),id="editor-text-"+(++sequence);
 section.className="editor-text-tabs";list.className="editor-text-tablist";
 list.setAttribute("role","tablist");list.setAttribute("aria-label",label);
 section.append(list);container.append(section);
 const buttons=[],panels=[],enabled=[];let selected=-1;
 const activate=(index,focus=false)=>{
  if(!enabled.includes(index))return;
  selected=index;
  buttons.forEach((button,i)=>{const active=i===selected;button.setAttribute("aria-selected",String(active));button.tabIndex=active?0:-1;panels[i].hidden=!active;});
  if(focus)buttons[selected].focus({preventScroll:true});
  const b=buttons[selected];if(b&&list.clientWidth){const a=b.getBoundingClientRect(),r=list.getBoundingClientRect();if(a.right>r.right)list.scrollLeft+=a.right-r.right;else if(a.left<r.left)list.scrollLeft+=a.left-r.left;}
 };
 entries.forEach(({name,label,wrapper,focusable},i)=>{
  const button=doc.createElement("button"),panel=doc.createElement("div");
  button.type="button";button.id=id+"-tab-"+name;button.textContent=label;button.setAttribute("role","tab");button.setAttribute("aria-controls",id+"-panel-"+name);
  panel.className="editor-text-panel";panel.id=id+"-panel-"+name;panel.setAttribute("role","tabpanel");panel.setAttribute("aria-labelledby",button.id);
  if(wrapper){
   enabled.push(i);panel.append(wrapper);
   if(focusable)panel.tabIndex=0;
  }else{
   button.disabled=true;button.setAttribute("aria-disabled","true");button.setAttribute("aria-selected","false");button.tabIndex=-1;
   panel.hidden=true;
  }
  list.append(button);section.append(panel);buttons.push(button);panels.push(panel);
  button.addEventListener("click",()=>activate(i));
  button.addEventListener("keydown",e=>{
   if(e.isComposing||button.disabled)return;
   const current=enabled.indexOf(selected),count=enabled.length;
   const next=e.key==="ArrowRight"?enabled[(current+1)%count]:e.key==="ArrowLeft"?enabled[(current+count-1)%count]:e.key==="Home"?enabled[0]:e.key==="End"?enabled[count-1]:null;
   if(next===null)return;e.preventDefault();e.stopPropagation();activate(next,true);
  });
 });
 const reset=()=>activate(enabled[0]);reset();return {section,reset};
}
