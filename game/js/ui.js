"use strict";
function sound(kind) {
  if (muted || !audio) return;
  (D.sounds[kind] || D.sounds.tick).forEach((hz, i) => {
    let osc = audio.createOscillator(),
      v = audio.createGain(),
      t = audio.currentTime + i * (kind === "finale" ? T.beat : T.note),
      d = kind === "finale" ? T.beat * 1.75 : kind === "print" || kind === "horn" ? T.hum : T.note * T.release;
    osc.type = kind === "finale" ? "triangle" : kind === "horn" ? "sawtooth" : kind === "place" ? "triangle" : "sine";
    osc.frequency.setValueAtTime(hz,t);
    if(kind==="place"&&i===0)osc.frequency.exponentialRampToValueAtTime(60,t+d);
    v.gain.setValueAtTime(.0001, t);
    v.gain.exponentialRampToValueAtTime(T.volume * (kind==="tap"?T.nails.volume:1) * (kind==="place"&&i===2 ? .32 : 1), t + T.fade);
    v.gain.exponentialRampToValueAtTime(.0001, t + d);
    osc.connect(v);
    v.connect(audio.destination);
    osc.start(t);
    osc.stop(t + d + .01);
  });
}

function wake() {
  try {
    if (!audio) audio = new AudioContext();
    if (audio.state === "suspended") audio.resume();
  } catch {
    muted = true;
  }
}

function toast(text) {
  $("notice").classList.toggle("refund",s?.run>1&&text.startsWith("Run "));
  $("notice").textContent = text;
  toastTime = clock + T.notice;
}

function drain() {
  for (let e of events) {
    let {
      type,
      text,
      at
    } = e;
    if (type === "peace") terrain = null;
    if (nightfall && type !== "dawn") {
      nightfall.news.push(e);
      continue;
    }
    if (type === "dawn") {
      effects=[];
      ghost = null;
      if (s.day === 1) terrain = null;
      save();
      if (nightfall) {
        nightfall.news.push({...e,type:"unlock"});
        continue;
      }
    }
    if(at&&["lucky","clank","place","unlock","ready","output"].includes(type)){
      let [x,y]=px(at),obj=find(at.id),[w,h]=obj?size(obj):[1,1];
      const big=type==="place"&&obj&&!spec(obj).line&&!spec(obj).bundle&&!spec(obj).floor;
      let label=big?(text||spec(obj).name+(e.moved?" moved":" placed")):type==="clank"||type==="lucky"?text:"";
      let prior=effects.find(f=>f.id===at.id);
      if(prior){
        if(obj?.type!=="pile" && !gathering && type==="clank"&&/^\+\d+ /.test(label)&&prior.text.replace(/^\+\d+/,"")===label.replace(/^\+\d+/,"")){
          label=label.replace(/^\+\d+/,n=>"+"+(Number(n)+parseInt(prior.text,10)));
        }
        effects.splice(effects.indexOf(prior),1);
      }
      effects.push({x:x+8*(w-1),y:y+8*(h-1),w,h,id:at.id,age:0,type,big,text:label});
      if(type==="place"&&!reduced.matches)shake=big?T.nudge:T.nudge*.34;
    }
    if (text && type!=="lucky" && type !== "clank" && !(type==="tick"&&at) && !(type==="unlock"&&menu==="research")) toast(text);
    if (type !== "output" && type !== "toast" && !(finishUntil && type==="unlock")) sound(type === "ready" || type === "dawn" ? "unlock" : type);
  }
  events = [];
}
const slot = debug ? "junkyard_tycoon_debug_v1" : "junkyard_tycoon_v1";

function load() {
  try {
    return localStorage.getItem(slot);
  } catch {
    return null;
  }
}

function save() {
  try {
    localStorage.setItem(slot, encode());
    return true;
  } catch {
    toast("Storage unavailable • Esc to export a backup");
  }
}

function btn(label, action, cls = "", disabled = false) {
  return '<button data-act="' + action + '" class="' + cls + '" ' + (disabled ? "disabled" : "") + '>' + label + '</button>';
}

function icon(id) {
  return '<canvas width="20" height="18" data-sprite="' + id + '" style="width:40px;height:36px"></canvas>';
}

function icons(root) {
  for (let el of root.querySelectorAll("[data-sprite]")) {
    c = el.getContext("2d");
    c.imageSmoothingEnabled = false;
    let id = el.dataset.sprite;
    const k = root === $("stats") ? (["sun","moon"].includes(id) ? 1.5 : 2) : (id==="wagon"||id==="eagle" ? .7 : 1);
    sprite(id === "fast" ? "sorter" : id, 10, 16, k, id === "fast" ? teal : null);
  }
  c = ctx;
}

function title() {
  scene = "title";
  closeMenu();
  $("hud").hidden = true;
  $("front").hidden = false;
  $("front").innerHTML = '<div id="start">' + (load() ? btn("▶  Continue", "continue", "primary") + btn("New run", "new", "dark") : btn("▶  Start game", "new", "primary")) + '</div><small>DAY ZERO  /  THE OLD YARD</small>' + btn(muted ? "Sound off" : "♫  Sound on", "mute", "dark");
  $("front").lastElementChild.id = "volume";
}

function start(resume = false) {
  fresh();
  if (resume) {
    try {
      restore(load());
    } catch {
      toast("Save unreadable. Check your exported backup.");
      return;
    }
  }
  scene = "play";
  $("front").hidden = true;
  $("hud").hidden = false;
  terrain = null;
  effects = [];
  ghost = null;
  closeMenu();
  $("dock").innerHTML = [["Tab", "Build", "build"], ["M", "Map", "map"], ["J", "Journal", "journal"], ["Esc", "Pause", "pause"]].map(([k, n, a]) => btn("<kbd>" + k + "</kbd> " + n, a)).join("");
  if (!resume) save();
}

// Every screen shares one header, content viewport and action rail.
const positions=new Map();
function mainButton(button,reason="") {
  const rail=document.querySelector("footer");
  rail.querySelector("button.main")?.remove();
  if (!button) return;
  button.classList.add("main","primary");
  if(button.disabled && reason) button.textContent=reason;
  rail.append(button);
}

function missing(cost) {
  const shortage=entries(cost).find(([k,n])=>count(k)<n);
  return shortage ? "Need "+(shortage[1]-count(shortage[0]))+" "+(shortage[0]==="thought" && shortage[1]-count(shortage[0])===1?"Thought":itemName(shortage[0])) : "";
}

function frameList(rows,nav="",memory=menu) {
  const body=$("body"),saved=positions.get(memory)||{};
  const current=rows.find(r=>r.id===saved.id)||rows[0];
  body.innerHTML='<div class="catalog"><div class="catalogTop">'+nav+'</div><div class="split"><div class="choices"></div><article class="detail"></article></div></div>';
  const list=body.querySelector(".choices"),detail=body.querySelector(".detail");
  list.innerHTML=rows.map(r=>`<button data-item="${r.id}" data-act="select/${r.id}" data-group="${r.group??""}" class="pick ${r.cls||""}">
    ${icon(r.sprite||r.id)}<span>${r.name}</span><small>${r.price||""}</small></button>`).join("");
  icons(list);
  function select(row) {
    for (const b of list.querySelectorAll("[data-item]")) {
      b.classList.toggle("sel",b.dataset.item===row?.id);
      b.setAttribute("aria-pressed",b.classList.contains("sel"));
    }
    if (!row) {
      detail.textContent="No matching items.";
      mainButton(null);
      return;
    }
    saved.id=row.id;
    detail.innerHTML=`<div class="heroIcon">${icon(row.sprite||row.id)}</div><div class="tag">${row.tag||""}</div>
      <h2>${row.name}</h2><p>${row.desc||""}</p>${row.info||""}<div class="options">${row.action||""}</div>`;
    icons(detail);
    const primary=detail.querySelector(".options button");
    mainButton(primary,row.reason);
    row.setup?.(detail);
  }
  list.onclick=e=>{
    const button=e.target.closest("[data-item]");
    if(button && !button.classList.contains("sel")) select(rows.find(r=>r.id===button.dataset.item));
  };
  select(current);
  positions.set(memory,saved);
  list.scrollTop=saved.scroll||0;
  list.onscroll=()=>saved.scroll=list.scrollTop;
  return list;
}

function frameContents(id) {
  const body=$("body");
  const primary=body.querySelector("button.primary");
  if(id==="load" || id==="inspect") {
    const card=body.querySelector("[data-item]");
    const o=choice,d=spec(o);
    const action=id==="load"?body.querySelector(".hopper .primary"):primary;
    const cost=o.type==="wagon"?recipe("wagon"):o.wreck?{junk:T.rebuild}:d.repair||{};
    let reason=missing(cost);
    if(id==="load") {
      const k=keys(d.input)[0];
      reason=hopper(o,k).stored>=hopper(o,k).capacity?"Hopper full":"Need 1 "+itemName(k);
    }
    if(!action) {
      const disabled=document.createElement("button");
      disabled.disabled=true;
      disabled.textContent=o.type==="wagon"?"Research wagon":d.power&&!o.on?"Needs power":"No output yet";
      mainButton(disabled);
    } else mainButton(action,reason);
    const left=document.createElement("div");
    left.className="choices";
    left.append(...body.querySelectorAll(".hopper"));
    if(!left.children.length) left.innerHTML='<div class="card">'+icon(o.type)+' '+d.name+'</div>';
    const right=document.createElement("article");
    right.className="detail";
    right.append(card);
    body.replaceChildren(left,right);
    if(!o.broken && mods(o).length)body.insertAdjacentHTML("afterbegin",deviceTabs(false));
    icons(left);
    return;
  }
  if(id==="pack"){
    const cargo=body.querySelector(".cargo");
    mainButton(primary,"Select a printer");
    const info=body.firstElementChild;
    info.classList.add("detail");
    cargo.classList.add("choices");
    body.prepend(cargo);
    return;
  }
  if(["style","library"].includes(id)){
    const data=id==="style"?D.keepsakes:D.books;
    const rows=Array.from(body.querySelectorAll(".card")).map((card,i)=>{
      const key=keys(data)[i],d=data[key],b=card.querySelector("button");
      return {id:key,name:d.name,desc:card.querySelector("p")?.textContent,sprite:card.querySelector("canvas")?.dataset.sprite||"library",
        price:d.cost?d.cost+" Thoughts":d.nights+" nights",info:(card.querySelector(".cost")?.outerHTML||"")+(card.querySelector("input")?.outerHTML||""),
        action:b?.outerHTML||btn(card.lastElementChild.textContent,"none","",true),
        reason:b?.disabled?(d.cost?missing({thought:d.cost}):"Already reading"):""};
    });
    frameList(rows,id==="style"?body.querySelector('[data-act=blueprints]').outerHTML:"");
  } else if(id!=="map" && primary) mainButton(primary);
}

function panel(id, label, html, foot = "Time paused", back = "close") {
  effects=[];
  $("notice").textContent = "";
  resetTouch();
  menu = id;
  $("panel").dataset.menu = id;
  pressed = {};
  $("shade").hidden = false;
  let emblem = {research:"computer",pack:"wagon",map:"wagon",build:"sorter",print:"printer",puzzle:"chip",journal:"library",style:"flag"}[id];
  const head = document.querySelector("header");
  head.innerHTML = "<h1>" + (emblem ? icon(emblem) : "") + label + "</h1>" + btn("×", back, "dark");
  icons(head);
  $("body").innerHTML = html;
  document.querySelector("footer").innerHTML = '<small>' + foot + '</small><small>Esc &nbsp; Close</small>';
  icons($("body"));
  frameContents(id);
}

function closeMenu() {
  pressed = {};
  $("shade").hidden = true;
  menu = "";
  puzzle = null;
  choice = null;
  drag = null;
}

function stock() {
  return '<div class="stock">' + entries(D.items).filter(([k]) => k !== "pudding" || count(k) || s.site === "campus").map(([k, n]) => '<span>' + n + ' <b class="gold">' + count(k) + '</b></span>').join("") + '</div>';
}

function itemName(k) {
  return D.items[k] || (O[k.slice(4)]?.name || k) + (O[k.slice(4)]?.parts ? " kit" : "");
}

function costs(cost) {
  return '<div class="cost">' + entries(cost).map(([k, n]) => '<span class="' + (count(k) < n ? 'bad' : 'good') + '">' + itemName(k) + ' ' + count(k) + '/' + n + (count(k) < n ? ' (−' + (n - count(k)) + ')' : '') + '</span>').join("") + '</div>';
}

function amounts(a) {
  return entries(a).map(([k, n]) => n + " " + D.items[k]).join(" + ");
}

function card(type, info, actions, extra = "", cls = "") {
  let d = O[type];
  return '<div data-item="'+type+'" class="row card '+cls+'">' + icon(type) + '<div class="grow"><h3>' + d.name + ' <small>' + extra + '</small></h3><p>' + d.desc + '</p>' + info + '</div><div class="list">' + actions + '</div></div>';
}

function category(t) {
  let d = O[t];
  return d.module ? "tech" : d.line || d.supply ? "lines" : d.waterSource || d.outdoor ? "supply" : d.category;
}

function available(t) {
  return !O[t].fixed && (O[t].parts || O[t].category === "guard" || O[t].category === "room" || O[t].unlock || O[t].line || O[t].output || keys(O[t].recipe).length);
}

// Group the already sorted rows. Preferences belong to this browser and
// slot, so changing a disclosure never overwrites a gameplay checkpoint.
const openSections={};
function groupChoices(list,rows,mode){
  const pref=slot+"_sections_"+mode;
  if(!openSections[pref]){
    try{openSections[pref]=JSON.parse(localStorage.getItem(pref))||{}}catch{openSections[pref]={}}
  }
  const prefs=openSections[pref];
  const buttons=new Map([...list.children].map(b=>[b.dataset.item,b]));
  list.replaceChildren();
  for(const [id,name] of entries(D.categories)){
    const members=rows.filter(r=>category(r.id)===id);
    if(!members.length)continue;
    const ready=members.filter(r=>!r.reason).length;
    if(typeof prefs[id]!=="boolean")prefs[id]=ready>0;
    const section=document.createElement("section");
    const heading=document.createElement("button"),items=document.createElement("div");
    heading.dataset.act="section/"+id;
    heading.className="disclosure";
    heading.innerHTML='<span>'+name+'</span><small>'+ready+' ready</small>';
    const expand=()=>{
      heading.setAttribute("aria-expanded",String(prefs[id]));
      items.hidden=!prefs[id];
      try{localStorage.setItem(pref,JSON.stringify(prefs))}catch{}
    };
    heading.onclick=()=>{prefs[id]=!prefs[id];expand()};
    expand();
    items.append(...members.map(r=>buttons.get(r.id)));
    section.append(heading,items);
    list.append(section);
  }
}

function catalog(mode, device, reset = false, unlocked = "") {
  if (reset) filter = "";
  if(reset) for(const k of positions.keys()) if(k.startsWith(mode+"/"))positions.delete(k);
  choice = device;
  let types = [...new Set([...D.starterOrder, ...keys(O)])].filter(t => mode === "research" ? O[t].unlock : mode === "print" ? O[t].printer && canPrint(device, O[t]) : available(t));
  if (mode === "build") types.sort((a, b) => Number(known(b) && has(recipe(b))) - Number(known(a) && has(recipe(a))));
  if (mode === "print") types.sort((a, b) => Number(known(b)) - Number(known(a)));
  let tabs = entries({
    all: "All",
    ...D.categories
  }).filter(([k]) => k === "all" || types.some(t => category(t) === k)).map(([k, n]) => btn(n, "filter/" + k, filter === k || !filter && k === "all" ? "sel" : "")).join("");
  let groups;
  if (mode === "research") {
    // Preserve the displayed grouping during the flash, including dependencies just met.
    if (!unlocked) {
      groups = Object.fromEntries(types.map(t => [t, researchGroup(t)]));
      types = types.filter(t => !s.hideUnlocked || !known(t))
        .sort((a,b) => groups[a]-groups[b] || price(O[a])-price(O[b]));
    } else {
      groups = Object.fromEntries([...$("body").querySelectorAll("[data-item]")].map(row =>
        [row.dataset.item, Number(row.dataset.group)]));
      types = keys(groups);
    }
  }
  const inventory=mode==="research"?'<label><input type="checkbox" id="hideUnlocked" '+(s.hideUnlocked?"checked":"")+'>Hide unlocked</label><strong class="gold">'+count("thought")+' Thoughts</strong>':stock();
  const rows=[];
  for (const t of types) {
    if(filter && filter!=="all" && category(t)!==filter)continue;
    const d=O[t], research=mode==="research", printing=mode==="print";
    const cost=research?{thought:price(d)}:printing?materials(t):recipe(t);
    let reason=missing(cost),tag="",info=costs(cost),action="",label="Place",id="build/";
    let priceText=amountsForList(cost);
    if(research) {
      label="Unlock";id="learn/";
      tag=D.researchGroups[groups[t]]+" · Tier "+d.tier;
      const req=d.unlock.requires.filter(k=>!known(k));
      if(req.length)reason="Need "+O[req[0]].name;
      if(!regionOK(t))reason=d.manual&&!s.translated.manual?"Translate manual":"Visit "+D.locations[d.region].name;
      if(known(t)){
        reason="Unlocked";
        priceText='<span class="unlockMark">✓ Unlocked</span>';
        info='<div class="good">Print on the '+d.printer.toUpperCase()+' printer</div>';
      } else if(!regionOK(t)||req.length) info+='<p class="bad">'+reason+(req.length>1?" + "+req.slice(1).map(k=>O[k].name).join(", "):"")+'</p>';
    } else {
      if(!known(t))reason="Research first";
      if(printing) {
        id="print/";
        label=s.known[t]||!d.tier?"Print":"Slice & print";
        if(device.jobs.length>=queueLimit(device))reason="Queue full";
        tag=(d.bundle?"×"+d.bundle:s.known[t]?"Archived":"New slice")+" · "+Math.ceil(printTime(t)*modFactor(device,"timeFactor"))+"s · Kits "+count(part(t));
        if(known(t)&&s.known[t]&&s.upgrades.precision&&device.jobs.length<queueLimit(device))action=btn("Slice ×2","bonus/"+t,"",!!reason);
      } else {
        if(t==="wagon")reason=s.wagon?"Repaired":"Repair at wagon";
        if(d.tool){
          label="Craft & equip";
          if(known(t)&&!toolReady(t))reason=s.tools[d.tool]===t?"Equipped":d.requires.length?"Equip "+O[d.requires[0]].name:"Replaced";
        }
        if(d.module&&s.upgrades[t]||t==="rack"&&s.rack)reason="Installed";
        tag=[d.power&&d.power+" power",d.defense&&"+"+d.defense+" defense",d.threat&&"Threat "+d.threat,d.outdoor&&"Outdoor floor",d.flammable&&"Flammable"].filter(Boolean).join(" · ");
      }
    }
    rows.push({id:t,name:d.name,desc:d.desc,price:priceText,tag,info,reason,action:btn(label,id+t,"primary",!!reason)+action,
      group:groups?.[t],cls:research&&known(t)?"learned"+(t===unlocked?" fresh":""):""});
  }
  const queue=mode==="print"?device.jobs.map(j=>O[j.type].name+" "+Math.ceil(j.remaining)+"s").join(" → "):"";
  panel(mode,mode==="research"?"Blueprints":mode==="print"?spec(device).name:"Inventory / Build","",
    queue||(mode==="print"?"Close to run the print queue.":mode==="research"?"Unlock here, then print the kit.":"Costs show held / needed."));
  const memory=mode+"/"+(filter||"all");
  if(reset)positions.delete(memory);
  if(mode==="print" && mods(device).length) tabs+=btn("Upgrades","mods");
  const list=frameList(rows,'<div class="tabs">'+tabs+'</div>',memory);
  if(!filter||filter==="all"){
    groupChoices(list,rows,mode);
    if(reset)list.querySelector("section div:not([hidden]) .pick")?.click();
    list.scrollTop=positions.get(memory).scroll||0;
  }
  document.querySelector("header button").insertAdjacentHTML("beforebegin",inventory);
  if(mode==="research")$("hideUnlocked").onchange=e=>{
    s.hideUnlocked=e.target.checked;
    catalog(mode,device);
  };
  if(unlocked){
    const row=$("body").querySelector(".fresh");
    setTimeout(()=>{if(row?.isConnected && menu==="research")catalog(mode,device)},T.reveal*1000);
  }
}

function amountsForList(cost){
  return entries(cost).map(([k,n])=>'<span class="'+(count(k)<n?"bad":"")+'">'+n+" "+(k==="thought"&&n===1?"Thought":itemName(k))+'</span>').join(" · ");
}
function sorterInfo(o) {
  const odds = T.sorting.levels[o.level], weights = sorterWeights(o);
  const total = Object.values(weights).reduce((sum,n)=>sum+n,0);
  const main = entries(weights).map(([k,w]) => D.items[k]+" "+Number((100*w/total).toFixed(1))+"%").join(" · ");
  const quantities = odds.amount.map((v,i) => (i+1)+(i?" units ":" unit ")+v+"%").join(" · ");
  const power = o.on ? '<span class="good">Powered</span>' :
    '<span class="bad">No power • Connect cable</span>';
  return `<p>${power} · ${spec(o).input.junk} Junk / ${spec(o).seconds}s · Loaded ${o.loaded}</p>
    <div class="tag">${D.sorterStages[o.level]} · Next batch</div>
    <p>${main}</p><p>${quantities}</p><p>+1 different material · ${100*odds.bonus}% chance</p>`;
}

function loadRow(o, k) {
  const {stored, capacity, max} = hopper(o, k);
  const disabled = max ? "" : " disabled";
  return `<div class="card hopper"><div class="row"><b>${itemName(k)}</b>
    <span>Carrying ${count(k)} • Hopper ${stored} / ${capacity}</span></div>
    <div class="row"><input type="range" aria-label="${itemName(k)}" data-resource="${k}"
      min="${max ? 1 : 0}" max="${max}" value="${max}"${disabled}>
    <output class="gold">${max}</output>${btn("Max","max/"+k,"",!max)}
    ${btn("Load","load/"+k,"primary",!max)}</div></div>`;
}

function deviceTabs(selected) {
  return '<div class="tabs machineTabs">'+btn("Main","device",selected?"":"sel")+btn("Upgrades","mods",selected?"sel":"")+'</div>';
}
function showMods(o){
  choice=o;
  const rows=mods(o).map(([id,m])=>{
    const installed=o.installed?.[id],building=o.upgrading?.id===id,known=s.plans[id];
    const cost=known?m.recipe:{thought:m.thought};
    const state=installed?"Installed":building?"Building":known?"Ready to build":"Locked";
    const reason=installed?"Installed":o.upgrading?"Build in progress":m.requires&&!o.installed?.[m.requires]?
      "Fit "+D.modifications[m.requires].name:missing(cost);
    const timer=building?'<progress id="modBar" max="'+buildTime(id)+'"></progress> <span id="modLeft"></span>':"";
    return {id,name:m.name,sprite:o.type,desc:m.desc,tag:state+" · "+buildTime(id)+"s",
      price:installed||building?state:amountsForList(cost),reason,
      info:timer+(installed||building?"":costs(cost))+(!known?'<p>Then build with '+amountsForList(m.recipe)+'</p>':""),
      action:btn(known?"Build":"Unlock & slice",(known?"fit/":"learnMod/")+id,"primary",!!reason)};
  });
  panel("mods",spec(o).name,"","Plans travel with you. Fitted parts stay on this machine.");
  frameList(rows,deviceTabs(true),"mods/"+o.id);
  document.querySelector("header button").insertAdjacentHTML("beforebegin",stock());
  updateMods();
}

function updateMods(){
  if(menu!=="mods")return;
  const job=choice.upgrading,bar=$("modBar");
  if(!job){
    if($("body").querySelector(".detail .tag")?.textContent.includes("Building") ||
      document.querySelector("footer .main")?.textContent==="Build in progress")showMods(choice);
    return;
  }
  if(bar){
    bar.value=bar.max-job.left;
    $("modLeft").textContent=Math.ceil(job.left)+"s left";
  }
}

function binMenu(o,take=true){
  choice=o;
  const list=take?o.contents||{}:s.bag;
  const rows=entries(list).filter(([k,v])=>k!=="thought"&&v>0).map(([k,v])=>{
    const max=Math.min(v,take?(k==="junk"?Math.max(0,T.junkLimit-count(k)):v):binSpace(o));
    return {id:k,name:itemName(k),sprite:k.startsWith("kit_")?k.slice(4):k,
      price:String(v),tag:take?"Stored":"Carried",
      desc:"In bin "+(o.contents?.[k]||0)+" · Carrying "+count(k),
      info:'<div class="row"><input aria-label="Quantity" type="range" min="'+(max?1:0)+'" max="'+max+'" value="'+max+'" '+(max?"":"disabled")+'><output>'+max+'</output></div>',
      action:btn(take?"Take":"Store",(take?"take/":"store/")+k,"primary",!max),
      reason:take?"Junk full":"Bin full",
      setup:el=>{const slider=el.querySelector("input");slider.oninput=()=>slider.nextElementSibling.value=slider.value}
    };
  });
  panel("bin","Storage bin","","Move the selected amount in one trip.");
  document.querySelector("header button").insertAdjacentHTML("beforebegin",'<strong class="gold">'+binSpace(o)+' spaces free</strong>');
  frameList(rows,'<div class="tabs">'+btn("Take","takeTab",take?"sel":"")+btn("Store","storeTab",take?"":"sel")+'</div>',"bin/"+o.id+"/"+take);
  if(!rows.length)$("body").querySelector(".detail").textContent=take?"Empty • Point a belt into the bin or choose Store.":"Nothing to put away.";
}

function inspect(o, main=false) {
  if(o.type==="bin"&&!o.broken)return binMenu(o);
  if(o.upgrading && !main)return showMods(o);
  choice = o;
  let d = spec(o),
    info = "",
    act = "",
    label = d.name;
  if (s.peace && o.type === "computer") return keepsakes();
  if(o.upgrading){info="<p>Work paused during installation.</p>";act=btn("See progress","mods","primary")} else if (o.wreck) {
    info = costs({
      junk: T.rebuild
    });
    act = btn("Rebuild", "rebuild", "primary", !has({
      junk: T.rebuild
    }));
  } else if (o.type === "library") return library();else if (o.type === "wagon") {
    info = o.broken ? costs(recipe("wagon")) : "<p>" + capacity() + " wagon slots</p>";
    act = !o.broken ? btn("Pack", "map") : known("wagon") ? btn("Repair", "repair", "primary", !has(recipe("wagon"))) : "<small>Research first</small>";
  } else if (o.broken) {
    info = costs(d.repair);
    act = btn("Repair", "repair", "primary", !has(d.repair));
  } else if (d.power && !o.on && !["sorter","hopper"].includes(o.type)) info = '<p class="bad">No power • Connect a live cable (' + d.power + ' needed).</p>';else if (d.bed && s.peace) {
    info = "<p>+ " + ideas(o) + " Thoughts • Breakfast is on the house.</p>";
    act = btn("Sleep", "sleep", "primary");
  } else if (d.bed) {
    info = "<p>−1 " + (count("food") ? "Food" : count("pudding") ? "Pudding" : "Food") + " &nbsp; −1 Water &nbsp; +" + ideas(o) + " Thoughts</p>";
    act = btn("Sleep", "sleep", "primary");
  } else if (o.type === "computer") return catalog("research", o, true);else if (d.prints) return catalog("print", o, true);else if (d.output || o.type==="hopper") {
    info = (!fitsClimate(o) ? '<p class="bad">Dormant • Check shelter or wait for frost to lift.</p>' : "") + "<p>" + (amounts(d.input) || "Air") + " → " + amounts(d.output||{}) + " / " + cycleTime(o) + "s</p><p>Loaded " + o.loaded + " • Ready " + o.out + " / "+outputLimit(o)+ (o.wet ? " • Piped" : "") + "</p>" + costs(d.input);
    if(o.type==="hopper"){
      info='<p class="'+(o.on?"good":"bad")+'">'+(o.on?"Powered":"No power")+' · 1 junk every '+d.seconds+'s</p>';
    } else if (o.type === "sorter") {
      info = sorterInfo(o);
    }
    if (!o.out && keys(d.input).length) {
      panel("load", label, '<div class="list">' + card(o.type, info, act) +
        keys(d.input).map(k => loadRow(o,k)).join("") + '</div>', D.loadKeys);
      for (const el of $("body").querySelectorAll("input")) {
        el.oninput = () => el.nextElementSibling.value = el.value;
      }
      $("body").querySelector("input:enabled")?.focus();
      return;
    }
    act = o.out ? btn("Close to gather","close","primary") : btn("Waiting for output","work","primary",true);
  } else if (o.type === "propane") info = "<p>" + o.fuel + " days of fuel</p>";else if (o.type === "crank") act = btn("Turn crank", "work", "primary");
  if (o.type === "bed") info += activeBed(o) ? '<p class="good">Bedroom active • +' + T.bedBonus + ' included</p>' : '<p class="bad">Inactive • Close the gaps in the walls.</p>';
  panel("inspect", label, card(o.type, info, act));
}

function use(o = nearby()) {
  if (!o) {
    toast("Get a little closer.");
    return;
  }
  if (o.type==="bank" && !richBank(o)) return toast("Picked clean.");
  if (o.wreck) return inspect(o);
  if (nextPiece(o) || o.type==="bench" && !o.broken) return beginGather(o);
  if (o.type === "crank" && !o.broken) return operate(o);
  inspect(o);
}

function keepsakes() {
  let html = '<div class="stack"><div class="row"><h2>' + count("thought") + ' Thoughts</h2>' + btn("Blueprints", "blueprints") + '</div>' + entries(D.keepsakes).map(([id, d]) => '<div class="row card">' + icon(id === "paint" ? "wagon" : id === "finish" ? "printer" : id === "name" ? "computer" : id) + '<div class="grow"><h3>' + d.name + '</h3><p>' + d.desc + '</p>' + (!s.style[id] ? costs({
    thought: d.cost
  }) : "") + (id === "name" && !s.style.name ? '<input id="name" maxlength="18" placeholder="Peaches">' : "") + '</div>' + (s.style[id] ? '<span class="good">Installed</span>' : btn(O[id]?.decor ? "Place" : "Apply", "style/" + id, "primary", count("thought") < d.cost)) + '</div>').join("") + '</div>';
  panel("style", "After hours", html, "Everything in this catalog is purely cosmetic.");
}

function pause() {
  panel("pause", "Shift paused", '<div class="stack"><div class="tabs">' + btn("Resume", "close", "primary") + btn(muted ? "Sound off" : "♫ Sound on", "mute") + btn("Save now", "save") + btn("Title", "title") + (s.peace ? btn("Get knocked out", "knock") : "") + '</div><p>WASD or arrows to move • E to use • Tab to build • R to rotate • Right-click to move a build • M map • J journal</p><div class="tabs">' + btn("Export Save", "export") + btn("Import Save", "import") + '</div><textarea id="backup" placeholder="Export, or paste your save JSON here …"></textarea></div>', "Autosaved at dawn. Copy exported text somewhere safe.");
}

function escaped(v) {
  return String(v).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function journal() {
  panel("journal", "Marcus’s journal", '<div class="list">' + s.logs.map(v => '<div class="card"><div class="tag">Day ' + v.day + '</div>' + escaped(v.text) + '</div>').join("") + '</div>');
}
let destination = "",
  packed = {},
  selected = "",
  leaving = null;

function library() {
  panel("library", "Biblioteca", '<div class="stack"><p>Read while sleeping here. One book at a time. The dictionary weighs more than the printer.</p>' + entries(D.books).map(([id, b]) => '<div class="card row"><div><h3>' + b.name + '</h3><p>' + b.nights + ' nights • +' + b.prize + ' Thoughts' + (id === "manual" ? " • Resin printing" : "") + '</p></div>' + (s.translated[id] ? "Translated" : s.reading?.id === id ? s.reading.left + " nights left" : btn("Translate", "read/" + id, "primary", !!s.reading)) + '</div>').join("") + '</div>');
}

function mapPreview(el, id) {
  let loc = D.locations[id];
  c = el.getContext("2d");
  c.imageSmoothingEnabled = false;
  rect(0, 0, 66, 47, "#172427");
  rect(2, 2, loc.w * 2, loc.h * 2, "#bc8459");
  if (id === "river") rect(54, 2, 10, 42, "#6eaeaf");
  if (id === "plant") rect(46, 2, 16, 14, "#516160");
  if (id === "campus") rect(3, 22, 52, 13, "#999959");
  rect(19, 10, 15, 8, "#417675");
  rect(19, 16, 15, 3, "#efaf5a");
  const piles = id === s.site ? s.objects.filter(o=>o.type==="pile").map(o=>[o.x,o.y]) : sitePiles(id);
  for (let [x, y] of piles) rect(2 + x * 2, 2 + y * 2, 3, 3, "#574340");
  if (id === s.site) {
    for (let o of s.objects) if (!o.left && !spec(o).line) rect(2 + o.x * 2, 2 + o.y * 2, 2, 2, "#35565a");
    rect(1 + s.player.x * 2, 1 + s.player.y * 2, 4, 4, "#fff3bd");
  }
  c = ctx;
}

function mapMenu() {
  let wagon = s.wagon ? "Wagon ready • " + capacity() + " slots" : "Repair the wagon in the southeast lot. Research it, print a kit and bring 6 junk + 2 metal.";
  panel("map", "Road atlas", '<div class="stack">' + stock() + '<p>' + wagon + '</p>' + entries(D.locations).map(([id, l]) => {
    let fare = travelCost(id),
      home = id === s.site;
    return '<div class="card row">' + '<canvas data-map="' + id + '" width="66" height="47" style="width:110px"></canvas>' + '<div class="grow"><h2>' + l.name + '</h2><p>' + (s.previous[id] && !s.visited[id] ? 'STATUS UNKNOWN • ' : '') + (s.peace && s.visited[id] ? D.endings[id] : l.blurb) + '</p>' + (home || s.peace ? "" : costs({
      food: fare,
      water: fare
    })) + '</div>' + (home ? '<span class="good">Here</span>' : btn("Pack • " + l.days + "d", "pack/" + id, "primary", !s.wagon || !has({
      food: fare,
      water: fare
    }))) + '</div>';
  }).join("") + '</div>', s.peace ? "All roads are open • Travel is free." : "The road takes one ration of each supply per day.");
  for (let el of $("body").querySelectorAll("[data-map]")) mapPreview(el, el.dataset.map);
}

function packMenu(site) {
  if (site) {
    destination = site;
    selected = s.objects.find(o => spec(o).prints && !o.broken)?.id;
    packed = {};
    for (let k of ["food", "water", "junk", "filament", "metal", "copper"]) if (leftToPack(k) > 0 && usedSlots(packed) < capacity()) packed[k] = Math.min(T.stack, leftToPack(k));
  }
  let scroll = menu === "pack" ? $("body").scrollTop : 0,
    loc = D.locations[destination];
  let printers = s.objects.filter(o => spec(o).prints && !o.broken);
  const slots=Array.from({length:capacity()},(_,i)=>'<i class="'+(i<usedSlots(packed)?"full":"")+'"></i>').join("");
  let cargo = keys(s.bag).filter(k => k !== "thought" && count(k) > 0).map(k => '<div class="row card"><span class="grow">' + itemName(k) + ' <small>' + leftToPack(k) + ' left behind</small></span>' + btn("−", "minus/" + k, "", !packed[k]) + '<b class="gold">' + (packed[k] || 0) + '</b>' + btn("+", "plus/" + k, "", leftToPack(k) <= 0 || usedSlots({
    ...packed,
    [k]: (packed[k] || 0) + 1
  }) > capacity()) + '</div>').join("");
  panel("pack","Pack for "+loc.name,
    '<div class="stack"><div class="row"><div class="stack"><div class="row"><h2>'+usedSlots(packed)+' / '+capacity()+' slots</h2><div class="slots">'+slots+'</div></div>'+
    '<p>'+T.stack+' per stack · '+(s.peace?'Free travel':'Fare set aside · '+travelCost(destination)+' food + '+travelCost(destination)+' water')+'</p></div>'+
    btn("Last look →","leave","primary",!canTravel(destination,find(selected),packed))+'</div>'+
    '<div class="card"><h3>Choose one printer</h3><div class="tabs">'+printers.map(o=>btn((o.id===selected?"✓ ":"")+spec(o).name+" ("+o.x+", "+o.y+")","choose/"+o.id,o.id===selected?"sel":"")).join("")+'</div>'+
    '<p>Your computer, '+count("thought")+' Thoughts, blueprints and slices travel free. Queued jobs stay.</p></div>'+
    '<div class="cargo">'+cargo+'</div></div>', "Buildings and equipment stay in this yard.","map");
  $("body").scrollTop = scroll;
}

function leftToPack(k) {
  return count(k) - (packed[k] || 0) - (["food", "water"].includes(k) ? travelCost(destination) : 0);
}

function lastLook() {
  closeMenu();
  leaving = {
    site: destination,
    printer: selected,
    pack: {
      ...packed
    }
  };
  panel("last","One last look at "+D.locations[s.site].name,
    '<p>I could leave a light on. Seems a waste of a perfectly good light.</p>'+btn("Stay","stay")+btn("Take the road →","go","primary"),"Placed equipment stays here.","stay");
}

function depart(go) {
  if (go && relocate(leaving.site, leaving.printer, leaving.pack)) {
    terrain = null;
    effects = [];
    ghost = null;
  }
  leaving = null;
  closeMenu();
  $("front").hidden = true;
  $("front").innerHTML = "";
  $("hud").hidden = false;
}

function jump(n) {
  start();
  if (n < 2) return;
  give({
    junk: 65,
    filament: 20,
    thought: 30,
    metal: 18,
    copper: 12,
    water: 18,
    food: 18
  });
  for (let o of [one("computer"), one("printer")]) {
    s.known[o.type] = true;
    o.broken = false;
  }
  s.unlocked.sorter = s.known.sorter = true;
  s.gathered = 1;
  give(part("sorter"));
  place("sorter", 12, 11);
  connect();
  if (n >= 3) {
    s.wagon = true;
    s.unlocked.wagon = s.known.wagon = true;
    relocate("plant", one("printer").id, {
      junk: 24,
      food: 12,
      water: 12,
      metal: 12,
      filament: 12
    });
    give(part("sorter"));
    place("sorter", 12, 11);
    give("junk", 40);
  }
  if (n >= 4) {
    s.danger.count = T.fireAfter + 1;
    s.danger.exposure = T.exposure;
    give("junk", 80);
    s.known.pikes = true;
    announce("leader", T.leadDays);
  }
}
let drag = null,
  active = null,
  complete = null;

let lockedPiece = null, puzzleType = "", finishUntil = 0;
function slice(type, callback, bonus = false, upgrade = null) {
  if (!upgrade && (!O[type].tier || s.known[type] && !bonus)) return callback();
  puzzle = generate(upgrade?.tier || O[type].tier);
  puzzle.upgrade = upgrade?.name;
  puzzleType = type;
  lockedPiece = null;
  complete = () => {
    if (!upgrade) s.known[type] = true;
    closeMenu();
    callback();
  };
  active = null;
  panel("puzzle", "Slicer  /  "+(upgrade?.name || O[type].name),
    '<div class="sliceTop"><span class="tag">Target grid</span><span class="tag">Parts tray</span><strong class="good" id="fitCount"></strong></div><canvas id="puzzle" width="800" height="360"></canvas>',
    touchMode?"Drag above your finger · Tap a piece, then Rotate":"Drag or use 1–6 + arrows · R to rotate · Enter to fit");
  document.querySelector("footer").insertAdjacentHTML("beforeend",btn("Rotate","rotate","primary main"));
  document.querySelector("[data-act=rotate].main").hidden=!touchMode;
  let el = $("puzzle");
  el.onpointerdown = e => {
    let [x, y] = mouseGrid(e),
      p = pickPiece(x, y);
    if (!p) return;
    active = p;
    if (e.button === 2) {
      rotate();
      return;
    }
    el.setPointerCapture(e.pointerId);
    let [X, Y] = pieceOrigin(p);
    drag = {
      p,
      x: X,
      y: Y,
      dx: x - X,
      dy: y - Y
    };
    p.pos = null;
    paintPuzzle();
  };
  el.onpointermove = e => {
    if(drag?.keyboard)return;
    if (!drag) {
      let under=pickPiece(...mouseGrid(e));
      if(active!==under){active=under;paintPuzzle()}
      return;
    }
    let [x, y] = mouseGrid(e);
    drag.x = x - drag.dx;
    drag.y = y - drag.dy - (e.pointerType==="touch"?T.touch.lift*360/el.getBoundingClientRect().height:0);
    paintPuzzle();
  };
  el.onpointerup = () => {
    if (!drag) return;
    let {
      p,
      x,
      y
    } = drag;
    drag = null;
    let a = Math.round((x - bx()) / 40),
      b = Math.round((y - by()) / 40);
    if (fits(puzzle, p, a, b)) {
      p.pos = {
        x: a,
        y: b
      };
      lockedPiece={p,start:clock};
      if(puzzle.pieces.some(q=>!q.pos))sound("lock");
    }
    paintPuzzle();
    checkPuzzle();
  };
  el.onpointercancel=()=>{drag=null;if(puzzle)paintPuzzle()};
  el.oncontextmenu = e => e.preventDefault();
  paintPuzzle();
}

function mouseGrid(e) {
  let b = $("puzzle").getBoundingClientRect();
  return [(e.clientX - b.left) * 800 / b.width, (e.clientY - b.top) * 360 / b.height];
}

function bx() {
  return 162 - 20 * puzzle.w;
}

function by() {
  return 180 - 20 * puzzle.h;
}

function pieceOrigin(p) {
  if (p.pos) return [bx() + 40 * p.pos.x, by() + 40 * p.pos.y];
  let i = puzzle.pieces.indexOf(p),
    cols = puzzle.pieces.length > 4 ? 3 : 2,
    w = 474 / cols;
  return [322 + (i % cols + .5) * w - 20 * (1 + Math.max(...p.shape.map(a => a[0]))), 91 + 178 * Math.floor(i / cols) - 20 * (1 + Math.max(...p.shape.map(a => a[1])))];
}

function pickPiece(x, y) {
  return puzzle.pieces.find(p => {
    let [X, Y] = pieceOrigin(p);
    return p.shape.some(([a, b]) => Math.floor((x - X) / 40) === a && Math.floor((y - Y) / 40) === b);
  });
}

// Number keys pick a piece up at the grid origin. Reuse the same drag,
// snap and completion path as touch and mouse.
function keySlice(k){
  if(/^[1-6]$/.test(k)){
    const p=puzzle.pieces[Number(k)-1];
    if(!p)return;
    active=p;
    const {x,y}=p.pos||{x:0,y:0};
    p.pos=null;
    drag={p,x:bx()+40*x,y:by()+40*y,dx:0,dy:0,keyboard:true};
  }else if(drag?.keyboard){
    if(k==="enter")return $("puzzle").onpointerup();
    const max=axis=>Math.max(...drag.p.shape.map(pt=>pt[axis]));
    drag.x=clamp(drag.x+40*((k==="arrowright")-(k==="arrowleft")),bx(),bx()+40*(puzzle.w-1-max(0)));
    drag.y=clamp(drag.y+40*((k==="arrowdown")-(k==="arrowup")),by(),by()+40*(puzzle.h-1-max(1)));
  }
  paintPuzzle();
}

function rotate() {
  if (puzzle && active) {
    active.shape = turn(active.shape);
    active.pos = null;
    sound("tick");
    paintPuzzle();
  } else if (ghost) {
    ghost.r = (ghost.r + 1) % 4;
    sound("tick");
  }
}

// Draw small corner tabs in the same pixel grid as the board or the yard.
function brackets(x,y,w,h,len,thick,col){
  for(const dx of [0,1])for(const dy of [0,1]){
    rect(x+dx*(w-len),y+dy*(h-thick),len,thick,col);
    rect(x+dx*(w-thick),y+dy*(h-len),thick,len,col);
  }
}
function spark(x,y,k,col="#fff6bd"){
  rect(x-k,y,2*k+1,1,col);
  rect(x,y-k,1,2*k+1,col);
  if(k>2)rect(x-1,y-1,3,3,col);
}
function paintPuzzle(){
  c=$("puzzle").getContext("2d");
  c.clearRect(0,0,800,360);
  let g=puzzle,done=g.pieces.every(p=>p.pos);
  $("fitCount").textContent=g.pieces.filter(p=>p.pos).length+" / "+g.pieces.length+" fitted";
  for(const [x,w] of [[0,315],[324,476]]){
    rect(x,8,w,344,"#101f25");rect(x+3,11,w-6,338,x?"#203135":"#172a30");
    for(let i=x+16;i<x+w-10;i+=20)for(let j=20;j<345;j+=20)rect(i,j,2,2,"#405556");
    for(let i of [x+8,x+w-14])for(let j of [17,338]){
      rect(i,j,6,6,"#0f1e24");rect(i,j,5,4,"#807865");rect(i+1,j+1,3,1,"#cfbd88")
    }
  }
  const baseX=bx(),baseY=by(),w=40*g.w,h=40*g.h;
  brackets(baseX-10,baseY-10,w+18,h+18,19,4,done?"#a1f3bd":"#ffbe60");
  rect(baseX-2,baseY-2,w+2,h+2,"#111f23");
  for(let x=0;x<g.w;x++)for(let y=0;y<g.h;y++){
    const X=baseX+40*x,Y=baseY+40*y;
    rect(X,Y,38,38,"#41585a");
    rect(X,Y,38,3,"#2e4448");
    rect(X+17,Y+17,4,4,"#667a72");
  }
  const colors=["#f4b653","#77d6b8","#f48057","#9ac8e7","#e3aaca","#d6df76"];
  if(drag){
    const a=Math.round((drag.x-baseX)/40),b=Math.round((drag.y-baseY)/40),ok=fits(g,drag.p,a,b);
    for(const [u,v] of drag.p.shape){
      if(a+u<0||b+v<0||a+u>=g.w||b+v>=g.h)continue;
      const x=baseX+(a+u)*40,y=baseY+(b+v)*40;
      rect(x,y,38,38,ok?"#8cffbf70":"#ff735aa0");
      brackets(x,y,38,38,10,3,ok?"#b3ffcd":"#ff816d");
    }
  }
  for(let [index,p] of g.pieces.entries()){
    if(!p.pos)continue;
    // Leave a matched check in each used slot.
    const cols=g.pieces.length>4?3:2;
    const x=322+(index%cols+.5)*474/cols;
    const y=91+178*Math.floor(index/cols);
    rect(x-14,y-14,28,28,"#183234");
    brackets(x-16,y-16,32,32,7,2,colors[index]);
    line(x-8,y,x-2,y+6,colors[index],3);
    line(x-2,y+6,x+7,y-6,colors[index],3);
  }
  for(const p of [...g.pieces].sort((a,b)=>Number(a===drag?.p)-Number(b===drag?.p))){
    let held=p===drag?.p;
    let [x,y]=held?[drag.x,drag.y]:pieceOrigin(p), color=colors[g.pieces.indexOf(p)];
    let flash=lockedPiece?.p===p?clamp(1-(clock-lockedPiece.start)/T.snap,0,1):0;
    c.globalAlpha=held ? .82 : 1;
    for(let [a,b] of p.shape){
      let X=x+40*a,Y=y+40*b;
      rect(X,Y+(held?7:2),38,38,"#09161db0");
      rect(X,Y,38,38,color);
      rect(X,Y+32,38,6,"#2a162c65");
      rect(X+2,Y+1,34,4,"#fffadd7d");
      rect(X+2,Y+5,3,25,"#ffffff28");
      rect(X+16,Y+14,6,6,"#3325325c");
      rect(X+16,Y+20,6,2,"#fffdd96b");
      if(active===p&&!p.pos)brackets(X,Y,38,38,9,2,"#fff0bf");
      if(flash&&!reduced.matches)rect(X,Y,38,38,"rgba(255,255,220,"+flash*.8+")");
    }
    c.globalAlpha=1;
  }
  c=ctx;
}

function clearResult(){
  if(!finishUntil)return;
  finishUntil=0;
  $("result").hidden=true;
  $("result").replaceChildren();
}
function checkPuzzle(){
  if(!puzzle?.pieces.every(p=>p.pos&&fits(puzzle,p,p.pos.x,p.pos.y)))return;
  // Snapshot the filled grid, then commit exactly once. The flourish never holds input.
  lockedPiece=null;drag=null;paintPuzzle();
  const g=puzzle, t=puzzleType, board=canvas(300,236), ink=board.getContext("2d");
  ink.drawImage($("puzzle"),12,62,300,236,0,0,300,236);
  const cb=complete;
  complete=null;
  cb();
  let result=$("result");
  result.innerHTML='<div class="plate finish"><div><span class="tag stamp">✓ '+(g.upgrade?"Plan unlocked":"Slice archived")+'</span><h2>Perfect fit!</h2><h3>'+icon(t)+(g.upgrade || O[t].name)+'</h3></div></div>';
  result.firstChild.prepend(board);
  icons(result);
  finishUntil=clock+T.filing;
  result.hidden=false;
  sound("slice");
}

function act(action) {
  let [a, t] = action.split("/"),
    o = choice;
  sound("tick");
  switch (a) {
    case "moveBuild": moveBuild(nearby()); break;
    case "place": confirmPlacement(); break;
    case "rotate": rotate();break;
    case "cancelPlacement": ghost=null;trail=[];break;
    case "new":
      if (load()) panel("confirm", "Start over?", '<p>This replaces the saved run.</p><br>' + btn("Start fresh", "fresh", "primary"));else start();
      break;
    case "fresh":
      start();
      break;
    case "continue":
      start(true);
      break;
    case "title":
      title();
      break;
    case "mute":
      muted = !muted;
      scene === "title" ? title() : pause();
      break;
    case "close":
      closeMenu();
      break;
    case "pause":
      pause();
      break;
    case "save":
      if (save()) toast("Shift saved");
      break;
    case "export":
      $("backup").value = encode();
      $("backup").select();
      break;
    case "import":
      try {
        restore($("backup").value);
        ghost = null;
        terrain = null;
        save();
        closeMenu();
        toast("Save restored");
      } catch {
        toast("Couldn’t read this save.");
      }
      break;
    case "journal":
      journal();
      break;
    case "read":
      s.reading = {
        id: t,
        left: D.books[t].nights
      };
      closeMenu();
      toast("Sleep here to translate");
      break;
    case "rebuild":
      repair(o);
      closeMenu();
      break;
    case "wave":
      closeMenu();
      if (!triggerWave(t || undefined)) toast("No raiders in this yard.");
      break;
    case "report":
      finishWave();
      closeMenu();
      save();
      break;
    case "style":
      if (O[t]?.decor) {
        closeMenu();
        ghost = {
          type: t,
          r: 0
        };
      } else {
        personalize(t, $("name")?.value);
        keepsakes();
      }
      break;
    case "blueprints":
      catalog("research", one("computer"), true);
      break;
    case "knock":
      panel("knock", "Get knocked out?", '<div class="stack"><p>Wake at the old yard with the computer, its upgrades, your old map and ' + Math.floor(s.spent * T.refund) + ' Thoughts. Lose every build, non-computer blueprint and archived slice. Raiders return in the next run.</p><div class="tabs">' + btn("Keep the quiet", "close") + btn("Wake up in Run " + (s.run + 1), "reset", "primary") + '</div></div>');
      break;
    case "reset":
      if (s.peace) {
        resetRun();
        closeMenu();
        terrain = null;
        effects = [];
      }
      break;
    case "map":
      mapMenu();
      break;
    case "pack":
      packMenu(t);
      break;
    case "choose":
      selected = t;
      packMenu();
      break;
    case "minus":
    case "plus":
      packed[t] = (packed[t] || 0) + (a === "plus" ? 1 : -1);
      packMenu();
      break;
    case "leave":
      lastLook();
      break;
    case "stay":
    case "go":
      depart(a === "go");
      break;
    case "filter":
      filter = t;
      $("body").scrollTop = 0;
      catalog(menu, o);
      break;
    case "repair":
      slice(o.type, () => {
        repair(o);
        closeMenu();
      });
      break;
    case "sleep":
      sleepUntilDawn();
      break;
    case "learn":
      if(research(t)) catalog(menu, o, false, t);
      break;
    case "print":
    case "bonus":
      slice(t, () => {
        queuePrint(o, t, a === "bonus");
        closeMenu();
      }, a === "bonus");
      break;
    case "build":
      if (t) slice(t, () => {
        closeMenu();
        if(O[t].tool) equip(t);
        else {
          ghost={type:t,r:0};
          hover={x:Math.round(s.player.x)+1,y:Math.round(s.player.y)};
        }
      });else catalog("build", null, true);
      break;
    case "storeTab":binMenu(o,false);break;
    case "takeTab":binMenu(o);break;
    case "store":
    case "take":
      if(transferBin(o,t,Number($("body").querySelector(".detail input").value),a==="take"))binMenu(o,a==="take");
      break;
    case "details": if(nearby())inspect(nearby());break;
    case "device": inspect(o,true);break;
    case "mods": showMods(o);break;
    case "learnMod": {
      const m=D.modifications[t];
      if(!s.plans[t] && eligible(o,t) && has({thought:m.thought}))
        slice(o.type,()=>{learnMod(o,t);showMods(o)},false,m);
      break;
    }
    case "fit":
      if(startMod(o,t))showMods(o);
      break;
    case "max":
    case "load": {
      const el = $("body").querySelector(`input[data-resource="${t}"]`);
      if (a === "max") {
        el.value = el.max;
        el.oninput();
        el.focus();
      } else if (loadUnits(o, t, Number(el.value))) inspect(o);
      break;
    }
    case "work":
      operate(o);
      closeMenu();
      break;
    case "grant":
      for (let k of keys(D.items)) give(k, 50);
      toast("Supplies delivered");
      break;
    case "skip":
      morning();
      closeMenu();
      break;
    case "jump":
      jump(+t);
      break;
  }
  drain();
}

function showDebug() {
  panel("debug", "F3  /  Yard tools", '<div class="tabs">' + btn("Grant stock", "grant") + btn("Skip day", "skip") + btn("Tier 1", "jump/1") + btn("Tier 2", "jump/2") + btn("Tier 3", "jump/3") + btn("Tier 4", "jump/4") + btn("The Foreman", "wave/leader") + btn("Trigger wave", "wave") + btn("Firebrands", "wave/fire") + '</div>', "F3 while slicing solves the puzzle.");
}

function guidance() {
  let pc = one("computer"),
    pr = s.objects.find(o => spec(o).prints);
  if (ghost && O[ghost.type].cover) return O[ghost.type].name + " • Fire cover within " + O[ghost.type].cover + " tiles";
  if (ghost && O[ghost.type].defense) return O[ghost.type].name + " • " + edgeOf(hover) + " +" + O[ghost.type].defense + " • R rotate";
  if (ghost) return O[ghost.type].name + " • Click to place · R rotate · Esc cancel";
  if (count("junk") >= T.junkLimit && nearby()?.type === "pile") return "Junk full • Use some before gathering more";
  if (s.peace) return "E at the computer for keepsakes • Esc for a new run";
  if (s.run > 1 && !s.gathered) return "Old map, working computer, blank drive • E to gather";
  if (!s.gathered) return "WASD to walk • Hold E to gather the pile on your right";
  if((pc?.broken||pr?.broken)&&count("junk")<(pc?.broken?O.computer:O.printer).repair.junk)return "Gather more junk with E to pay for repairs";
  if (pc?.broken || pr?.broken) return "E at the " + (pc?.broken ? "computer" : "printer") + " • Repair for " + spec(pc?.broken ? pc : pr).repair.junk + " junk";
  if (s.site === "campus" && count("food") <= T.low) return "E at the library • Pudding east of the office";
  if (count("food") <= T.low || count("water") <= T.low) return one("jugs") || one("peaches") ? "Supplies low • Check the office caches" : "Supplies low • Grow food, collect water or move";
  if (pc?.on && one("propane")?.fuel <= T.low && !one("crank")) return "Low propane • Build a crank or pack the wagon";
  if (!pc?.on) return one("crank") ? "No power • E at a hand crank or run cable to a source" :
    "No power • Tab to build a hand crank for "+O.crank.recipe.junk+" junk";
  if (!known("sorter")) return count("thought") < price(O.sorter) ? "Straighten nails at the bench or sleep for Thoughts" : "Research the sorter at the computer";
  if (!s.built.sorter && s.site === "yard") return count(part("sorter")) ? "Tab to place your scrap sorter" : pr?.jobs.length ? "Printing • Stay close or gather more junk" : "E at the printer • Print a sorter kit";
  let room = roomAt({
    x: Math.round(s.player.x),
    y: Math.round(s.player.y)
  });
  if (room) return room.name + " • " + room.cells.length + " tiles";
  if (!s.wagon) {
    let sorter=one("sorter");
    if(sorter?.out)return "Hold E at the sorter • Collect the finished batch";
    if(sorter && !sorter.on)return "No power • Connect the sorter to a live cable";
    if(sorter?.loaded)return "Sorting junk • Gather more while the sorter runs";
    if(sorter?.loose?.junk)return "Load "+(O.sorter.input.junk-sorter.loose.junk)+" more junk to start the sorter";
    if (!known("wagon")) return count("metal") < O.wagon.recipe.metal ? "E to feed the sorter • Collect metal for the wagon" : "Research the wagon at the computer";
    return count(part("wagon")) ? "E at the wagon in the southeast corner" : "Print the wagon kit • Then repair it in the southeast";
  }
  return s.danger.warning ? "Dust to the " + s.danger.warning.edge + " • Fortify before dawn" : "M to pack • " + D.locations[s.site].name;
}

function hud() {
  touchHUD();
  const near=nearby();
  $("details").hidden=!!ghost || !near?.out || !mods(near).length;
  risk();
  let time = Math.floor(hour() * 60),
    fuel = one("propane")?.fuel;
  let data = [["heart", s.health, "Health"], ["food", count("food"), "Food"], ["water", count("water"), "Water"], ["thought", count("thought"), "Thoughts"], ["power", net.used + "/" + net.capacity, "Power used / available"], ["junk", count("junk"), "Junk"]];
  let nightSky=hour()<T.dawn||hour()>=T.night;
  let html = '<span class="clock"><canvas data-sprite="'+(nightSky?'moon':'sun')+'" width="20" height="18" style="width:28px;height:26px"></canvas><i>DAY ' + s.day + '</i> ' + String(Math.floor(time / 60)).padStart(2, "0") + ":" + String(time % 60).padStart(2, "0") + '</span>' + data.map(([k, n, l]) => '<span title="' + l + '" class="' + (n <= T.low && ["food", "water", "heart"].includes(k) ? "bad" : "") + '"><canvas data-sprite="' + k + '" width="20" height="18" style="width:32px;height:30px;margin:-4px -6px -1px"></canvas>' + n + '</span>').join("") + (fuel != null ? '<span class="fuel ' + (fuel <= T.low ? "bad" : "") + '">Propane ' + fuel + 'd</span>' : "");
  if (html !== lastHud) {
    $("stats").innerHTML = lastHud = html;
    icons($("stats"));
  }
  let hint = '<b>◆</b> ' + (touchMode?touchHint(guidance()):guidance());
  if (hint !== lastHint) $("hint").innerHTML = lastHint = hint;
  const label=$("pickup"),floating=effects.findLast(f=>f.text);
  label.hidden=!floating||!!ghost;
  if(!label.hidden){
    const f=floating, age=f.age/T.popup;
    let x=(f.x+cam.x)*zoom, y=(f.y+cam.y-f.h*8-10)*zoom;
    const [pxX,pxY]=px(s.player);
    const playerY=(pxY+cam.y)*zoom;
    if(Math.abs(x-(pxX+cam.x)*zoom)<155&&y>playerY-12*zoom&&y<playerY+70){
      const below=(f.y+cam.y+f.h*8+11)*zoom+48;
      y=f.y>pxY&&below<innerHeight-88 ? below : playerY-17*zoom;
    }
    if (gathering) y=Math.min(y,playerY-22*zoom);
    const msg=(f.big?"✓  ":"")+f.text;
    if(label.textContent!==msg)label.textContent=msg;
    label.style.top=clamp(y-(reduced.matches?0:T.rise*zoom*age),120,innerHeight-80)+"px";
    label.style.left=clamp(x,160,innerWidth-160)+"px";
    label.style.opacity=String(Math.min(1,(1-age)*5));
  }
  let o=ghost||floating||gathering?null:nearby(),prompt="";
  if(o){
    let d=spec(o),action=o.wreck?"Rebuild ":o.broken?"Fix ":o.left?"Gather ":o.out?"Collect ":"";
    let detail=o.left?o.left+" left":o.out?o.out+" ready":"";
    if(o.elapsed&&!o.out&&(o.loaded||!keys(d.input).length))detail=d.power&&!o.on?"No power":Math.floor(o.elapsed/cycleTime(o)*100)+"%";
    if(o.type==="hopper")detail=o.loaded+" / "+hopper(o,"junk").capacity+" junk"+(o.on?"":" • No power");
    if(o.type==="sorter"&&!o.on&&!o.broken)detail="No power";
    if(o.jobs.length)detail=o.on?Math.ceil(o.jobs[0].remaining)+"s":"No power";
    let room=roomAt(o);
    if(o.upgrading)detail="Building • "+Math.ceil(o.upgrading.left)+"s";
    if(o.type==="bank") detail=richBank(o)?"Unlimited • "+holdTime(o)+"s":"Picked clean";
    if(o.type==="bed") detail=activeBed(o)?"Active • +"+T.bedBonus+" Thoughts":"Inactive • Needs an enclosed room";
    if(room&&!detail)detail=room.name;
    if(o.type==="bench") detail="Straighten nails • "+Math.ceil(holdTime(o)-(s.nails?.time||0))+"s";
    prompt=(nextPiece(o)||o.type==="bench"?'Hold ':'')+ (touchMode?'':'<kbd>E</kbd> ')+action+d.name+(detail?'<small>'+detail+'</small>':'');
  }
  if(prompt!==lastPrompt)$("prompt").innerHTML=lastPrompt=prompt;
  if(o){
    let [x,y]=px(o);
    y=Math.min(y,px(s.player)[1]);
    $("prompt").style.left=clamp((x+cam.x)*zoom,166,innerWidth-166)+"px";
    $("prompt").style.top=clamp((y+cam.y-20)*zoom-44,77,innerHeight-110)+"px";
  }
}

function pointer(e) {
  hover = {
    x: Math.floor((e.clientX / zoom - cam.x) / 16),
    y: Math.floor((e.clientY / zoom - cam.y) / 16)
  };
}
world.onpointermove = e=>e.pointerType==="touch"||stroke===e.pointerId?moveTouch(e):pointer(e);
world.addEventListener("pointerup",e=>{
  if(e.pointerType==="mouse" && e.pointerId===stroke && ghost?.type==="belt")confirmPlacement();
});
for (const event of ["pointerup","pointercancel"]) window.addEventListener(event, e=>{
  if (gathering?.pointer===e.pointerId) gathering=null;
});
world.oncontextmenu = e => e.preventDefault();
world.onpointerdown = e => {
  if (nightfall || menu || leaving || scene !== "play" || s.danger.battle) return;
  if((e.pointerType==="touch" || ghost?.type==="belt" && e.button===0) && startTouch(e))return;
  pointer(e);
  let {
      x,
      y
    } = hover,
    o = get(x, y) || get(x, y, "power") || get(x, y, "water") || get(x, y, "floor");
  if (e.button === 2) {
    if (ghost) ghost = null;else moveBuild(o);
    return;
  }
  if (ghost) {
    if (place(ghost.type, x, y, ghost.r, ghost.id)) {
      $("notice").textContent="";
      if (ghost.id || !(O[ghost.type].line || O[ghost.type].bundle) || !has(recipe(ghost.type))) ghost = null;
    } else {
      const d=O[ghost.type];
      toast(d.outdoor?"Needs an empty outdoor floor":d.indoor?"Needs an empty space inside a room":"Blocked • Try another tile");
    }
  } else if (o && dist({x,y}, s.player) <= T.reach) {
    use(o);
    if (gathering) gathering.pointer=e.pointerId;
  }
};
document.addEventListener("pointerdown",clearResult,true);
document.addEventListener("keydown",clearResult,true);
document.addEventListener("pointerdown", wake, {
  capture: true
});
document.addEventListener("click", e => {
  let b = e.target.closest("button");
  if(touchMode && e.target.closest("#dock,#placement") && e.detail) return;
  if (b && !b.disabled && b.dataset.act) act(b.dataset.act);
  const stat=e.target.closest("#stats [title]");
  if(stat)toast(stat.title+" • "+stat.textContent);
});
window.onblur = () => { pressed = {}; gathering = null; };
window.onkeyup = e => {
  const k = e.key.toLowerCase();
  delete pressed[k];
  if (k === "e") gathering = null;
};
window.onkeydown = e => {
  let k = e.key.toLowerCase();
  if (nightfall) {
    e.preventDefault();
    wakeAtDawn();
    return;
  }
  if(menu==="puzzle" && (/^[1-6]$/.test(k)||k.startsWith("arrow")||drag?.keyboard&&k==="enter")){
    e.preventDefault();
    keySlice(k);
    return;
  }
  if(menu && (k==="arrowdown"||k==="arrowup") && !e.target.matches("input,textarea") && menu!=="load"){
    const targets=[...$("panel").querySelectorAll("button:enabled,input:enabled,textarea")].filter(b=>b.getClientRects().length);
    if(targets.length){
      e.preventDefault();
      const current=targets.indexOf(e.target);
      targets[(current+(k==="arrowdown"?1:-1)+targets.length)%targets.length].focus();
      return;
    }
  }
  if (menu && k==="tab" && (e.shiftKey || menu!=="build")) return;
  if (menu && e.target.tagName==="BUTTON" && ["enter"," "].includes(k)) return;
  if (menu === "load" && (k.startsWith("arrow") || k === "enter")) {
    e.preventDefault();
    const el = $("body").querySelector("input:focus") || $("body").querySelector("input:enabled");
    if (!el) return;
    if (k === "enter") {
      if (!e.repeat) act("load/" + el.dataset.resource);
    } else {
      if (k === "arrowup") el.value = el.max;
      if (k === "arrowdown") el.value = el.min;
      if (k === "arrowleft") el.stepDown();
      if (k === "arrowright") el.stepUp();
      el.oninput();
    }
    return;
  }
  if (k !== "escape" && ["TEXTAREA", "INPUT"].includes(e.target.tagName)) return;
  if (["tab", "arrowleft", "arrowright", "arrowup", "arrowdown", "f3", " "].includes(k)) e.preventDefault();
  wake();
  if (e.repeat) return;
  if (scene === "title") {
    if (k === "escape") closeMenu();
    if (k === "enter" && !menu) act(load() ? "continue" : "new");
    return;
  }
  if (s.danger.battle) {
    if (menu === "report" && ["escape", "enter"].includes(k)) act("report");
    return;
  }
  if (leaving) {
    if (k === "escape") depart(false);
    return;
  }
  if (k === "f3" && debug) {
    if (puzzle) {
      solvePuzzle();
      checkPuzzle();
    } else if (menu === "debug") closeMenu();else showDebug();
    return;
  }
  if (k === "escape") {
    if (menu) closeMenu();else if (ghost) ghost = null;else pause();
    return;
  }
  if (ghost && !menu && k==="enter")return confirmPlacement();
  if (ghost && !menu && k.startsWith("arrow")) {
    hover.x+=Number(k==="arrowright")-Number(k==="arrowleft");
    hover.y+=Number(k==="arrowdown")-Number(k==="arrowup");
    return;
  }
  if (k === "r") {
    rotate();
    return;
  }
  let tab = {
    tab: "build",
    j: "journal",
    m: "map"
  }[k];
  if (tab && menu === tab) {
    closeMenu();
    return;
  }
  if (menu) return;
  if(k==="v" && !ghost)return moveBuild(nearby());
  if(k==="i" && !ghost && nearby()?.out)return inspect(nearby());
  if (tab) {
    ghost = null;
    act(tab);
  } else if (k === "e" && !ghost) {
    const o = nearby();
    use(o);
  } else if (["a", "s", "d", "w", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) pressed[k] = true;
};
