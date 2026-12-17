"use strict";
let touchMode=false,stick=null,stroke=null,trail=[],actionPointer=null;
const controls=$("touchControls"),pad=$("stick"),actionButton=$("action");
function inputMode(on){
  if(touchMode===on)return;
  touchMode=on;
  document.body.classList.toggle("touch",on);
  if(!on)resetTouch();
  if(menu==="puzzle"){
    document.querySelector("footer [data-act=rotate]").hidden=!on;
    document.querySelector("footer small").textContent=on?"Drag above your finger · Tap a piece, then Rotate":"Drag or use 1–6 + arrows · R to rotate · Enter to fit";
  }
}
function resetTouch(){
  stick=stroke=actionPointer=null;
  trail=[];
  pad.hidden=true;
  gathering=null;
}
function touchHUD(){
  if(!touchMode)return;
  const o=nearby();
  controls.classList.toggle("placing",!!ghost);
  const action=!o?"Use":o.type==="bench"?"Work":nextPiece(o)?"Gather":spec(o).bed?"Sleep":o.type==="crank"?"Turn":o.broken?"Fix":"Open";
  if(actionButton.textContent!==action)actionButton.textContent=action;
  $("moveBuild").hidden=!!ghost || !o || !movable(o);
}
function movable(o){
  return o && !o.upgrading && !o.left && !spec(o).fixed && o.type!=="rack";
}
function moveBuild(o){
  if(movable(o)){
    ghost={type:o.type,r:o.r,id:o.id};
    hover={x:o.x,y:o.y};
    trail=[];
  }
}
function touchHint(text){
  if(ghost)return O[ghost.type].name+" • Drag the preview, then tap Place";
  if(!s.gathered)return "Slide at lower left to walk • Hold Gather by a pile";
  return text.replaceAll("Hold E","Hold Gather").replaceAll("Tab","Build").replace(/\bE\b/g,"Use").replace("M to pack","Map to pack");
}
document.addEventListener("pointerdown",e=>{
  inputMode(e.pointerType==="touch");
  if(e.pointerType==="touch" && nightfall){
    e.preventDefault();e.stopPropagation();wakeAtDawn();
  }
},true);
document.addEventListener("keydown",()=>inputMode(false),true);
document.addEventListener("visibilitychange",()=>{
  resetTouch();pressed={};drag=null;
  last=performance.now();
  if(document.hidden)audio?.suspend();
  else if(audio?.state==="suspended")audio.resume().catch(()=>{});
});
document.addEventListener("contextmenu",e=>{
  if(!e.target.matches("input,textarea"))e.preventDefault();
});
actionButton.onpointerdown=e=>{
  if(menu||nightfall||s.danger.battle||ghost)return;
  e.preventDefault();
  actionPointer=e.pointerId;
  actionButton.setPointerCapture(e.pointerId);
  use();
};
function paintStroke(e){
  const tile={x:Math.floor((e.clientX/zoom-cam.x)/16),y:Math.floor(((e.clientY-(e.pointerType==="touch"?T.touch.lift:0))/zoom-cam.y)/16)};
  hover=tile;
  if(!ghost || ghost.id || !drawable(ghost.type))return;
  if(!trail.length)trail.push(tile);
  let prev=trail.at(-1);
  while(prev.x!==tile.x || prev.y!==tile.y){
    const dx=tile.x-prev.x,dy=tile.y-prev.y;
    const point=Math.abs(dx)>=Math.abs(dy)?{x:prev.x+Math.sign(dx),y:prev.y}:{x:prev.x,y:prev.y+Math.sign(dy)};
    const seen=trail.findIndex(t=>t.x===point.x && t.y===point.y);
    if(seen<0)trail.push(point);else trail.length=seen+1;
    prev=point;
  }
}
function drawable(id){
  return O[id].line || ["wall","floor","belt"].includes(id);
}
function confirmPlacement(){
  if(!ghost)return;
  const path=trail.length?trail:[hover];
  for(const [index,tile] of path.entries()){
    let rotation=ghost.r;
    if(ghost.type==="belt" && path.length>1){
      const from=path[index+1]?tile:path[index-1],to=path[index+1]||tile;
      rotation=directions.findIndex(([dx,dy])=>to.x-from.x===dx && to.y-from.y===dy);
    }
    if(!place(ghost.type,tile.x,tile.y,rotation,ghost.id)){
      toast("Blocked or short of parts • Check the remaining tiles");
      trail=path.slice(index);
      return;
    }
  }
  ghost=null;trail=[];
}
function startTouch(e){
  if(ghost){
    stroke=e.pointerId;trail=[];
    paintStroke(e);
  } else if(e.clientX<innerWidth*.45 && e.clientY>innerHeight*.55 && !stick){
    stick={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};
    pad.hidden=false;
    pad.style.left=stick.x+"px";pad.style.top=stick.y+"px";
    pad.firstElementChild.style.transform="";
  } else return false;
  world.setPointerCapture(e.pointerId);
  return true;
}
function moveTouch(e){
  if(e.pointerId===stroke && ghost)return paintStroke(e);
  if(stick?.id!==e.pointerId)return;
  const x=e.clientX-stick.x,y=e.clientY-stick.y,n=Math.hypot(x,y);
  const scale=n>T.touch.dead?1/n:0;
  stick.dx=x*scale;stick.dy=y*scale;
  const radius=Math.min(T.touch.radius,n);
  pad.firstElementChild.style.transform="translate("+stick.dx*radius+"px,"+stick.dy*radius+"px)";
}
for(const event of ["pointerup","pointercancel"]) window.addEventListener(event,e=>{
  if(stick?.id===e.pointerId){stick=null;pad.hidden=true}
  if(actionPointer===e.pointerId){actionPointer=null;gathering=null}
  if(stroke===e.pointerId)stroke=null;
});
window.addEventListener("blur",resetTouch);
// Activate edge shortcuts on contact. A synthetic mouse click after a
// puzzle drag can be delayed or suppressed by mobile gesture handling.
for(const group of [$("dock"),$("placement")]) group.addEventListener("pointerdown",e=>{
  const b=e.target.closest("button");
  if(e.pointerType==="touch" && b && !menu && !nightfall){
    e.preventDefault();
    act(b.dataset.act);
  }
});
