"use strict";
const D = DATA,
  O = D.objects,
  T = TUNING,
  entries = Object.entries,
  keys = Object.keys,
  clamp = (n, min, max) => Math.max(min, Math.min(max, n)),
  key = (x, y) => x + "," + y,
  dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]],
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
let s,
  net,
  events = [],
  gathering = null,
  puzzle = null;

function rand(stream="rng") {
  s[stream] = Math.imul(s[stream]??(s.rng ^ 0x9e3779b9), 1664525) + 1013904223 >>> 0;
  return s[stream] / 4294967296;
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function emit(type, text = '', at, moved = false) {
  events.push({
    type,
    text,
    moved,
    at: at && {
      x: at.x,
      y: at.y,
      id: at.id
    }
  });
}

function log(id, text = D.journal[id]) {
  if (!s.logs.some(l => l.id === id)) s.logs.unshift({
    id,
    day: s.day,
    text
  });
}

function find(id) {
  return s.objects.find(o => o.id === id);
}

function one(type) {
  return s.objects.find(o => o.type === type);
}

function spec(o) {
  return O[o.type];
}

function count(k) {
  return s.bag[k] || 0;
}

function give(k, n = 1) {
  if (typeof k === 'object') {
    for (let [i, v] of entries(k)) give(i, v);
    return;
  }
  s.bag[k] = count(k) + n;
}

function has(cost) {
  return entries(cost).every(([k, n]) => count(k) >= n);
}

function spend(cost) {
  if (!has(cost)) return false;
  for (let [k, n] of entries(cost)) give(k, -n);
  s.spent += cost.thought || 0;
  return true;
}

function create(type, x, y, extra = {}) {
  let o = {
    id: "o" + ++s.uid,
    type,
    x,
    y,
    r: 0,
    ...(type === "sorter" ? {level:0, sorted:{}, misses:{}} : {}),
    loaded: 0,
    out: 0,
    elapsed: 0,
    jobs: [],
    ...extra
  };
  s.objects.push(o);
  return o;
}

function fresh() {
  s = {
    hideUnlocked: false,
    peace: false,
    style: {},
    danger: calm(),
    translated: {},
    reading: null,
    diet: 0,
    visited: {
      yard: true
    },
    previous: {},
    sites: {},
    wagon: false,
    rack: false,
    save_version: 9,
    tools:{},
    plans:{},
    discoveries:{},
    rng: T.seed,
    uid: 0,
    run: 1,
    day: 1,
    time: 0,
    site: "yard",
    player: {
      x: 13,
      y: 10
    },
    bag: {
      ...T.start
    },
    health: T.health,
    objects: [],
    logs: [],
    known: {},
    unlocked: {},
    upgrades: {},
    built: {},
    spent: 0,
    gathered: 0
  };
  events = [];
  puzzle = null;
  populate();
}

// Coordinates with a third field give relative shares of the local junk budget.
function sitePiles(id) {
  const loc = D.locations[id], prior = s.sites[id];
  if (prior) {
    // Old maps recorded all caches as numbers. New maps identify each pile by its total.
    const saved = entries(prior).filter(([,v]) => v && typeof v === "object");
    if (saved.length) return saved.map(([pos,v]) => [...pos.split(",").map(Number),v.total,v.left,...(v.spill?[true]:[])]);
    const old = loc.legacyPiles || loc.piles;
    return old.filter(([x,y]) => prior[key(x,y)]).map(([x,y]) =>
      [x,y,T.pile,prior[key(x,y)]*T.yield]);
  }
  if (loc.junk == null) return loc.piles.map(([x,y]) => [x,y,T.pile,T.pile]);
  const shares = loc.piles.reduce((sum,p) => sum+p[2],0);
  let cumulative = 0, assigned = 0;
  return loc.piles.map(([x,y,weight]) => {
    cumulative += weight;
    const n = Math.round(loc.junk*cumulative/shares) - assigned;
    assigned += n;
    return [x,y,n,n];
  }).filter(p => p[2] > 0);
}

function richBank(o) {
  return o.type==="bank" && s.day-s.arrived < D.locations[s.site].richDays;
}

function addBanks() {
  for (const [x,y] of D.locations[s.site].banks||[]) {
    // Never replace existing construction in a migrated world.
    if (!s.objects.some(o=>tiles(o).some(([u,v])=>u===x && v===y))) create("bank",x,y);
  }
}

// Keep every currently accessible walking tile connected, even for a player
// who built a narrow corridor along a bank.
function accessible(blocked) {
  const queue=[[Math.round(s.player.x),Math.round(s.player.y)]];
  const open=new Set([key(...queue[0])]);
  for (const [x,y] of queue) for(const [dx,dy] of dirs) {
    const a=x+dx,b=y+dy,k=key(a,b);
    if (inside(a,b) && !blocked.has(k) && !open.has(k)) {
      open.add(k);
      queue.push([a,b]);
    }
  }
  return open;
}

function slideScrap() {
  const loc=D.locations[s.site];
  if (!loc.banks) return;
  const existing=s.objects.filter(o=>o.spill);
  let left=Math.min(loc.nightly,loc.spillCap-existing.reduce((n,o)=>n+o.left,0));
  if (left<=0) return;
  const occupied=new Set(),blocked=new Set();
  for (const o of s.objects) for(const xy of tiles(o)) {
    occupied.add(key(...xy));
    if(layer(o)==="solid" && !spec(o).door) blocked.add(key(...xy));
  }
  let open=accessible(blocked);
  const guarded=s.objects.filter(o=>o.spill || o.type==="bank" || o.type==="pile")
    .filter(o=>dirs.some(([dx,dy])=>open.has(key(o.x+dx,o.y+dy))));
  for (let depth=0;depth<6;depth++) for (const dy of [0,-1,1,-2,2,-3,3,-4,4]) {
    for (const edge of [loc.banks[0][0],loc.banks.at(-1)[0]]) {
      if (!left) return;
      const x=edge+(edge===2?depth:-depth),y=10+dy,k=key(x,y);
      if (y===10 || !open.has(k) || occupied.has(k) || dist({x,y},s.player)<1.5 || net.room.has(k)) continue;
      blocked.add(k);
      const after=accessible(blocked);
      if (after.size!==open.size-1 || guarded.some(o=>!dirs.some(([a,b])=>after.has(key(o.x+a,o.y+b))))) {
        blocked.delete(k);
        continue;
      }
      open=after;
      const n=Math.min(T.spillSize,left);
      guarded.push(create("pile",x,y,{spill:true,total:n,left:n}));
      left-=n;
    }
  }
}

function populate(carry) {
  gathering = null;
  let loc = D.locations[s.site];
  s.objects = [];
  s.player = {
    x: 13,
    y: 10
  };
  for (let [x,y,total,left,spill] of sitePiles(s.site)) create("pile", x, y, {left,total,spill});
  for (let [type, x, y] of loc.extras || []) create(type, x, y, O[type].stock ? {
    left: type === "pudding" ? T.pudding : T.cache
  } : {});
  if (s.site==="yard" && !carry) create("bench",8,9);
  create("cot", 10, 7);
  create("computer", 12, 7, {
    broken: !carry
  });
  create(carry || "printer", 14, 7, {
    broken: !carry
  });
  if (s.site === "yard" && !carry) create("propane", 16, 6, {
    fuel: T.fuel
  });else create("crank", 16, 6, {
    timer: T.crank
  });
  for (let x = 12; x <= 16; x++) create("cable", x, 6);
  if (s.site !== "campus") create("peaches", 9, 8, {
    left: T.cache
  });
  create("jugs", 17, 8, {
    left: T.cache
  });
  create("stock", 7, 7, {
    left: T.cache
  });
  create("wagon", 20, 16, {
    broken: !s.wagon
  });
  if (s.rack) create("rack", 22, 16);
  if (s.sites[s.site]) {
    let prior = s.sites[s.site];
    s.objects = s.objects.filter(o => {
      if (!o.left || o.type === "pile") return true;
      o.drawn=s.partialCaches?.[s.site]?.[key(o.x,o.y)]||0;
      return o.left = prior[key(o.x,o.y)] || 0;
    });
  }
  if (s.peace) {
    log("ending" + s.site, D.endings[s.site]);
    if (s.site === "plant") s.objects = s.objects.filter(o => o.type !== "salvage" || o.x < 10);
  }
  s.arrived=s.day;
  addBanks();
  log("entry" + s.site, loc.intro);
  connect();
}
// Build a clean world first and selectively bring knowledge forward.

function resetRun() {
  let {
      spent,
      hideUnlocked,
      upgrades,
      run,
      visited,
      previous
    } = s,
    working = !one("computer")?.broken;
  fresh();
  s.hideUnlocked = !!hideUnlocked;
  s.run = run + 1;
  s.previous = {
    ...previous,
    ...visited
  };
  s.upgrades = upgrades;
  for (let id of keys(upgrades)) s.unlocked[id] = true;
  if (working) one("computer").broken = false;
  give("thought", Math.floor(spent * T.refund));
  connect();
  log("again", "Got knocked out. The computer made it. The external drive didn’t. A suspicious number of good ideas survived.");
  emit("dawn", "Run " + s.run + " • " + count("thought") + " Thoughts returned");
}

function capacity() {
  return T.slots + (s.rack ? T.rackSlots : 0);
}

function usedSlots(pack) {
  return Object.values(pack).reduce((n, v) => n + Math.ceil(v / T.stack), 0);
}

function travelCost(site) {
  return s.peace ? 0 : D.locations[site].days * T.ration;
}

function canTravel(site, printer, pack) {
  let fare = travelCost(site);
  return s.wagon && site !== s.site && !one("computer").broken && printer && spec(printer).prints && !printer.broken && has({
    food: fare,
    water: fare
  }) && usedSlots(pack) <= capacity() && entries(pack).every(([k, n]) => k !== "thought" && Number.isInteger(n) && n >= 0 && n <= count(k) - (["food", "water"].includes(k) ? fare : 0));
}

function relocate(site, pid, pack) {
  let pr = find(pid);
  if (!canTravel(site, pr, pack)) return false;
  s.partialCaches ||= {};
  s.partialCaches[s.site]=Object.fromEntries(s.objects.filter(o=>o.left && o.drawn).map(o=>[key(o.x,o.y),o.drawn]));
  s.sites[s.site] = Object.fromEntries(s.objects.filter(o => o.left).map(o => [key(o.x, o.y), o.type === "pile" ? {left:o.left,total:o.total,spill:o.spill} : o.left]));
  s.bag = {
    ...pack,
    thought: count("thought")
  };
  s.site = site;
  s.danger = calm();
  s.visited[site] = true;
  s.day += D.locations[site].days;
  s.time = 0;
  log("move", "I left the key under the mat. I even left the mat.");
  populate(pr.type);
  emit("dawn", D.locations[site].name + " • " + (s.peace ? D.endings[site] : D.locations[site].intro));
  return true;
}
// An open area touching a map edge is outdoors. Doors count as walls here.

function flood() {
  let {
      w,
      h
    } = D.locations[s.site],
    seen = new Set();
  net.rooms = [];
  net.room = new Map();
  net.limit = T.hopper;
  function blocked(x, y) {
    let b = get(x, y);
    return b && spec(b).wall && !b.wreck;
  }
  for (let X = 0; X < w; X++) for (let Y = 0; Y < h; Y++) {
    if (seen.has(key(X, Y)) || blocked(X, Y)) continue;
    let q = [[X, Y]],
      cells = [],
      contents = new Set(),
      outer = false,
      border = new Set();
    seen.add(key(X, Y));
    for (let [x, y] of q) {
      if (!x || !y || x === w - 1 || y === h - 1) outer = true;
      cells.push(key(x, y));
      let b = get(x, y);
      if (b && !b.broken) contents.add(b);
      for (let [a, d] of dirs) {
        let u = x + a,
          v = y + d,
          k = key(u, v);
        if (u < 0 || u >= w || v < 0 || v >= h || seen.has(k)) continue;
        if (blocked(u, v)) {
          border.add(k);
          continue;
        }
        seen.add(k);
        q.push([u, v]);
      }
    }
    if (outer) continue;
    let items = [...contents],
      printers = items.filter(o => spec(o).prints).length,
      hasType = t => items.some(o => o.type === t);
    let names = [items.some(o => spec(o).bed) && "Bedroom", printers && "Tech bay", hasType("hydro") && "Hydroponics", hasType("storage") && "Storehouse", hasType("utility") && "Utility"].filter(Boolean);
    let room = {
      name: names.join(" + ") || "Room",
      cells,
      border,
      items,
      printers,
      utility: hasType("utility")
    };
    if (hasType("storage")) net.limit += T.storage;
    net.rooms.push(room);
    for (let k of cells) net.room.set(k, room);
  }
}

function roomAt(o) {
  return net.room.get(key(o.x, o.y));
}

function activeBed(o) {
  return o?.type === "bed" && !o.broken && !!roomAt(o);
}

function ideas(bed) {
  return Math.max(0, T.thoughts - (s.diet >= T.fatigue ? T.penalty : 0) + (activeBed(bed) ? T.bedBonus : 0));
}

function fitsClimate(o) {
  let d = spec(o);
  return (!d.indoor || roomAt(o)) && (!d.outdoor || !roomAt(o)) && !(o.type === "garden" && s.site === "river" && s.day % T.season === 0);
}

function canPrint(o, d) {
  return spec(o).prints === d.printer || d.printer === "pla" && !!spec(o).prints;
}

function size(o) {
  let [w, h] = spec(o).footprint;
  return o.r % 2 ? [h, w] : [w, h];
}

function tiles(o) {
  let [w, h] = size(o),
    a = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) a.push([o.x + i, o.y + j]);
  return a;
}

function inside(x, y) {
  let l = D.locations[s.site];
  return !(s.site === "river" && x >= 26) && !(s.site === "plant" && x >= 22 && y < 7) && x >= 2 && y >= 3 && x < l.w - 2 && y < l.h - 2 && !(x >= 8 && x <= 16 && y <= 5) && !["8,7", "8,8", "17,6", "16,7"].includes(key(x, y));
}

function hour() {
  return (T.dawn + s.time / T.day * 24) % 24;
}

function supply(o) {
  if (o.broken || o.type === "propane" && o.fuel <= 0 || o.type === "crank" && !o.timer) return 0;
  let sun = o.type === "solar" || o.type === "lens";
  if (sun && (hour() < T.dawn || hour() >= T.night)) return 0;
  return (spec(o).supply || 0) * (s.site === "river" && sun ? T.cold : 1);
}

function layer(o) {
  return spec(o).floor ? "floor" : spec(o).line || "solid";
}

function get(x, y, l = "solid") {
  return net[l].get(key(x, y));
}
// Visit each utility component separately. A room extends service to its contents.

function connect() {
  net = {
    belts:[],
    feeds: new Map(),
    floor: new Map(),
    solid: new Map(),
    power: new Map(),
    water: new Map(),
    capacity: 0,
    used: 0
  };
  for (let o of s.objects) {
    if(o.type==="belt"&&!o.broken)net.belts.push(o);
    o.on = false;
    o.wet = false;
    for (let p of tiles(o)) net[layer(o)].set(key(...p), o);
  }
  for(const belt of net.belts)delete belt.inlet;
  for(const belt of net.belts){
    const dest=beltNeighbor(belt);
    if(dest?.type==="belt")dest.inlet=belt.r;
  }
  flood();
  for (let kind of ["power", "water"]) {
    let seen = new Set();
    for (let src of s.objects) {
      if (seen.has(src.id) || src.broken || !(kind === "power" ? supply(src) : spec(src).waterSource)) continue;
      let queue = [src],
        sinks = new Set(),
        component = new Set(),
        available = 0;
      for (let o of queue) {
        if (seen.has(o.id)) continue;
        seen.add(o.id);
        component.add(o.id);
        if (kind === "power") available += supply(o);
        for (let [x, y] of tiles(o)) for (let [dx, dy] of [[0, 0], ...dirs]) {
          let a = get(x + dx, y + dy, kind),
            b = get(x + dx, y + dy);
          if (a && !seen.has(a.id)) queue.push(a);
          if (b && !b.broken) {
            if(kind==="power" && b.type==="belt"){
              if(!seen.has(b.id))queue.push(b);
              continue;
            }
            if ((kind === "power" ? supply(b) : spec(b).waterSource) && !seen.has(b.id)) queue.push(b);else sinks.add(b);
          }
        }
      }
      for (let room of net.rooms) {
        if ([...room.cells, ...room.border].some(k => {
          let wire = net[kind].get(k);
          return wire && component.has(wire.id);
        }) || room.items.includes(src)) for (let item of room.items) sinks.add(item);
      }
      net.capacity += available;
      for (let b of [...sinks].sort((a, b) => Number(b.type === "computer") - Number(a.type === "computer"))) {
        if (kind === "water") {
          if (spec(b).input?.water) {
            b.wet = true;
            let sources = net.feeds.get(b.id) || new Set();
            for (let source of queue) if (spec(source).waterSource) sources.add(source);
            net.feeds.set(b.id, sources);
          }
          continue;
        }
        if(b.type==="belt")continue;
        let load = Math.ceil(spec(b).power * (roomAt(b)?.utility ? T.efficiency : 1));
        if (load && !b.on && load <= available) {
          b.on = true;
          available -= load;
          net.used += load;
        }
      }
      if(kind==="power"){
        const line=net.belts.filter(o=>component.has(o.id));
        const cost=line.length*O.belt.power;
        if(cost<=available){
          net.used+=cost;
          for(const o of line)o.on=true;
        }
      }
    }
  }
}

function move(dx, dy, dt) {
  let p = s.player,
    n = Math.hypot(dx, dy) || 1;
  for (let axis of ["x", "y"]) {
    let q = {
      ...p
    };
    q[axis] += T.speed * dt * (axis === "x" ? dx : dy) / n;
    if ([-1, 1].every(sign => {
      let x = Math.round(q.x + (axis === "x" ? sign * T.radius : 0)),
        y = Math.round(q.y + (axis === "y" ? sign * T.radius : 0));
      return inside(x, y) && (!get(x, y) || spec(get(x, y)).door || get(x,y).type==="belt");
    })) p[axis] = q[axis];
  }
}

function nearby() {
  let best,
    d = T.reach;
  for (let o of s.objects) if (Math.abs(o.x-s.player.x)<=d+1 && Math.abs(o.y-s.player.y)<=d+1 && (o.wreck || layer(o) === "solid" && !spec(o).wall)) for (let [x, y] of tiles(o)) {
    let n = dist({
      x,
      y
    }, s.player);
    if (n < d) {
      d = n;
      best = o;
    }
  }
  return best;
}

function task() {
  if (rand() < T.chance) {
    give("thought");
    emit("toast", "+1 Thought • Had a good one.");
  }
}

// A mixed cache or output batch is a stable sequence. drawn counts individual
// pieces already removed from the current batch, including water used by pipes.
function sourceStock(o) {
  if (!o || o.broken || o.upgrading) return;
  if (richBank(o)) return O.pile.stock;
  if (o.type === "river") return {water:1};
  if (o.left) return spec(o).stock;
  if (o.out) return o.sorted || spec(o).output;
}

function remaining(o) {
  const stock = sourceStock(o);
  if (!stock) return 0;
  const batches = o.sorted ? 1 : o.left || o.out || 1;
  return Object.values(stock).reduce((a,b)=>a+b,0)*batches - (o.drawn||0);
}

function nextPiece(o) {
  let index=o?.drawn||0;
  for (const [k,n] of entries(sourceStock(o)||{})) {
    if (index<n) return k;
    index-=n;
  }
}

function takePiece(o,k) {
  if (o.type==="river" || richBank(o)) return;
  if (o.sorted) {
    if (!--o.sorted[k]) delete o.sorted[k];
    if (!keys(o.sorted).length) o.out=0;
  } else {
    o.drawn=(o.drawn||0)+1;
    if (!nextPiece(o)) {
      o.drawn=0;
      if (o.left) o.left--;
      else o.out--;
    }
  }
}

function workNails(dt) {
  const job=s.nails ||= {time:0,stage:"first"};
  const beat=Math.floor(job.time/T.nails.tap);
  job.time+=dt;
  if (beat!==Math.floor(job.time/T.nails.tap)) emit("tap");
  if (job.time+1e-8<T.nails[job.stage]) return;
  give("thought");
  emit("toast",D.nailRemarks[job.stage]);
  job.time=0;
  job.stage=({first:"second",second:"third"})[job.stage]||"repeat";
}

function beginGather(o) {
  if (o?.type==="bench" && !o.broken) {
    gathering={pile:o};
    return;
  }
  gathering = nextPiece(o) ? {pile:o, total:Math.max(o.total||0,remaining(o))} : null;
}

function holdTime(o) {
  if (o.type==="bench") return T.nails[s.nails?.stage||"first"];
  return (richBank(o) ? T.hold.bank : T.hold[nextPiece(o)])*(O[s.tools.speed]?.timeFactor||1);
}

function continueGather(dt) {
  if (!gathering) return;
  const o = gathering.pile, k=nextPiece(o);
  if ((!k && o.type!=="bench") || !tiles(o).some(([x,y])=>dist({x,y},s.player)<=T.reach) ||
      k==="junk" && count(k)>=T.junkLimit) {
    gathering=null;
    return;
  }
  if (o.type==="bench") return workNails(dt);
  const time=holdTime(o);
  o.held=(o.held||0)+dt;
  if (o.held+1e-8 < time) return;
  o.held=Math.max(0,o.held-time);
  gather(o);
  if (!nextPiece(o) || k==="junk" && count(k)>=T.junkLimit) {
    o.held=0;
    gathering=null;
  }
}

// Plans are shared across a run. The paid job and installed hardware belong
// to a single object, so moving it within a yard preserves both identity and parts.
function modFactor(o,field){
  if(o.installed) for(const id in o.installed){
    const factor=D.modifications[id][field];
    if(factor)return factor;
  }
  return 1;
}
function cycleTime(o){return spec(o).seconds*modFactor(o,"timeFactor")}
function outputLimit(o){return net.limit*modFactor(o,"bufferFactor")}
function queueLimit(o){return T.queue*modFactor(o,"bufferFactor")}
function mods(o){
  return entries(D.modifications).filter(([,m])=>m.device===o.type);
}
function eligible(o,id){
  const m=D.modifications[id];
  return m && m.device===o.type && !o.broken && !o.upgrading && !o.installed?.[id] &&
    (!m.requires || o.installed?.[m.requires]);
}
function learnMod(o,id){
  const m=D.modifications[id];
  if(!eligible(o,id)||s.plans[id]||!spend({thought:m.thought}))return false;
  s.plans[id]=true;
  return true;
}
function startMod(o,id){
  const m=D.modifications[id];
  if(!eligible(o,id)||!s.plans[id]||!spend(m.recipe))return false;
  o.upgrading={id,left:Math.max(T.minimumBuild,m.seconds)};
  connect();
  return true;
}
function buildTime(id){
  return Math.max(T.minimumBuild,D.modifications[id].seconds);
}
function advanceMods(dt){
  let changed=false;
  for(const o of s.objects)if(o.upgrading){
    const job=o.upgrading;
    job.left-=dt;
    if(job.left>1e-8)continue;
    const m=D.modifications[job.id];
    (o.installed||={})[job.id]=true;
    if(m.level)o.level=m.level;
    delete o.upgrading;
    changed=true;
    emit("unlock",m.name+" fitted!",o);
  }
  if(changed)connect();
}

function firstJob(o) {
  if (s.discoveries[o.type]) return;
  s.discoveries[o.type]=true;
  give("thought",T.firstJob);
  emit("toast",spec(o).name+" worked • +"+T.firstJob+" Thoughts");
}

function toolReady(type){
  const d=O[type],worn=s.tools[d.tool];
  return known(type) && (d.requires.length ? d.requires.includes(worn) : !worn);
}

function equip(type){
  const d=O[type];
  if(!d.tool || !s.known[type] || !toolReady(type) || !spend(recipe(type)))return false;
  s.tools[d.tool]=type;
  emit("unlock",d.name+" equipped");
  return true;
}

function bonusFind(o){
  if(o.type!=="pile" || rand("findSeed") >= (O[s.tools.luck]?.findChance??T.baseFind))return;
  const found=weightedPick(T.sorting.weights,"findSeed");
  give(found);
  emit("lucky","★ Found +1 "+D.items[found],o);
}
function gather(o) {
  const k=nextPiece(o);
  if (!k || k==="junk" && count(k)>=T.junkLimit) return false;
  const cache=!!o.left;
  if (o.out && spec(o).output) firstJob(o);
  takePiece(o,k);
  give(k);
  s.gathered++;
  emit("clank","+1 "+D.items[k],o);
  if (o.type==="pile" || richBank(o)) {
    bonusFind(o);
    s.junkPieces=(s.junkPieces||0)+1;
    if (s.junkPieces%T.yield===0) task();
  } else if (cache ? !o.drawn : !o.out && o.type!=="river") task();
  if (cache && !o.left) {
    s.objects.splice(s.objects.indexOf(o),1);
    connect();
  }
  return true;
}

function regionOK(type) {
  let d = O[type];
  return (!d.manual || s.translated.manual) && (!d.region || d.region === s.site);
}

function price(d) {
  return Math.max(1, d.unlock.cost - (s.upgrades.discount ? T.discount : 0));
}

function researchGroup(t) {
  if (known(t)) return 2;
  return regionOK(t) && O[t].unlock.requires.every(known) ? 0 : 1;
}

function research(type) {
  let d = O[type];
  if (!regionOK(type) || !one("computer")?.on || s.unlocked[type] || !d.unlock || !d.unlock.requires.every(k => s.unlocked[k]) || !spend({
    thought: price(d)
  })) return false;
  s.unlocked[type] = true;
  log("unlock");
  emit("unlock", d.name + " unlocked");
  return true;
}

function known(type) {
  return !O[type].unlock || !!s.unlocked[type];
}

function part(type) {
  return "kit_" + type;
}

function materials(type) {
  let d = O[type];
  return T[d.parts] || d.parts || {};
}

function recipe(type) {
  let d = O[type];
  if (d.decor) return {
    thought: D.keepsakes[type].cost
  };
  return count(part(type)) && !d.parts ? {
    [part(type)]: 1
  } : {
    ...d.recipe,
    ...(d.parts ? {
      [part(type)]: 1
    } : {})
  };
}

function printTime(type, bonus = false) {
  return (T.print * Math.max(1, O[type].tier) + (s.upgrades.auto ? 0 : T.prep)) / (s.upgrades.cpu ? T.boost : 1) / (bonus && s.upgrades.precision ? T.boost : 1);
}

function queuePrint(o, type, bonus = false) {
  let d = O[type];
  if (!o?.on || o.upgrading || !d.printer || !canPrint(o, d) || !known(type) || o.jobs.length >= queueLimit(o) || !spend(materials(type))) return false;
  let seconds = printTime(type, bonus)*modFactor(o,"timeFactor");
  o.jobs.push({
    type,
    seconds,
    remaining: seconds
  });
  emit("print", "Printing " + d.name, o);
  return true;
}

function testPlace(o, moving = false) {
  let d = spec(o);
  if (d.tool) return false;
  if (d.decor && !s.peace) return false;
  if (!moving && !has(recipe(o.type))) return false;
  return tiles(o).every(([x, y]) => inside(x, y) && (o.type !== "turbine" || s.site === "river" && x >= 24) && (!d.outdoor || get(x, y, "floor")?.type === "floor" && !net.room.has(key(x, y))) && (!d.indoor || net.room.has(key(x, y))) && (!d.floor || !get(x, y)) && (o.type !== "rack" || s.wagon && !s.rack && dist({
    x,
    y
  }, one("wagon")) <= 2) && (!get(x, y, layer(o)) || get(x, y, layer(o)).id === o.id) && (layer(o) !== "solid" || Math.round(s.player.x) !== x || Math.round(s.player.y) !== y));
}

function place(type, x, y, r = 0, id) {
  let prev = find(id),
    obj = {
      type,
      x,
      y,
      r,
      id
    };
  if (prev?.upgrading || !known(type) || !testPlace(obj, !!prev) || !prev && O[type].tier && !s.known[type]) return false;
  if (prev) Object.assign(prev, {
    x,
    y,
    r
  });else {
    let cost = recipe(type);
    if (!spend(cost)) return false;
    if (O[type].batch && !cost[part(type)]) give(part(type), O[type].batch - 1);
    prev = create(type, x, y, {
      r
    });
    s.built[type] = (s.built[type] || 0) + 1;
    if (O[type].module) s.upgrades[type] = true;
    if (type === "rack") s.rack = true;
    if (O[type].tier) log("machine");
    if (s.built[type] % T.milestone === 0) {
      give("thought", T.reward);
      emit("toast", "Built " + s.built[type] + " × " + O[type].name + " • +" + T.reward + " Thoughts");
    }
  }
  connect();
  emit("place", "", prev, !!id);
  return prev;
}

function repair(o) {
  if (o.wreck) {
    if (!spend({
      junk: T.rebuild
    })) return false;
    o.wreck = o.broken = false;
    connect();
    emit("place", "Rebuilt", o);
    return true;
  }
  if (o.type === "wagon") {
    if (!known("wagon") || !s.known.wagon || !spend(recipe("wagon"))) return false;
    s.wagon = true;
    o.broken = false;
    emit("unlock", "Roadworthy • M to pack", o);
    return true;
  }
  if (!o.broken || !s.known[o.type] || !spend(spec(o).repair)) return false;
  o.broken = false;
  connect();
  log("fix");
  emit("unlock", spec(o).name + " online", o);
  return true;
}

function drawWater(o) {
  for (let source of net.feeds.get(o.id) || []) {
    if (source.upgrading) continue;
    if (source.type === "river") return true;
    if (source.out) {
      firstJob(source);
      source.drawn = (source.drawn || 0) + 1;
      if (source.drawn >= spec(source).output.water) {
        source.out--;
        source.drawn = 0;
      }
      return true;
    }
  }
  return false;
}

// Complete batches stay in loaded, loose ingredients wait for the rest.
function hopper(o, k) {
  const per = spec(o).input[k], stored = o.loaded * per + (o.loose?.[k] || 0);
  // The basic sorter and bulk feeder specify individual units. Shelves
  // still grant additional batches. Never trim an overfilled legacy save.
  const capacity=(spec(o).capacity??T.hopper*per)+(net.limit-T.hopper)*per;
  return {stored, capacity, max: Math.max(0, Math.min(count(k), capacity - stored))};
}

function loadUnits(o, k, n) {
  if (o.upgrading)return false;
  const input = spec(o).input;
  if (!Object.hasOwn(input, k) || !Number.isInteger(n) || n < 1 || n > hopper(o,k).max) return false;
  if (!spend({[k]:n})) return false;
  insertUnits(o,k,n);
  emit("tick", "Loaded", o);
  return true;
}

function insertUnits(o,k,n){
  const input=spec(o).input;
  const loose = o.loose ||= {};
  loose[k] = (loose[k] || 0) + n;
  const batches = Math.min(...entries(input).map(([id, per]) => Math.floor((loose[id] || 0) / per)));
  if (batches) {
    o.loaded += batches;
    for (const [id, per] of entries(input)) loose[id] -= batches * per;
  }
}

// Clockwise from east, matching R and the arrow stamped on each tile.
const directions=[[1,0],[0,1],[-1,0],[0,-1]];
function beltNeighbor(o,sign=1){
  const [dx,dy]=directions[o.r];
  return get(o.x+dx*sign,o.y+dy*sign);
}
function binSpace(o){
  return Math.max(0,T.binCapacity-Object.values(o.contents||{}).reduce((n,v)=>n+v,0));
}
function storeUnit(o,k,n){
  const stock=o.contents||={};
  stock[k]=(stock[k]||0)+n;
  if(!stock[k])delete stock[k];
}
function transferBin(o,k,n,take){
  if(o.type!=="bin"||o.broken||!Number.isInteger(n)||n<1)return false;
  if(take){
    if(n>(o.contents?.[k]||0))return false;
    if(k==="junk" && n+count(k)>T.junkLimit)return false;
  }else if(n>binSpace(o)||n>count(k)||k==="thought")return false;
  storeUnit(o,k,take?-n:n);
  give(k,take?n:-n);
  return true;
}

function acceptCargo(o,k){
  if(!o || o.broken || o.upgrading)return false;
  if(o.type==="bin" && binSpace(o)){
    storeUnit(o,k,1);
    return true;
  }
  if(!spec(o).input?.[k])return false;
  const {stored,capacity}=hopper(o,k);
  if(stored>=capacity)return false;
  insertUnits(o,k,1);
  return true;
}

// Commit downstream moves before upstream moves. Each old cargo may move
// only once. Rotate the first claimant so two side feeds can share a lane.
function convey(){
  const belts=net.belts;
  if(!belts.length)return;
  const moved=new Set(),visiting=new Set();
  for(const b of belts)delete b.enter;
  function shift(o){
    if(!o.cargo)return true;
    if(!o.on||moved.has(o)||visiting.has(o))return false;
    visiting.add(o);
    const target=beltNeighbor(o);
    if(target?.type==="belt"){
      if(!target.on || !shift(target))return false;
      target.cargo=o.cargo;
      target.enter=o.r;
      moved.add(target);
    }else if(!acceptCargo(target,o.cargo))return false;
    delete o.cargo;
    return true;
  }
  const start=s.beltTurn||0;
  for(let i=0;i<belts.length;i++)shift(belts[(start+i)%belts.length]);
  s.beltTurn=(start+1)%belts.length;
  for(const o of belts){
    if(!o.on||o.cargo)continue;
    const source=beltNeighbor(o,-1);
    if(source?.type==="hopper"){
      if(source.on && !source.broken && source.loaded && source.elapsed+1e-8>=spec(source).seconds){
        source.loaded--;
        source.elapsed=0;
        o.enter=o.r;
        o.cargo="junk";
        firstJob(source);
      }
      continue;
    }
    if(!source?.out||source.broken||source.upgrading||!spec(source).output)continue;
    const k=nextPiece(source);
    if(k){
      takePiece(source,k);
      firstJob(source);
      o.enter=o.r;
      o.cargo=k;
    }
  }
}
function tickBelts(dt){
  if(!net.belts.length)return;
  s.beltTime=(s.beltTime||0)+dt;
  if(s.beltTime+1e-8>=T.beltSeconds){
    s.beltTime=Math.max(0,s.beltTime-T.beltSeconds);
    convey();
  }
}

function sorterWeights(o) {
  const {weights, protection, missFactor} = T.sorting;
  return Object.fromEntries(entries(weights).map(([k,w]) =>
    [k, protection ? w * missFactor ** (o.misses[k] || 0) : w]));
}

function weightedPick(weights,stream) {
  const pairs = entries(weights);
  let roll = rand(stream) * pairs.reduce((sum,[,w])=>sum+w,0);
  for (const [k,w] of pairs) if ((roll -= w) < 0) return k;
  return pairs.at(-1)[0];
}

// Resolve each batch at completion. Picking up or reloading never rerolls it.
function sorterBatch(o) {
  const odds = T.sorting.levels[o.level], weights = sorterWeights(o);
  const main = weightedPick(weights);
  const result = {[main]:1 + Number(weightedPick(odds.amount))};
  if (odds.bonus && rand() < odds.bonus) {
    delete weights[main];
    result[weightedPick(weights)] = 1;
  }
  for (const k of keys(T.sorting.weights)) {
    o.misses[k] = result[k] || !T.sorting.protection ? 0 : (o.misses[k] || 0) + 1;
  }
  for (const [k,n] of entries(result)) o.sorted[k] = (o.sorted[k] || 0) + n;
  return result;
}

function operate(o) {
  if(o.upgrading)return false;
  let d = spec(o);
  if (o.type === "crank") {
    o.timer = T.crank;
    firstJob(o);
    connect();
    emit("clank", "Charged", o);
    return true;
  }
  if (!d.output) return false;
  if (o.out) return false;
  if (keys(d.input).length && entries(d.input).every(([k,n]) => hopper(o,k).max >= n) && spend(d.input)) {
    o.loaded++;
    emit("tick", "Loaded", o);
    return true;
  }
  return false;
}

function calm() {
  return {
    exposure: 0,
    count: 0,
    wait: 0,
    warning: null,
    battle: null
  };
}

function threat() {
  let raw = 0,
    screen = 0;
  for (let o of s.objects) {
    if (o.broken) continue;
    let d = spec(o);
    raw += d.threat * (o.type === "hydro" && roomAt(o) ? T.hidden : 1) + (o.type === "metalprint" ? T.loud : 0);
    if (d.screen) screen += T.screen;
  }
  return Math.ceil((raw - Math.min(raw * T.maxScreen, screen)) * (s.site === "plant" ? T.industry : 1));
}

function edgeOf(o) {
  let {
    w,
    h
  } = D.locations[s.site];
  return entries({
    north: o.y - 3,
    south: h - 3 - o.y,
    west: o.x - 2,
    east: w - 3 - o.x
  }).sort((a, b) => a[1] - b[1])[0][0];
}

function rating(edge) {
  return s.objects.reduce((sum, o) => sum + (!o.broken && spec(o).defense && edgeOf(o) === edge ? spec(o).defense : 0), 0);
}

function covered(o) {
  return s.objects.some(b => !b.broken && spec(b).cover && dist(o, b) <= spec(b).cover);
}

function cadence(v) {
  return Math.max(T.warning + 1, T.cadence - Math.floor(v / T.pressure));
}

function strength(type, v) {
  return D.waves[type].base + (type === "scout" ? 0 : Math.ceil(v * T.waveFactor));
}

function nextWave() {
  let i = s.danger.count;
  return i === 0 ? "scout" : i === 1 ? "patrol" : i >= T.fireAfter && i % 2 === T.fireAfter % 2 ? "fire" : "raid";
}

function announce(type, days = T.warning) {
  let edge = D.locations[s.site].edge,
    estimate = strength(type, threat());
  s.danger.warning = {
    type,
    edge,
    estimate,
    day: s.day + days
  };
  if (type === "leader") {
    log("leader");
    emit("horn", "The Foreman • " + days + " days until the last shift");
  }
  if (!days || type === "leader") return;
  if (D.waves[type].fire) {
    log("rag");
    emit("toast", "Gasoline-soaked rag by the fence • Cover flammable builds!");
  } else emit("horn", "Dust to the " + edge + " • " + D.waves[type].name + " in " + days + " day");
}

function resolveWave() {
  let g = s.danger,
    w = g.warning,
    d = D.waves[w.type],
    defense = rating(w.edge),
    roll = Math.round(w.estimate * (1 + T.roll * (rand() * 2 - 1))),
    won = defense >= roll;
  let hit = [],
    injury = 0;
  if (!won) {
    let targets = shuffle(s.objects.filter(o => !o.broken && !spec(o).fixed && !spec(o).line && !spec(o).stock && !spec(o).bed && !(spec(o).prints && s.objects.filter(p => spec(p).prints && !p.broken).length === 1) && !["computer", "printer", "crank"].includes(o.type) && (!d.fire || spec(o).flammable && !covered(o))));
    if (!d.fire) targets.sort((a, b) => Number(edgeOf(b) === w.edge) - Number(edgeOf(a) === w.edge));
    for (let o of targets.slice(0, d.damage)) {
      o.wreck = o.broken = true;
      hit.push(o.id);
    }
    injury = Math.min(s.health - (w.type === "scout" ? 1 : 0), d.injury);
    s.health -= injury;
  } else if (d.fire) {
    let exposed = s.objects.find(o => !o.broken && spec(o).flammable && !spec(o).fixed && !spec(o).bed && !covered(o));
    if (exposed) {
      exposed.broken = exposed.wreck = true;
      hit.push(exposed.id);
    }
  }
  g.battle = {
    ...w,
    defense,
    roll,
    won,
    hit,
    injury,
    elapsed: 0
  };
  g.count++;
  g.wait = 0;
  g.warning = null;
  log("raid");
  connect();
  emit(d.leader ? "finale" : "horn", "");
}
// Schedule one warning at a time. A move starts a new local threat history.

function watch() {
  let g = s.danger;
  if (s.peace || !D.locations[s.site].edge || g.battle) return;
  if (g.warning) {
    if (s.day >= g.warning.day) resolveWave();
    return;
  }
  let v = threat();
  if (v < T.minimum) return;
  g.exposure += v;
  if (g.exposure >= T.exposure && g.count > T.fireAfter) {
    announce("leader", T.leadDays);
    return;
  }
  if (++g.wait >= cadence(v) - T.warning) announce(nextWave());
}

function triggerWave(type = nextWave()) {
  if (s.peace || !D.locations[s.site].edge || !D.waves[type] || s.danger.battle) return false;
  announce(type, 0);
  resolveWave();
  return true;
}

function duration(b) {
  return b.type === "leader" ? T.finalDuration : T.assault;
}

function personalize(id, name = "") {
  let d = D.keepsakes[id];
  if (!s.peace || !d || O[id]?.decor || s.style[id] || !spend({
    thought: d.cost
  })) return false;
  s.style[id] = id === "name" ? name.replace(/[^a-zA-Z0-9 ._-]/g, "").trim().slice(0, 18) || "Peaches" : true;
  emit("unlock", d.name + " installed");
  return true;
}

function finishWave() {
  let b = s.danger.battle;
  if (!b) return;
  s.danger.battle = null;
  if (b.type === "leader") {
    if (b.won) {
      s.peace = true;
      s.danger = calm();
      s.health = T.health;
      s.diet = 0;
      log("quiet");
      emit("peace", "The last shift is over.");
    } else s.danger.exposure = Math.floor(T.exposure / 2);
  }
  if (s.health <= 0) resetRun();
}

function study() {
  if (s.reading && s.site === "campus" && --s.reading.left <= 0) {
    let id = s.reading.id,
      b = D.books[id];
    s.translated[id] = true;
    s.reading = null;
    give("thought", b.prize);
    log("book" + id, b.name + " • Translated. +" + b.prize + " Thoughts. I even understood the footnotes.");
    emit("unlock", "Translated " + b.name + " • +" + b.prize + " Thoughts");
  }
}
// The dawn transition also runs on natural clock rollover, without a sleep reward.

function morning(slept = true, bed) {
  if (s.danger.battle) return;
  delete s.nails;
  if (slept) {
    advanceMods(Infinity);
    gathering=null;
    for (const o of s.objects) delete o.held;
  }
  if (s.peace) {
    if (slept) {
      give("thought", ideas(bed));
      study();
    }
    s.time = 0;
    s.day++;
    if (slept) slideScrap();
    connect();
    emit("dawn", "Another morning. No alarm.");
    return;
  }
  let pudding = count("food") < T.ration && count("pudding") >= T.ration;
  if (pudding) {
    give("pudding", -T.ration);
    s.diet++;
  } else if (count("food") >= T.ration) s.diet = 0;
  let earned = slept ? ideas(bed) : 0;
  give("thought", earned);
  let lack = (pudding ? ["water"] : ["food", "water"]).filter(k => count(k) < T.ration).length;
  s.health = clamp(s.health + (lack ? -T.damage * lack : slept ? T.heal : 0), 0, T.health);
  if (!s.health) {
    resetRun();
    return;
  }
  for (let k of ["food", "water"]) give(k, -Math.min(T.ration, count(k)));
  for (let o of s.objects) {
    if (o.fuel) o.fuel--;
    if (o.timer) o.timer = 0;
  }
  s.time = 0;
  s.day++;
  if (slept) slideScrap();
  connect();
  emit("dawn", lack ? "Empty pantry • Lost " + lack * T.damage + " health" : slept ? "Morning • +" + earned + " Thoughts" : "Another all-nighter. No Thoughts.");
  if (s.day-s.arrived+1===D.locations[s.site].richDays) {log("slide"+s.site,D.lastSlide);emit("toast",D.lastSlide);}
  if (slept) study();
  watch();
}

function tick(dt, dx = 0, dy = 0) {
  if (s.danger.battle) {
    s.danger.battle.elapsed = Math.min(duration(s.danger.battle), s.danger.battle.elapsed + dt);
    return;
  }
  advanceMods(dt);
  if (dx || dy) move(dx, dy, dt);
  continueGather(dt);
  tickBelts(dt);
  let old = hour();
  s.time += dt;
  if (s.time + 1e-8 >= T.day) {
    morning(false);
    if (s.danger.battle) return;
  } else if (old < T.night && hour() >= T.night) connect();
  for (let o of s.objects) {
    if(o.type==="belt")continue;
    if (spec(o).supply && !["propane","crank"].includes(o.type) && supply(o)) firstJob(o);
    if (o.timer && !s.peace) {
      o.timer = o.timer <= dt + 1e-8 ? 0 : o.timer - dt;
      if (!o.timer) connect();
    }
    let d = spec(o);
    if (o.upgrading || o.broken || d.power && !o.on) continue;
    if(o.type==="hopper" && o.loaded) o.elapsed=Math.min(d.seconds,o.elapsed+dt);
    if (o.jobs.length) {
      let j = o.jobs[0];
      j.remaining -= dt * (1 + Math.max(0, (roomAt(o)?.printers || 1) - 1) * T.techSpeed);
      if (j.remaining <= 1e-8) {
        give(part(j.type), O[j.type].bundle || 1);
        o.jobs.shift();
        firstJob(o);
        emit("ready", O[j.type].name + " parts ready • Tab to build", o);
      }
    }
    if (d.output && fitsClimate(o) && o.out < outputLimit(o)) {
      let auto = !keys(d.input).length;
      if (!o.loaded && d.input.water && o.wet && drawWater(o)) o.loaded = 1;
      if (o.loaded || auto) {
        o.elapsed += dt;
        const cycle=cycleTime(o);
        if (o.elapsed + 1e-8 >= cycle) {
          o.elapsed = o.elapsed - cycle > 1e-8 ? o.elapsed - cycle : 0;
          if (o.loaded) o.loaded--;
          if (o.type === "sorter") sorterBatch(o);
          o.out++;
          emit("output", "", o);
        }
      }
    }
  }
}

function step(ms, dx = 0, dy = 0) {
  for (let t = ms / 1000; t > 1e-8; t -= T.step) tick(Math.min(t, T.step), dx, dy);
}

function encode() {
  return JSON.stringify(s);
}

function restore(text) {
  const a = JSON.parse(text),
    prev = s;
  function check(valid) {
    if (!valid) throw Error("Incompatible save");
  }
  const record = v => v && typeof v === "object" && !Array.isArray(v);
  const numeric = v => Number.isFinite(v) && v >= 0;
  check([1,2,3,4,5,6,7,8,9].includes(a?.save_version) && Object.hasOwn(D.locations, a.site));
  for (let k of ["bag", "player", "known", "unlocked", "upgrades", "style", "translated", "visited", "previous", "sites", "built", "danger"]) check(record(a[k]));
  for (let n of [a.player.x, a.player.y, a.rng, a.day, a.run, a.time, a.spent, a.health, a.uid, a.diet, a.gathered, a.danger.exposure, a.danger.count, a.danger.wait]) check(numeric(n));
  check(Array.isArray(a.logs) && a.logs.every(l => typeof l.text === "string" && numeric(l.day)));
  check(entries(a.bag).every(([k, v]) => numeric(v) && (Object.hasOwn(D.items, k) || k.startsWith("kit_") && Object.hasOwn(O, k.slice(4)))));
  check(Array.isArray(a.objects) && a.objects.every(o => Object.hasOwn(O, o.type) && /^o[0-9]+$/.test(o.id) && [o.x, o.y, o.r, o.elapsed, o.loaded, o.out].every(numeric) && Array.isArray(o.jobs) && o.jobs.every(j => Object.hasOwn(O, j.type) && numeric(j.remaining) && numeric(j.seconds))));
  check(new Set(a.objects.map(o => o.id)).size === a.objects.length);
  for (const o of a.objects) {
    if (o.held !== undefined) check(numeric(o.held));
    if (o.drawn !== undefined) check(Number.isInteger(o.drawn) && numeric(o.drawn));
    if (o.loose) check(record(o.loose) && entries(o.loose).every(([k,n]) =>
      Object.hasOwn(spec(o).input || {},k) && numeric(n) && Number.isInteger(n)));
    if (o.type !== "sorter") continue;
    if (o.sorted === undefined) {
      const legacy = T.sorting.legacy, per = O.sorter.input.junk;
      const junk = o.loaded*legacy.junk + (o.loose?.junk || 0);
      o.loaded = Math.floor(junk/per);
      o.loose = {junk:junk%per};
      o.level = 0;
      o.misses = {};
      o.sorted = {};
      if (o.out) for (const [k,n] of entries(legacy.output)) o.sorted[k] = n*o.out;
    }
    check(Number.isInteger(o.level) && T.sorting.levels[o.level]);
    for (const stock of [o.sorted,o.misses]) check(record(stock) && entries(stock).every(([k,n]) =>
      Object.hasOwn(T.sorting.weights,k) && numeric(n) && Number.isInteger(n)));
  }
  for (let type of ["computer", "wagon", "cot"]) check(a.objects.some(o => o.type === type));
  check(a.objects.some(o => spec(o).prints));
  for (let w of [a.danger.warning, a.danger.battle]) if (w) check(Object.hasOwn(D.waves, w.type) && w.edge === D.locations[a.site].edge && numeric(w.estimate) && numeric(w.day));
  if (a.danger.battle) check(a.danger.battle.hit.every(id => a.objects.some(o => o.id === id)));
  if (a.reading) check(Object.hasOwn(D.books, a.reading.id) && numeric(a.reading.left));
  if (a.style.name) check(/^[a-zA-Z0-9 ._-]{1,18}$/.test(a.style.name));
  try {
    const legacyBanks=a.save_version<3;
    const legacyBench=a.save_version<4;
    if(a.save_version<6){
      a.plans={};
      for(const o of a.objects) if(o.type==="sorter" && o.level) {
        for(const [id,m] of mods(o))if(m.level<=o.level){
          a.plans[id]=true;
          (o.installed||={})[id]=true;
        }
      }
    }
    check(record(a.plans));
    for(const o of a.objects){
      if(o.installed)check(record(o.installed)&&keys(o.installed).every(id=>D.modifications[id]?.device===o.type && a.plans[id]));
      if(o.upgrading)check(D.modifications[o.upgrading.id]?.device===o.type && a.plans[o.upgrading.id] && numeric(o.upgrading.left));
    }
    a.save_version=9;
    if(a.beltTime!==undefined)check(numeric(a.beltTime)&&a.beltTime<=T.beltSeconds);
    if(a.beltTurn!==undefined)check(Number.isInteger(a.beltTurn)&&numeric(a.beltTurn));
    for(const o of a.objects){
      if(o.type==="belt")check(directions[o.r]&&(!o.cargo||Object.hasOwn(D.items,o.cargo))&&(o.enter===undefined||directions[o.enter]));
      if(o.contents)check(o.type==="bin" && record(o.contents) && entries(o.contents).every(([k,n])=>
        (Object.hasOwn(D.items,k)||k.startsWith("kit_")&&Object.hasOwn(O,k.slice(4)))&&Number.isInteger(n)&&numeric(n)));
    }
    a.tools ||= {};
    check(record(a.tools) && entries(a.tools).every(([k,id])=>O[id]?.tool===k));
    if(a.findSeed!==undefined)check(numeric(a.findSeed));
    a.discoveries ||= {};
    check(record(a.discoveries));
    if (a.nails) check(numeric(a.nails.time) && Object.hasOwn(D.nailRemarks,a.nails.stage));
    s = a;
    gathering = null;
    if (legacyBench && s.site==="yard" && !s.objects.some(o=>tiles(o).some(([x,y])=>x===8 && y===9))) create("bench",8,9);
    if (legacyBanks) {s.arrived=1; addBanks();}
    for (const o of s.objects) if (o.type === "pile" && !o.total) {
      o.left *= T.yield;
      o.total = T.pile;
    }
    connect();
  } catch (e) {
    s = prev;
    connect();
    throw e;
  }
  puzzle = null;
  events = [];
}
// Exact-cover backtracking constructs a solution before any pieces enter the tray.

function norm(cells) {
  let min = i => Math.min(...cells.map(c => c[i])),
    x = min(0),
    y = min(1);
  return cells.map(([a, b]) => [a - x, b - y]).sort(([a, b], [c, d]) => b - d || a - c);
}

function turn(cells) {
  return norm(cells.map(([x, y]) => [-y, x]));
}
const variants = D.shapes.map(str => {
  let a = norm(str.split(" ").map(t => [+t[0], +t[1]])),
    v = [];
  for (let r = 0; r < 4; r++) {
    if (!v.some(c => String(c) === String(a))) v.push(a);
    a = turn(a);
  }
  return v;
});

function generate(tier) {
  let [w, h, n] = D.puzzles["tier" + tier],
    filled = new Set(),
    pieces = [];
  let pool = variants.slice(0, tier + 3).flat();
  function fill() {
    if (pieces.length === n) return true;
    let i = 0;
    while (filled.has(i)) i++;
    let x = i % w,
      y = Math.floor(i / w);
    for (let shape of shuffle([...pool])) {
      let left = x - shape[0][0],
        cells = shape.map(([a, b]) => [left + a, y + b]);
      if (cells.some(([a, b]) => a < 0 || a >= w || b >= h || filled.has(b * w + a))) continue;
      cells.forEach(([a, b]) => filled.add(b * w + a));
      pieces.push({
        id: "tile" + i,
        answer: {
          x: left,
          y,
          shape
        },
        shape,
        pos: null
      });
      if (fill()) return true;
      pieces.pop();
      cells.forEach(([a, b]) => filled.delete(b * w + a));
    }
    return false;
  }
  if (!fill()) throw Error("No tiling");
  for (let p of pieces) for (let i = Math.floor(rand() * 4); i; i--) p.shape = turn(p.shape);
  return {
    w,
    h,
    pieces: shuffle(pieces)
  };
}

function fits(g, p, x, y) {
  return p.shape.every(([a, b]) => x + a >= 0 && y + b >= 0 && x + a < g.w && y + b < g.h && !g.pieces.some(q => q !== p && q.pos && q.shape.some(([c, d]) => q.pos.x + c === x + a && q.pos.y + d === y + b)));
}

function solvePuzzle() {
  if (!puzzle) return;
  for (let p of puzzle.pieces) {
    let {
      x,
      y,
      shape
    } = p.answer;
    p.shape = shape;
    p.pos = {
      x,
      y
    };
  }
}
