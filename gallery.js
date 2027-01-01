// The same stills are used for the grid, enlarged image and thumbnail strip.
const stills=[...document.querySelectorAll("#cover-photo, .still")];
const viewer=document.querySelector("#viewer");
const display=document.querySelector("#large-photo");
const thumbs=document.querySelector("#thumbs");
const count=stills.length;
let selected=0, closing, built=false, swipe;

function show(i){
  selected=(i+count)%count;
  Array.from(display.children).forEach((photo,index)=>{
    const current=index===selected;
    photo.classList.toggle("current",current);
    photo.setAttribute("aria-hidden",!current);
    thumbs.children[index].setAttribute("aria-pressed",current);
  });
  document.querySelector("#photo-status").textContent=
    (selected+1)+" из "+count+". "+display.children[selected].alt;
}
function build(){
  for(const [index,still] of stills.entries()){
    const source=still.querySelector("img");
    const large=source.cloneNode();
    large.loading="eager";
    large.draggable=false;
    display.append(large);
    const button=document.createElement("button");
    button.type="button";
    button.append(large.cloneNode());
    button.onclick=()=>show(index);
    thumbs.append(button);
  }
  built=true;
}
function openStill(index){
  if(!built)build();
  clearTimeout(closing);
  if(!viewer.open)viewer.showModal();
  show(index);
  requestAnimationFrame(()=>viewer.classList.add("active"));
}
function closeStill(){
  viewer.classList.remove("active");
  clearTimeout(closing);
  closing=setTimeout(()=>viewer.close(),matchMedia("(prefers-reduced-motion: reduce)").matches?0:280);
}
stills.forEach((element,i)=>element.onclick=()=>openStill(i));
viewer.addEventListener("cancel",ev=>{ev.preventDefault();closeStill()});
document.querySelector("#dismiss").onclick=closeStill;
viewer.addEventListener("click",ev=>{if(ev.target===viewer)closeStill()});
viewer.addEventListener("keydown",ev=>{
  if(ev.key==="ArrowLeft"||ev.key==="ArrowRight"){
    ev.preventDefault();
    show(selected+(ev.key==="ArrowLeft"?-1:1));
    if(thumbs.contains(document.activeElement))thumbs.children[selected].focus();
  }
});
display.addEventListener("pointerdown",ev=>{
  if(!ev.isPrimary||ev.button!==0)return;
  display.setPointerCapture(ev.pointerId);
  swipe={x:ev.clientX,y:ev.clientY};
});
display.addEventListener("pointerup",ev=>{
  if(!swipe||!ev.isPrimary)return;
  const dx=ev.clientX-swipe.x,dy=ev.clientY-swipe.y;
  if(Math.abs(dx)>34&&Math.abs(dx)>Math.abs(dy))show(selected+(dx<0?1:-1));
  else if(Math.hypot(dx,dy)<8)closeStill();
  swipe=null;
});
display.addEventListener("pointercancel",()=>swipe=null);
