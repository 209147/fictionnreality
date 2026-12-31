// A single populated reading section needs a heading, not a tab switcher.
export function mountReadingSections(container,entries,label){
 if(!entries.length)return null;
 if(entries.length===1){
  const doc=container.ownerDocument,section=doc.createElement("section"),heading=doc.createElement("h2");
  section.className="detail-single";heading.textContent=entries[0].label;
  section.append(heading,entries[0].wrapper);container.append(section);
  return section;
 }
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
 const buttons=[],panels=[];let selected=0;
 const activate=(index,focus=false)=>{
  selected=(index+entries.length)%entries.length;
  buttons.forEach((button,i)=>{const active=i===selected;button.setAttribute("aria-selected",String(active));button.tabIndex=active?0:-1;panels[i].hidden=!active;});
  if(focus)buttons[selected].focus({preventScroll:true});
  const b=buttons[selected];if(b&&list.clientWidth){const a=b.getBoundingClientRect(),r=list.getBoundingClientRect();if(a.right>r.right)list.scrollLeft+=a.right-r.right;else if(a.left<r.left)list.scrollLeft+=a.left-r.left;}
 };
 entries.forEach(({name,label,wrapper,focusable},i)=>{
  const button=doc.createElement("button"),panel=doc.createElement("div");
  button.type="button";button.id=id+"-tab-"+name;button.textContent=label;button.setAttribute("role","tab");button.setAttribute("aria-controls",id+"-panel-"+name);
  panel.className="editor-text-panel";panel.id=id+"-panel-"+name;panel.setAttribute("role","tabpanel");panel.setAttribute("aria-labelledby",button.id);
  if(focusable)panel.tabIndex=0;
  panel.append(wrapper);list.append(button);section.append(panel);buttons.push(button);panels.push(panel);
  button.addEventListener("click",()=>activate(i));
  button.addEventListener("keydown",e=>{
   if(e.isComposing)return;
   const next=e.key==="ArrowRight"?selected+1:e.key==="ArrowLeft"?selected-1:e.key==="Home"?0:e.key==="End"?entries.length-1:null;
   if(next===null)return;e.preventDefault();e.stopPropagation();activate(next,true);
  });
 });
 activate(0);return {section,reset:()=>activate(0)};
}
