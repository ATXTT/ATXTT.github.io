"use strict";
// Browser presentation
const $ = id => document.getElementById(id),
  world = $("world"),
  ctx = world.getContext("2d", {
    alpha: false
  }),
  debug = new URLSearchParams(location.search).get("debug") === "1";
let c = ctx,
  W,
  H,
  zoom,
  scene = "title",
  menu = "",
  muted = false,
  audio,
  clock = 0,
  cam = {
    x: 0,
    y: 0
  },
  effects = [],
  shake = 0,
  terrain,
  titleArt, sleepArt, nightfall,
  pressed = {},
  ghost,
  hover = {
    x: 0,
    y: 0
  },
  choice,
  filter = "",
  lastHud = "",
  lastPrompt = "",
  lastHint = "",
  toastTime = 0;
document.body.style.setProperty("--reveal", T.reveal + "s");
document.body.style.setProperty("--filing", T.filing + "s");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const {
  palette,
  sprites
} = D;
for (let [id, source] of entries({
  resin: "printer",
  lens: "solar",
  books: "library",
  pudding: "peaches",
  fence: "wall",
  reinforced: "bow",
  turbine: "crank",
  extra: "printer",
  metalprint: "printer",
  hydro: "garden",
  greenhouse: "garden",
  river: "collector",
  stock: "spool",
  salvage: "peaches",
  utility: "propane",
  rack: "storage",
  bed: "cot"
})) sprites[id] = sprites[source];

function canvas(w, h) {
  let a = document.createElement('canvas');
  a.width = w;
  a.height = h;
  return a;
}

function rect(x, y, w, h, col) {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function line(x, y, X, Y, col, width = 1) {
  let n = Math.max(1, Math.ceil(Math.hypot(X - x, Y - y)));
  for (let i = 0; i <= n; i++) rect(x + (X - x) * i / n, y + (Y - y) * i / n, width, width, col);
}

function oval(x, y, w, h, col) {
  for (let i = -h; i <= h; i++) {
    let a = Math.round(w * Math.sqrt(1 - i * i / h / h));
    rect(x - a, y + i, a * 2 + 1, 1, col);
  }
}
const cache = new Map();

function sprite(id, x, y, k = 1, colors = null, sy = k) {
  let code = id + JSON.stringify(colors),
    a = cache.get(code);
  if (!a) {
    let map = (sprites[id] || sprites.chip).split("\n"),
      old = c;
    a = canvas(Math.max(...map.map(l => l.length)), map.length);
    c = a.getContext('2d');
    map.forEach((l, j) => [...l].forEach((v, i) => {
      if (v !== '.') rect(i, j, 1, 1, colors?.[v] || palette[v]);
    }));
    cache.set(code, a);
    c = old;
  }
  let w = Math.round(a.width * k),
    h = Math.round(a.height * sy);
  c.drawImage(a, Math.round(x - w / 2), Math.round(y - h), w, h);
}
const glyphs = {
  A: "0e11111f111111",
  B: "1e11111e11111e",
  C: "0f10101010100f",
  D: "1e11111111111e",
  E: "1f10101e10101f",
  F: "1f10101e101010",
  G: "0f10101711110f",
  H: "1111111f111111",
  I: "1f04040404041f",
  J: "0702020212120c",
  K: "11121418141211",
  L: "1010101010101f",
  M: "111b1515111111",
  N: "11191915131311",
  O: "0e11111111110e",
  P: "1e11111e101010",
  Q: "0e11111115120d",
  R: "1e11111e141211",
  S: "0f10100e01011e",
  T: "1f040404040404",
  U: "1111111111110e",
  V: "11111111110a04",
  W: "11111115151b11",
  X: "11110a040a1111",
  Y: "11110a04040404",
  Z: "1f01020408101f"
};

function lettering(str, cx, y, k, face, base, outline, depth = 1) {
  let list = [],
    start = Math.round(cx - (str.length * 6 - 1) * k / 2);
  [...str].forEach((ch, i) => {
    for (let j = 0; j < 7; j++) for (let a = 0; a < 5; a++) if (parseInt(glyphs[ch]?.slice(2 * j, 2 * j + 2), 16) & 16 >> a) list.push([start + (i * 6 + a) * k, y + j * k, j]);
  });
  for (let [x, b] of list) rect(x - outline, b - outline, k + 2 * outline + 1, k + 2 * outline + depth, "#231c29");
  for (let [x, b] of list) rect(x, b + depth, k, k, "#84382a");
  for (let [x, b, j] of list) {
    rect(x, b, k, k, j > 4 ? base : face);
    if (k > 3) rect(x, b, k + 2, k, j > 4 ? base : face);
  }
}

function seeded(seed) {
  return () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
}
const teal = {
    t: "#417576",
    r: "#305056",
    y: "#96bfa1",
    o: "#639b8c"
  },
  sand = {
    t: "#b68861",
    r: "#765143",
    o: "#d5aa73",
    y: "#ffe298"
  };

function drawTitle(skylineOnly = false) {
  let a = canvas(W, H);
  c = a.getContext('2d');
  c.imageSmoothingEnabled = false;
  let rnd = seeded(577),
    r = n => Math.floor(rnd() * n),
    m = Math.floor(W / 2),
    h = Math.floor(H * .65);
  let grad = c.createLinearGradient(0, 0, 0, h);
  ["#386779", "#659797", "#df9780", "#ffb35e", "#ffda82"].forEach((v, i) => grad.addColorStop(i / 4, v));
  rect(0, 0, W, H, grad);
  let sun = m + Math.round(W * .24);
  oval(sun, h - 34, 32, 32, "#fff0a0");
  oval(sun, h - 34, 28, 28, "#fff5b5");
  for (let i = 0; i < 54; i++) {
    let x = r(W),
      y = r(h - 24),
      w = r(44) + 8;
    let col = y < h * .55 ? "#e7b397" : "#ffc881";
    rect(x, y, w, 2, col);
    for (let j = 0; j < 5; j++) rect(x + r(w), y - r(6), r(w / 2) + 1, 3, col);
    rect(x - 8, y + 3, w + 6, 1, "#ffe092");
  }
  for (let j = 0; j < 3; j++) {
    let col = ["#cf7960", "#9d5450", "#663f45"][j];
    for (let x = 0; x < W; x++) {
      let Y = h - 24 + j * 13 + Math.sin(x * .05 + j) * 8 + Math.sin(x * .12) * 3 + r(3);
      rect(x, Y, 1, H, col);
    }
    for (let i = 0; i < 34; i++) {
      let x = r(W),
        w = r(13) + 4,
        y = h - r(36) + j * 9;
      rect(x, y, w, 48, col);
      if (i % 3 === 0) {
        rect(x + 2, y - 13, 3, 14, col);
        rect(x + 2, y - 12, 3, 1, "#f5a36a");
      }
    }
  }
  for (let i = 0; i < 7; i++) {
    let x = sun - 36 + r(62),
      y = h - 71 + r(27);
    line(x - 3, y - 1, x, y + 1, "#503440");
    line(x, y + 1, x + 3, y - 2, "#503440");
  }
  rect(0, h + 7, W, H, "#b45c3f");
  for (let i = 0; i < 670; i++) rect(r(W), h + 7 + r(H - h), r(16) + 1, 1, ["#6a4140", "#d98146", "#ee9c54", "#874434"][i % 4]);
  // The lattice crane and its hanging magnet
  let dark = "#392939",
    x0 = m - Math.round(W * .42),
    x1 = m - Math.round(W * .317),
    y1 = Math.round(H * .31);
  for (let off of [0, 9]) line(x0 + off, h, x1 + off, y1, dark, 3);
  for (let i = 0; i < 10; i++) {
    let x = x0 + (x1 - x0) * i / 10,
      y = h - (h - y1) * i / 10;
    line(x, y, x + 9 + (x1 - x0) / 10, y - (h - y1) / 10, dark, 2);
    line(x + 9, y, x + (x1 - x0) / 10, y - (h - y1) / 10, dark);
  }
  line(x0 - 19, h - 26, x1 + 1, y1, dark);
  line(x0 - 19, h - 21, x1 + 5, y1, dark);
  rect(x0 - 26, h - 24, 34, 22, dark);
  rect(x0 - 12, h - 37, 16, 14, dark);
  rect(x0 - 10, h - 35, 11, 9, "#ec995d");
  rect(x0 - 6, h - 36, 2, 11, dark);
  for (let i of [1, 6]) line(x1 + i, y1, x1 + i, h - 36, dark);
  rect(x1 - 4, h - 37, 17, 6, dark);
  rect(x1 - 7, h - 31, 23, 4, dark);
  rect(x1 - 3, h - 32, 14, 1, "#ed9846");
  // Utility poles and sagging cables
  for (let [x, y] of [[W - 29, h - 102], [W - 79, h - 68], [W - 106, h - 37]]) {
    rect(x, y, 4, h - y + 10, dark);
    for (let j of [5, 14]) {
      rect(x - 11, y + j, 26, 2, dark);
      for (let b of [-8, -4, 7, 11]) rect(x + b, y + j - 3, 2, 4, dark);
    }
    for (let j of [2, 11]) for (let u = 0; u < 80; u++) rect(x - 8 + u, y + j + Math.sin(u * .056) * 10 - u * .55, 1, 1, dark);
  }
  for (let side of [-1, 1]) {
    for (let i = 0; i < 175; i++) {
      let d = r(W * .4) + W * .115,
        x = m + side * d,
        y = h + 10 - (d - W * .12) * .29 + r(40);
      sprite(["pile", "tire", "barrel"][r(3)], x, y, 1 + r(2), i % 2 ? teal : sand);
    }
    for (let j = 0; j < 4; j++) {
      let x = m + side * (W * .31 + j * 19),
        y = h + 12 - j * 14;
      sprite("car", x, y, 2, j === 1 ? teal : j === 2 ? sand : null);
    }
    for (let i = 0; i < 85; i++) {
      let d = r(W * .4) + W * .16,
        x = m + side * d,
        y = h + 34 - (d - W * .1) * .16 + r(70);
      sprite(i % 4 ? "pile" : "tire", x, y, 2, i % 4 === 2 ? teal : null);
    }
  }
  for (let i = 0; i < W; i++) {
    let y = H - 8 - Math.pow(Math.abs(i - m) / m, 2) * 36 - r(6);
    rect(i, y, 1, H, "#231e29");
    if (r(5) === 1) line(i, y, i + r(11) - 5, y - r(13), "#231e29");
  }
  for (let x of [21, 43, W - 50, W - 27]) sprite("tire", x, H - 9 - r(13), 3);
  if (skylineOnly) { c = ctx; return a; }
  let hero = m - Math.round(W * .15);
  oval(hero, H - 24, 27, 5, "#402730");
  sprite("marcus", hero, H - 24, 3);
  let k = clamp(Math.round(Math.min(W / 67, H / 42)), 3, 9),
    top = Math.round(H * .09);
  lettering("SCRAPYARD", m, top, k, "#fff0bd", "#f9c36c", Math.ceil(k * .45), Math.round(k * .78));
  let y = top + k * 8 + 4;
  lettering("TYCOON", m, y, k, "#ffae40", "#ec6d33", Math.ceil(k * .45), Math.round(k * .78));
  for (let side of [-1, 1]) for (let i = 0; i < 3; i++) {
    let w = (6 - i) * k,
      x = m + side * k * 19;
    rect(side === 1 ? x - 2 : x - w - 2, y + i * k * 1.6 + k * 1.3 - 2, w + 4, k + 4, "#2b202a");
    rect(side === 1 ? x : x - w, y + i * k * 1.6 + k * 1.3, w, k, "#ffb24e");
  }
  c = ctx;
  return a;
}

function drawTerrain() {
  let {
      w,
      h
    } = D.locations[s.site],
    a = canvas(w * 16 + 640, h * 16 + 480);
  c = a.getContext("2d");
  c.imageSmoothingEnabled = false;
  c.translate(320, 240);
  let rnd = seeded(T.seed + w),
    r = n => Math.floor(rnd() * n);
  rect(-320, -240, a.width, a.height, "#ad6946");
  // Broken edges, grouped values and broad clean paths keep the work area legible.
  const right=w*16-32, bottom=h*16-32;
  const meadow=s.site==="river"||s.peace;
  function grassPatch(x,y,radius,flowers=false){
    const cool=meadow||rnd()<.3;
    const grass=cool?["#697542","#849349","#a8b954","#d6cc71"]:["#8a733c","#a08d43","#c4a94e","#edd27b"];
    for(let i=0;i<radius+3;i++){
      let angle=rnd()*6.28,rad=rnd()*radius;
      let u=x+Math.cos(angle)*rad,v=y+Math.sin(angle)*rad*.54;
      oval(u,v,3+r(4),1+r(2),grass[r(2)]+"a8");
    }
    for(let i=0;i<radius*1.4;i++){
      let angle=rnd()*6.28,rad=rnd()*(radius+4);
      let u=x+Math.cos(angle)*rad,v=y+Math.sin(angle)*rad*.6;
      rect(u-2,v,5,1,grass[0]);
      rect(u,v-2,1,3,grass[1]);
      rect(u-2,v-2,1,2,grass[2]);rect(u-1,v-1,1,1,grass[2]);
      rect(u+1,v-3,1,3,grass[2]);rect(u+1,v-4,1,1,grass[3]);
      if(flowers&&r(6)===0){
        rect(u-1,v-4,2,2,"#975435");
        rect(u-1,v-5,2,2,r(3)?"#ffe5a1":"#f69041");
      }
    }
  }
  // A thin margin outside the fence is visible when walking to the edge.
  rect(-150,-150,w*16+300,h*16+300,"#a96543");
  for(let y=-90;y<h*16+90;y+=2)for(let x=-100;x<w*16+100;x+=3){
    let road=Math.abs(y-169+Math.sin(x*.068)*2)<19+r(8)||Math.abs(x-212+Math.cos(y*.04)*3)<15+r(6);
    let edge=x<32||x>=right||y<48||y>bottom;
    let shade=Math.sin(y*.068+x*.049)+Math.cos(x*.08-y*.04)+rnd()*.8;
    let base=edge?"#ae7048":road?(shade>1?"#d89959":"#d79356"):shade>1.25?"#c27c4c":shade<-.55?"#d18a51":"#c98350";
    rect(x,y,3,2,base);
    if(r(8)===0)rect(x,y,2+r(4),1,r(2)?"#ffcf8155":"#813f392a");
  }
  for(let i=0;i<w*h*2;i++){
    let x=r(w*16),y=r(h*16);
    if(r(6)===0){
      rect(x,y,3,2,"#965b3f");rect(x,y-1,2,2,"#e8b169");rect(x+4,y+1,1,1,"#995936");
    }else rect(x,y,1+r(3),1,r(2)?"#e6ad68":"#a86c47");
  }
  for(let x=34;x<right;x+=5)for(let y of [157,164,175,182])if(r(8)){
    let v=y+Math.sin(x*.028)*1.6;
    rect(x,v,3,2,"#a969435e");rect(x+2,v-1,2,1,"#a9633f4a");
  }
  for(let y=52;y<bottom;y+=11){
    grassPatch(33+r(6),y,6+r(8),true);
    grassPatch(right-r(6),y,6+r(10),true);
  }
  for(let x=37;x<right;x+=17){
    grassPatch(x,50+r(4),9+r(9),true);grassPatch(x,bottom-r(4),8+r(9),true)
  }
  for(let i=0;i<(meadow?64:36);i++){
    let x=45+r(right-55),y=55+r(bottom-65);
    if(Math.abs(169-y)<25||Math.abs(x-212)<28)continue;
    grassPatch(x,y,4+r(12),r(3)===0);
  }
  for(let [x,y] of [[139,102],[260,104],[128,132],[260,146]])grassPatch(x,y,9,true);
  for (let i = 0; i < 1000; i++) {
    let x = r(w * 16 + 500) - 250,
      y = r(h * 16 + 350) - 175;
    if (x > 21 && x < w * 16 - 21 && y > 25 && y < h * 16 - 31) continue;
    sprite(["car", "pile", "cactus", "barrel", "tire"][r(5)], x, y, r(2) + 1, [teal, null, sand][r(3)]);
  }
  for (let y of [46, h * 16 - 15]) for (let x = 21; x < w * 16 - 27; x += 12) {
    let col = ["#98513c", "#96503a", "#47706a", "#9e6c4b"][r(4)];
    rect(x, y - 15, 13, 18, "#563e39");
    rect(x, y - 14, 11, 14, col);
    for (let i = 0; i < 12; i += 3) rect(x + i, y - 14, 1, 14, "#ffffff30");
    rect(x, y - 15, 11, 1, "#e7a566");
    rect(x, y - 4, 12, 2, "#694440");
    if (x % 4 === 1) rect(x, y - 17, 3, 18, "#563832");
  }
  for (let x of [25, w * 16 - 27]) for (let y = 39; y < h * 16 - 19; y += 8) {
    rect(x, y, 6, 9, "#563832");
    rect(x + 2, y, 2, 7, "#bb7751");
    rect(x + 4, y, 1, 7, "#f2b75e");
  }
  // Fence posts and their late-afternoon shadows, tucked outside buildable tiles.
  for(let x of [25,w*16-27])for(let y=56;y<bottom;y+=43){
    rect(x-1,y,8,7,"#392b2b");rect(x,y,6,4,"#915539");
    rect(x+1,y,4,1,"#edb562");rect(x+2,y+2,2,1,"#492d29");
    line(x+6,y+5,x+12,y+9,"#69363344",3);
  }
  rect(143,71,124,33,"#57282857");
  rect(147,104,114,44,"#6c382f59");
  // Cutaway workshop, corrugated roof, plank floor and open apron
  for (let y = 5; y <= 8; y++) for (let x = 9; x <= 15; x++) for (let j = 0; j < 4; j++) {
    let X = x * 16,
      Y = y * 16 + j * 4;
    rect(X, Y, 16, 4, "#775242");
    rect(X,Y,16,3,["#ab7353","#bc8358","#b97b50"][r(3)]);
    rect(X+(j%2)*8,Y,1,3,"#764738");
    rect(X+3,Y,4+r(6),1,"#ffd48844");
    rect(X + 1, Y, 1, 1, "#714b38");
  }
  rect(142,143,116,3,"#663831");rect(142,143,116,1,"#f3b878");
  for(let x of [144,254]){rect(x,142,3,3,"#624031");rect(x,142,2,1,"#ffda84")}
  rect(139, 71, 122, 28, "#4a3433");
  rect(141, 73, 118, 23, "#87533e");
  for (let i = 0; i < 19; i++) {
    rect(142 + i * 6, 73, 5, 22, "#ac6743");
    rect(142 + i * 6, 78, 1, 16, "#cf8b4b");
  }
  for (let x of [148, 230]) {
    rect(x, 79, 20, 15, "#392f31");
    rect(x + 1, 80, 18, 12, "#ffd16d");
    rect(x + 2, 81, 7, 7, "#fff0a9");
    rect(x + 9, 80, 2, 12, "#895644");
    rect(x, 86, 19, 1, "#895644");
  }
  rect(136, 57, 128, 22, "#3b3633");
  rect(137, 56, 126, 20, "#315456");
  for (let x = 138; x <= 260; x += 5) {
    rect(x, 56, 4, 18, "#427e77");
    rect(x, 56, 1, 18, "#75a491");
    rect(x, 56, 4, 1, "#a9b89a");
    if (r(5) === 0) rect(x, 70 - r(6), 3, 3, "#a45838");
  }
  rect(136, 74, 128, 2, "#ab6b42");
  rect(136,76,128,3,"#482b2a");rect(140,79,120,3,"#532f2d4d");
  for(let x=140;x<264;x+=10)rect(x,74,1,1,"#ffcb81");
  // Salvaged stovepipe with a rain cap
  rect(149,44,9,17,"#2f2931");rect(151,45,6,15,"#596468");
  rect(152,45,1,15,"#a5a48a");rect(147,43,13,4,"#392c2f");rect(148,43,11,1,"#ca9762");
  rect(148,53,11,2,"#754733");rect(149,53,9,1,"#cc7745");
  for(let x of [144,253]){
    rect(x,80,4,8,"#462927");rect(x+1,82,2,5,"#ffb34a");rect(x+1,83,2,2,"#fff6af")
  }
  rect(179,84,17,11,"#573631");rect(180,85,15,9,"#976544");rect(181,86,6,6,"#efd69d");
  rect(189,88,5,5,"#dda875");rect(182,89,3,1,"#966555");rect(190,89,3,1,"#cf6141");
  rect(176, 59, 48, 15, "#30292c");
  rect(177, 60, 46, 13, "#9f4831");
  lettering("OFFICE", 200, 62, 1, "#ffe3a0", "#ffe3a0", 0);
  for (let x of [141, 257]) {
    rect(x, 76, 4, 23, "#533734");
    rect(x, 77, 2, 18, "#c08954");
  }
  for (let [x, y, k] of [[8, 7, "barrel"], [17, 6, "tire"], [8, 8, "tire"], [16, 7, "barrel"]]) {
    sprite(k, x * 16 + 8, y * 16 + 14, 1, k === "barrel" ? teal : null);
  }
  if (s.site === "river") {
    rect(0, 0, w * 16, h * 16, "#55b8bf30");
    for (let y = 46; y < h * 16 - 32; y++) {
      let x = 416 - r(4);
      rect(x, y, w * 16 - 28 - x, 1, "#477e88");
      rect(x, y, 3, 1, "#98cabc");
      if (r(3) === 0) rect(x + r(32), y, 5 + r(9), 1, "#86c1bd");
    }
    for (let y = 52; y < h * 16 - 33; y += 17) sprite("cactus", 407, y, 1, teal);
  }
  if (s.site === "campus") {
    rect(40, 145, 345, 135, "#75794250");
    for (let x = 40; x < 380; x += 16) {
      rect(x, 158, 15, 14, "#b49473");
      rect(x, 174, 15, 14, "#c8a379");
    }
    rect(138, 56, 123, 20, "#863e39");
    lettering("LIBRARY", 200, 61, 1, "#ffdca0", "#ffdca0", 1);
    for (let y = 60; y < 290; y += 36) {
      oval(36, y, 12, 12, "#525c3b");
      oval(34, y - 3, 10, 9, "#879342");
      oval(33, y - 5, 7, 5, "#a6ae5b");
    }
  }
  if (s.site === "plant") {
    rect(32, 145, 390, 133, "#443a4644");
    for (let x = 36; x < 421; x += 10) {
      rect(x, 148, 6, 3, "#f6b841");
      rect(x, 274, 6, 3, "#f6b841");
    }
    for (let i = 0; i < 3; i++) {
      let x = 352 + i * 32;
      rect(x, 54, 31, 56, "#353d42");
      rect(x + 3, 54, 25, 53, "#707677");
      oval(x + 15, 54, 13, 5, "#a19e89");
      rect(x+3,55,3,51,"#9ba394");rect(x+23,55,5,52,"#535a5c");
      rect(x,77,31,8,"#d47239");rect(x,77,31,1,"#fcb65c");
      for(let v of [60,72,90,105]){
        rect(x+1,v,29,2,"#454445");rect(x+1,v,29,1,"#9c9d86");
        for(let j=3;j<28;j+=7)rect(x+j,v,1,1,"#f4d5a2")
      }
      for(let j of [18,25])rect(x+j,55,2,52,"#39353a");
      for(let j=56;j<105;j+=4)rect(x+18,j,9,1,"#dcc699");
      rect(x+5,47,8,8,"#39353a");rect(x+6,47,5,6,"#777872");rect(x+4,46,10,2,"#53484b");
      rect(x+4,110,32,4,"#743d3144");
    }
  }
  if (s.peace) {
    for(let i=0;i<40;i++){
      const x=38+r(right-45),y=52+r(bottom-64);
      if((x>132&&x<267&&y<151)||Math.abs(y-168)<17)continue;
      grassPatch(x,y,5+r(9),true)
    }
    for(let x of [139,146,159,246,257]){
      for(let i=0;i<10+r(14);i+=2){
        rect(x,58+i,1,3,"#425c3f");
        rect(x-1+r(2)*2,58+i,3,2,i%4?"#849b42":"#b3bb57");
      }
    }
    if (s.site === "river" || s.site === "campus") {
      sprite("marcus", 105, 164, 1, teal);
      sprite("marcus", 121, 164, .84, sand);
    }
    if (s.site === "river") {
      line(166, 184, 239, 184, "#6a5144");
      for (let i = 0; i < 5; i++) rect(171 + i * 13, 185, 8, 7, i % 2 ? "#efa552" : "#fff0bf");
    }
  }
  // Layer crushed cars, tires and broken appliances into the static backdrop.
  if (D.locations[s.site].banks) for(const side of [-1,1]) {
    const edge=side<0?32:(s.site==="river"?26*16:right);
    for(let row=0;row<12;row++) {
      const y=70+row*15,depth=Math.round(4-Math.abs(row-6)*.52);
      for(let col=0;col<=depth;col++){
        const x=edge+side*(12+col*15+r(7));
        sprite(["pile","tire","icebox","fender","car"][r(5)],x,y+r(6),1.5+r(3)*.35,r(3)?null:sand);
      }
    }
  }
  c = ctx;
  return a;
}

function resize() {
  zoom = Math.max(2, Math.round(innerHeight / T.zoom));
  W = world.width = Math.ceil(innerWidth / zoom);
  H = world.height = Math.ceil(innerHeight / zoom);
  world.style.width = W * zoom + "px";
  world.style.height = H * zoom + "px";
  c = ctx;
  c.imageSmoothingEnabled = false;
  titleArt = sleepArt = null;
}

function px(o) {
  return [Math.round(o.x * 16 + 8), Math.round(o.y * 16 + 8)];
}

const beltArt=new Map();
function paintBelt(o,x,y){

  const code=o.r+":"+(o.inlet??o.r)+":"+!!o.on;
  if(!beltArt.has(code)){
    const tile=canvas(16,16),old=c;
    c=tile.getContext("2d");
    rect(0,0,16,16,"#25272c");
    for(const [r,sign] of [[o.inlet??o.r,-1],[o.r,1]]){
      c.save();c.translate(8,8);c.rotate(r*Math.PI/2);c.scale(sign,1);
      rect(-5,-6,13,12,"#536066");rect(0,-7,8,2,"#b69762");rect(0,5,8,2,"#876743");
      for(let i=0;i<8;i+=4)rect(i,-5,2,10,"#394246");
      c.restore();
    }
    c.save();c.translate(8,8);c.rotate(o.r*Math.PI/2);
    for(let i=-3;i<=3;i++)rect(4-Math.abs(i),i,2,1,o.on?"#ffce67":"#e05e49");
    c.restore();
    if(!o.on){
      rect(1,1,7,8,"#321c21");
      line(2,2,6,7,"#ff6654",2);line(6,2,2,7,"#ff6654",2);
    }
    c=old;beltArt.set(code,tile);
  }
  c.drawImage(beltArt.get(code),x-8,y-8);
}

// Rebuild only after topology or power changes. Draw loose cargo separately
// so a neighboring tile can never paint over a piece crossing its seam.
let beltLayer,beltLayout,hiddenBelt;
function drawBelts(loc){
  if(!net.belts.length)return;
  const skip=ghost?.type==="belt"?ghost.id:null;
  if(beltLayout!==net.belts || hiddenBelt!==skip){
    beltLayout=net.belts;
    hiddenBelt=skip;
    beltLayer=canvas(loc.w*16,loc.h*16);
    const old=c;
    c=beltLayer.getContext("2d");
    for(const o of net.belts)if(o.id!==skip)paintBelt(o,o.x*16+8,o.y*16+8);
    c=old;
  }
  c.drawImage(beltLayer,0,0);
  const offset=Math.round(16*((s.beltTime||0)/T.beltSeconds-1));
  for(const o of net.belts){
    if(!o.cargo||o.id===skip)continue;
    const [dx,dy]=directions[o.enter??o.r];
    const moving=o.on && o.enter!==undefined;
    const x=o.x*16+8+(moving?offset*dx:0),y=o.y*16+8+(moving?offset*dy:0);
    if(x+cam.x>=-8 && x+cam.x<W+8 && y+cam.y>=-8 && y+cam.y<H+8)
      sprite(o.cargo,x,y+4);
  }
}

function paintObject(o, preview = false) {
  let [x, y] = px(o),
    d = spec(o),
    [w, h] = size(o),
    id = o.type;
  if(id==="belt"&&!o.broken)return paintBelt(o,x,y);
  if (id==="bank") {
    if (!richBank(o)) {sprite("pile",x,y+5,1,sand,.25);return;}
    sprite("fender",x,y+2,1.3,sand);
    sprite("pile",x,y+7,1.1,sand);
    rect(x-6,y-10,12,3,"#ffbe49");
    for(let i=-5;i<6;i+=4) line(x+i,y-8,x+i+2,y-10,"#322932",2);
    return;
  }
  if (o.wreck) {
    sprite("pile", x, y + 6, .9, {
      o: "#73645e",
      t: "#554648",
      v: "#997952"
    });
    rect(x - 5, y - 5, 10, 2, "#ec6745");
    return;
  }
  if (d.floor) {
    sprite(id, x, y + 8);
    return;
  }
  if (d.line) {
    let color = d.line === "power" ? "#ffd556" : "#82d1ef";
    for (let [dx, dy] of dirs) if (get(o.x + dx, o.y + dy, d.line) || get(o.x + dx, o.y + dy)) {
      line(x - 1, y - 1, x - 1 + dx * 8, y - 1 + dy * 8, "#43332c", 3);
      line(x, y, x + dx * 8, y + dy * 8, color);
    }
    rect(x - 2, y - 2, 5, 5, "#423634");
    rect(x - 1, y - 1, 3, 3, color);
    return;
  }
  x += 8 * (w - 1);
  y += 8 * (h - 1);
  const impact = reduced.matches ? null : effects.find(e => e.id === o.id && e.age < T.bounce);
  const fall=impact?.type==="place" ? Math.max(0,1-impact.age/(T.bounce*.24)) : 0;
  let phase=impact?impact.age/T.bounce:1;
  let b=impact?Math.sin(phase*Math.PI*2)*(1-phase)*T.squash:0;
  if(fall)b=-fall*.1;
  const fullness = id === "pile" ? o.left/o.total : 0;
  const mass = Math.min(1, o.total/T.pile);
  let k = id === "pile" ? .54 + (.38 + .38*mass)*fullness : 1;
  if(!d.wall&&!d.screen)oval(x+3,y+6,Math.round(w*7*k),3,"#67362865");
  oval(x,y+6,Math.round(w*7*k),2,"#4e262c83");
  let color = id==="fast"?teal:null;
  if(id==="pile"){
    const variant=(o.x*3+o.y+o.total)%5;
    color=variant===3?teal:variant===4?sand:null;
    if (fullness>.4) {
      if (variant===0) id="fender";
      if (variant===1) id="icebox";
      if (variant>=2 && o.total>T.yield) {
        sprite("tire", x+4,y-2,k);
        sprite("barrel", x-4,y-1,k,color);
      }
    }
  }
  if (d.module) color = {
    v: {
      cpu: "#f4ac51",
      auto: "#8adebe",
      discount: "#ead76a",
      precision: "#e4aada"
    }[id]
  };
  if (id === "fast") id = "sorter";
  if (id === "eagle") {
    sprite(id, x, y + 8, 1);
    return;
  }
  if (id === "wagon") {
    sprite(id, x, y + 6, 1, o.broken ? sand : s.style.paint ? null : teal);
    if (o.broken) sprite("tire", x + 10, y + 9, .8);
    return;
  }
  if (id === "bed" || id === "hydro" || id === "utility") color = teal;
  if (id === "reinforced") color = {
    e: "#acdccc",
    s: "#699f92"
  };
  if (id === "pudding") color = {
    y: "#673632",
    o: "#794a39",
    t: "#4e302f"
  };
  if (id === "resin") color = {
    v: "#e3aac1",
    n: "#524268",
    u: "#926585"
  };
  if (id === "metalprint") color = {
    v: "#a7a291",
    u: "#716458",
    n: "#4d403c"
  };
  if (id === "greenhouse") rect(x - 16, y - 9, 32, 16, "#b3effc77");
  if (d.prints && s.style.finish) color = {
    v: "#e4bcdf",
    u: "#af7fb9",
    n: "#634476"
  };
  if (id === "computer" && s.style.name) {
    c.fillStyle = "#172127";
    c.font = "bold 6px monospace";
    let n = s.style.name,
      w = c.measureText(n).width;
    rect(x - w / 2 - 2, y - 17, w + 4, 8, "#1a2931");
    c.fillStyle = "#ffe292";
    c.fillText(n, x - w / 2, y - 11);
  }
  sprite(id, x, y+6-Math.round(fall*T.drop), k*(1+b)*w, color, k*(1-b)*h);
  if(preview)return;
  if(o.type==="pile"&&o.left>1&&!reduced.matches){
    const phase=(clock/T.glint+o.x*.61+o.y*.37)%1;
    if(phase<.115)spark(x+3,y-5,Math.round(3*Math.sin(phase/.115*Math.PI)));
  }
  if(d.wall||d.screen){
    // Join adjacent panels with a single continuous cap and shared steel posts.
    for(let u of [-1,1]){
      const n=get(o.x+u,o.y);
      if(n&&!n.wreck&&(spec(n).wall||spec(n).screen)){
        rect(x+(u<0?-8:6),y-8,2,3,"#4c382e");
        rect(x+(u<0?-8:6),y-8,2,1,"#ce9053")
      }
    }
    rect(x-8,y-8,16,1,"#e7b46f");
    rect(x-8,y+6,16,2,"#4a342f");
    rect(x-8,y+6,16,1,"#77503d");
    if(d.door){rect(x-6,y+5,12,3,"#a2643f");rect(x-5,y+6,10,1,"#ffd489")}
  }
  if (o.broken) {
    rect(x + 3, y - 12, 7, 8, "#772f2d");
    rect(x + 6, y - 11, 1, 4, "#ffdc64");
    rect(x + 6, y - 6, 1, 1, "#ffdc64");
  } else if (d.power) {
    rect(x + 3, y + 2, 2, 1, o.on ? "#87ff99" : "#ff6245");
    if (id === "computer" && o.on) {
      rect(x - 4, y - 6, 8, 4, "#80e5b0");
      let j = 0;
      for (let upgrade of keys(s.upgrades)) {
        rect(x - 5 + j * 3, y + 2, 2, 1, "#ffb14b");
        j++;
      }
    }
  }
  if (o.jobs.length && o.on) {
    let j = o.jobs[0];
    rect(x - 4, y - 4, 9, 1, "#e5df92");
    rect(x + Math.sin(clock * T.printerSpeed) * 4, y - 5, 2, 2, "#fafbe1");
    bar(x, y - 11, 1 - j.remaining / j.seconds);
  }
  if(o.type==="hopper"){
    const width=Math.round(9*o.loaded/hopper(o,"junk").capacity);
    rect(x-5,y-3,11,5,"#171d26");
    rect(x-4,y-2,width,3,o.on?"#87eaba":"#ff8b56");
    return;
  }
  if (o.type === "sorter") {
    if (o.level) {
      rect(x-9,y-8,4,12,"#162932");
      rect(x-8,y-7,2,9,"#73dac5");
      rect(x-8,y-6,2,2,"#ffedac");
    }
    if (o.level > 1) {
      rect(x+5,y-8,4,12,"#162932");
      rect(x+6,y-7,2,9,"#ffb643");
      rect(x-5,y-10,10,2,"#ffc965");
    }
    if (!o.on) {
      rect(x-5,y-24,10,9,"#391e26");
      sprite("power",x,y-15,.8);
      line(x-4,y-16,x+4,y-24,"#ff6649",2);
    }
  }
  if(o.installed && o.type!=="sorter"){
    if(modFactor(o,"timeFactor")!==1){
      line(x-9,y-6,x-3,y-11,"#efa148",2);
      rect(x-9,y-6,4,8,"#24313a");rect(x-8,y-5,2,5,"#79dbca");
    }
    if(modFactor(o,"bufferFactor")!==1){
      rect(x+4,y-7,6,12,"#272634");rect(x+5,y-6,4,10,"#b86635");
      for(let h of [-5,0])rect(x+4,y+h,6,2,"#efc771");
    }
  }
  if(o.upgrading){bar(x,y-14,1-o.upgrading.left/buildTime(o.upgrading.id));return;}
  if(o.elapsed && (o.loaded || !keys(d.input).length)){
    if((!d.power||o.on)&&fitsClimate(o)&&!reduced.matches){
      let tick=Math.floor(o.elapsed*T.workRate);
      // Machinery carries its own motion and a visible indicator of the current batch.
      if(id==="sorter"){
        for(let side of [-1,1]){
          let rot=tick*side*Math.PI/4;
          rect(x+side*2-2,y-3,4,4,"#353138");
          line(x+side*2-Math.cos(rot),y-1-Math.sin(rot),x+side*2+Math.cos(rot),y-1+Math.sin(rot),"#f5cb78");
        }
        rect(x-4+tick%7,y-9,2,2,"#ffcc77");
        if(tick%6<3)spark(x+9+tick%3,y-1-tick%3,1,"#fff9bb");
      }else rect(x-5+tick%9,y+3,2,1,"#affbd5");
    }
    bar(x,y-14,o.elapsed/cycleTime(o));
  }
  if (o.out) {
    let offset=o.elapsed?9:0;
    rect(x+offset-4,y-15,9,8,"#183035");
    rect(x+offset-3,y-14,7,6,"#98f1ac");
    line(x+offset-2,y-11,x+offset-1,y-10,"#17564a");
    line(x+offset-1,y-10,x+offset+2,y-13,"#17564a");
  }
}

function bar(x,y,n) {
  rect(x-10,y-1,20,5,"#19242c");
  rect(x-9,y,18,3,"#5c4c40");
  let w=Math.floor(18*clamp(n,0,1));
  rect(x-9,y,w,3,"#ff9c36");
  rect(x-9,y,w,1,"#ffe491");
  if(w)rect(x-10+w,y,1,3,"#fff2bd");
}

// Effects are presentation-only. Their trajectories never consume the campaign RNG.
function paintImpact(e){
  if(reduced.matches)return;
  const {x,y,big}=e;
  let t=e.age/(big?T.assembly:T.bounce);
  if(t>=1)return;
  c.save();
  if(big){
    // A tile-sized flash settles into four brackets and a rising fan of sparks.
    const spread=Math.round(8*Math.sin(t*Math.PI));
    const rx=e.w*8+3+spread,ry=e.h*8+2+spread;
    c.globalAlpha=Math.min(1,2*(1-t));
    brackets(x-rx,y-ry,2*rx,2*ry,7,3,"#94462e");
    brackets(x-rx,y-ry-1,2*rx,2*ry,7,2,"#fff299");
    for(let i=0;i<T.sparkCount;i++){
      const q=clamp((t-i%3*.052)*1.25,0,1);
      if(q===1||q===0)continue;
      const a=i*2.4,dx=Math.cos(a)*(e.w*6+T.scatter*(1-(1-q)**3)),
        dy=Math.sin(a)*T.scatter*.56-(16+i%4*4)*Math.sin(q*Math.PI);
      const X=x+dx,Y=y+dy;
      if(Math.abs(X-x)<8&&Math.abs(Y-y)<8)continue;
      if(i%3===0)spark(X,Y,Math.round((1-q)*3),"#fff9ca");
      else{
        rect(X,Y,2,2,"#b6522a");
        rect(X,Y-1,2,2,i%2?"#ffd95b":"#fff6b1");
      }
    }
  }
  const lift=big?clamp((t-.08)/.72,0,1):t;
  if(lift>0&&lift<1)for(let i=0;i<T.dust;i++){
    let sign=i%2?1:-1,dx=sign*(5+lift*T.scatter*(.55+i%4*.22));
    let dy=6+(i%5)-Math.sin(lift*Math.PI)*(3+i%4*2);
    let k=1+Math.floor((big?3:2)*(1-lift));
    c.globalAlpha=.92*(1-lift*lift);
    rect(x+dx-k,y+dy,2*k,k,"#9f5533");
    rect(x+dx-k,y+dy-1,2*k,k,i%3?"#ffcf7e":"#ffecad");
  }
  c.restore();
}

function drawGhost(loc){
  const o={...ghost,...hover},ok=testPlace(o,!!o.id);
  const col=ok?"#94ffb4":"#ff8574",shade=ok?"#17493b":"#7a252a";
  for(let i=0;i<loc.w;i++)for(let j=0;j<loc.h;j++)if(inside(i,j)){
    const x=i*16,y=j*16;
    rect(x,y,1,1,"#fff7c7ba");
    if(Math.abs(i-o.x)+Math.abs(j-o.y)<6){
      rect(x+1,y,15,1,"#fff7c744");rect(x,y+1,1,15,"#fff7c744");
    }
  }
  for(let [a,b] of tiles(o))rect(a*16,b*16,16,16,shade+"99");
  c.globalAlpha=.86;
  paintObject(o,true);
  c.globalAlpha=1;
  if(spec(o).cover){
    c.strokeStyle="#87e5f0";c.beginPath();c.arc(...px(o),16*spec(o).cover,0,Math.PI*2);c.stroke();
  }
  const [w,h]=size(o),x=o.x*16,y=o.y*16;
  rect(x,y,w*16,h*16,col+"35");
  brackets(x-3,y-3,w*16+6,h*16+6,8,4,shade);
  brackets(x-2,y-2,w*16+4,h*16+4,6,2,col);
  if(!ok){
    line(x+4,y+4,x+11,y+11,"#ffdfc4",2);
    line(x+4,y+11,x+11,y+4,"#ffdfc4",2);
  }
}

function sleepUntilDawn() {
  const before = count("thought"), run = s.run;
  morning(true, choice);
  closeMenu();
  if (s.run !== run) return;
  nightfall = {start:clock, earned:count("thought")-before, news:[]};
  $("hud").hidden = true;
  $("sleepScene").hidden = false;
  $("newDay").textContent = "Day " + s.day;
  $("skipNight").textContent = D.skipNight;
  $("notice").textContent = "";
}

function wakeAtDawn() {
  const {news} = nightfall;
  nightfall = null;
  $("sleepScene").hidden = true;
  $("hud").hidden = false;
  events.push(...news);
  drain();
}

function drawNight() {
  const t = clamp((clock-nightfall.start)/T.sleepSeconds,0,1);
  const dawn = t*t*(3-2*t);
  if (!sleepArt) sleepArt = drawTitle(true);
  c.drawImage(sleepArt,0,0);
  c.save();
  c.globalAlpha = 1-dawn;
  rect(0,0,W,H,"#101631ef");
  for (let i=0;i<T.floaters;i++) spark(i*137%W,(i*59)%(H/3),1,"#ffeab6");
  sprite("moon",W*.23,H*(reduced.matches?.26:.2+dawn*.3),3);
  c.restore();
  const n = Math.round(nightfall.earned * Math.min(1,t/T.scoreReveal));
  $("earned").textContent = "+"+n+" "+(n===1?"Thought":"Thoughts");
}

function draw() {
  if (nightfall) return drawNight();
  if (scene === "title") {
    if (!titleArt) titleArt = drawTitle();
    c.drawImage(titleArt,0,0);
    if(!reduced.matches)for(let i=0;i<14;i++){
      const t=(clock/T.shimmer+i*.31)%1;
      if(t<.18)spark((i%2?W*.76:W*.04)+i%5*W*.045,H*(.61+(i%3)*.095),Math.ceil(Math.sin(t/.18*Math.PI)*3))
    }
    return;
  }
  if (!terrain) terrain = drawTerrain();
  let [x, y] = px(s.player),
    loc = D.locations[s.site],
    offset = (z, n, len) => Math.round(n > len + 80 ? (n - len) / 2 : clamp(n / 2 - z, n - len - 40, 40));
  cam.x = offset(x, W, loc.w * 16) + Math.round(Math.cos(clock * T.impactSpeed) * shake);
  // Frame the office above Marcus, leaving the enamel HUD clear of the roof.
  const lead=clamp(112-H/2+96/zoom,14,H*.13);
  cam.y = offset(y-lead, H, loc.h * 16) + Math.round(Math.sin(clock * T.impactSpeed * .8) * shake);
  c.save();
  c.translate(cam.x, cam.y);
  c.drawImage(terrain,-320,-240);
  if(!reduced.matches)for(let i=0;i<4;i++){
    let u=(clock/T.smoke+i/4)%1,k=Math.round(1+u*3);
    c.globalAlpha=(1-u)*.45;
    oval(153+Math.sin(u*5+i)+u*12,41-u*24,k+1,k,"#ffe1ac")
  }
  c.globalAlpha=1;
  if(s.peace){sprite("swallow",222,58);sprite("swallow",234,58)}
  for (let o of s.objects) if (spec(o).floor) paintObject(o);
  for (let o of s.objects) if (spec(o).line) paintObject(o);
  for (let room of net.rooms) for (let k of room.cells) {
    let [a, b] = k.split(",");
    rect(a*16,b*16,16,16,"#f1b74933");
    if(net.room.get(key(+a,b-1))!==room)rect(a*16,b*16,16,3,"#43283269");
    if(net.room.get(key(a-1,+b))!==room)rect(a*16,b*16,2,16,"#44233144");
  }
  drawBelts(loc);
  for (let o of s.objects) if ((o.type!=="belt"||o.broken) && layer(o) === "solid" && ghost?.id !== o.id) paintObject(o);
  const focus=net.rooms.length?nearby():null;
  for (let room of net.rooms) {
    if(focus&&roomAt(focus)===room)continue;
    let [a, b] = room.cells[0].split(",");
    let label = room.name;
    c.font = "bold 6px monospace";
    let w = c.measureText(label).width;
    rect(a * 16 - 1, b * 16 - 12, w + 6, 9, "#1a3336ee");
    c.fillStyle = "#ffe6ab";
    c.fillText(label, a * 16 + 2, b * 16 - 5);
  }
  let walking = !!(stick?.dx||stick?.dy) || Object.values(pressed).some(Boolean),
    bob = walking ? Math.round(Math.sin(clock * T.walk)) : 0;
  oval(x, y + 6, 6, 2, "#4a2c2990");
  c.save();
  c.translate(x, y);
  if (pressed.a || pressed.arrowleft) c.scale(-1, 1);
  sprite("marcus", 0, 6 + bob, 1);
  if(s.tools.luck)sprite(s.tools.luck,-4,5+bob,.85);
  if(s.tools.speed)sprite(s.tools.speed,6,4+bob,1);
  c.restore();
  if (gathering) {
    const o=gathering.pile, progress=(o.type==="bench"?s.nails?.time||0:o.held||0)/holdTime(o);
    c.save();
    for (const [fraction,color,width] of [[1,"#192731",4],[progress,"#ffdc73",2]]) {
      c.strokeStyle=color;
      c.lineWidth=width;
      c.beginPath();
      c.arc(x,y-19,5,-Math.PI/2,Math.PI*(2*fraction-.5));
      c.stroke();
    }
    c.restore();
    if (o.type!=="river" && o.type!=="bench" && !richBank(o)) bar(x,y-29,1-remaining(o)/gathering.total);
  }
  if(ghost) {
    for(const p of trail) rect(p.x*16,p.y*16,16,16,testPlace({...ghost,...p})?"#82ffab88":"#ff716288");
    drawGhost(loc);
  }
  if(!s.danger.battle)for(let e of effects)paintImpact(e);
  c.restore();
  if (s.danger.battle) drawWave(s.danger.battle);
  if(!s.danger.battle&&!reduced.matches){
    for(let i=0;i<T.floaters;i++){
      const x=(i*137+clock*T.wind*.5)%W,y=(i*59+Math.sin(i+clock*.8)*6+clock)%H;
      rect(x,y,1,1,"#ffe99d88")
    }
  }
  if (s.peace&&!reduced.matches) {
    for (let i = 0; i < T.petals; i++) {
      let x = (i * 91 + clock * T.wind + Math.sin(clock + i) * 6) % W,
        y = (i * 43 + clock * 3 + Math.sin(i * 7 + clock) * 4) % H;
      rect(x, y, 2, 1, i % 2 ? "#f6d36e" : "#e1e49c");
    }
  }
  let night = clamp((Math.abs(hour() - 12) - 5) / 4, 0, 1);
  if(night){
    rect(0,0,W,H,"rgba(28,30,75,"+night*T.tint+")");
    for(const x of [157,239]){
      const X=x+cam.x,Y=87+cam.y;
      const light=c.createRadialGradient(X,Y,1,X,Y,29);
      light.addColorStop(0,"rgba(255,208,98,"+night*.67+")");
      light.addColorStop(1,"#ffa23800");
      rect(X-29,Y-29,58,58,light);
    }
  }
}
// Outcome playback never rolls dice or changes damage.

function drawWave(b) {
  let p = Math.min(1, b.elapsed / duration(b)),
    wave = D.waves[b.type],
    north = b.edge === "north",
    east = b.edge === "east",
    N = wave.leader ? T.party : T.raiders;
  rect(0,0,W,H,wave.leader?"#410d2a6b":"#501c243d");
  const veil=c.createRadialGradient(W/2,H/2,H*.15,W/2,H/2,W*.6);
  veil.addColorStop(0,"#30102300");veil.addColorStop(1,"#3113239c");
  rect(0,0,W,H,veil);
  for (let i = 0; i < N; i++) {
    let v = (i + 1) / (N + 1),
      run = clamp(p / T.approach - i * .024, 0, 1) - clamp((p - 1 + T.retreat) / T.retreat, 0, 1);
    let x = north ? W * v : (east ? W + 8 : -8) + (east ? -1 : 1) * run * W * (.27 + .032 * (i % 3));
    let y = north ? run * H * .54 : H * v;
    if(!reduced.matches){
      for(let j=0;j<4;j++){
        const t=(b.elapsed*2+i*.4+j*.25)%1;
        c.globalAlpha=(1-t)*.65;
        const dx=north?Math.cos(i*j)*3:(east?1:-1)*(6+18*t);
        oval(x+dx,y+5-(north?20*t:t*4)+j%2*2,2+Math.round(t*3),1+Math.round(t),"#efb270");
      }
      c.globalAlpha=1;
    }
    if (wave.leader && i === Math.floor(N / 2)) {
      rect(x - 10, y - 17, 20, 26, "#712532");
      sprite("marcus", x, y + 9, 1.7, {
        o: "#ffcc65",
        y: "#fff6cf",
        t: "#d45425",
        v: "#352a48",
        u: "#362539"
      });
      sprite("flag", x + 12, y - 8, 1.35);
    } else {
      oval(x, y + 5, 6, 2, "#38223488");
      sprite("raider",x,y+5+Math.sin(T.runSpeed*b.elapsed+i)*1.5,1);
    }
    if(p>.27&&p<.8){
      const f=(p*T.volley+i*.29)%1;
      const dx=W/2-x,dy=H/2-y,dist=Math.max(1,Math.hypot(dx,dy)),X=x+dx*f,Y=y+dy*f;
      line(X,Y,X-dx/dist*10,Y-dy/dist*10,"#ed7235",2);
      line(X,Y,X-dx/dist*7,Y-dy/dist*7,"#ffeda8",1);
      rect(X,Y,2,2,"#fff7d2");
    }
  }
  if (p > T.fireStart) for (let id of b.hit) {
    let [a, d] = px(find(id)),
      x = a + cam.x,
      y = d + cam.y;
    if(!reduced.matches){
      for(let i=0;i<5;i++){
        const f=(b.elapsed/T.smoke*2+i*.2)%1;
        c.globalAlpha=.7*(1-f);
        let u=x+10*f+Math.sin(i*2)*3,v=y-9-f*31;
        oval(u,v,3+Math.round(f*4),3+Math.round(f*3),"#44303b");
        rect(u-5,v+4,1,2,"#ffcf5d")
      }
      c.globalAlpha=1;
    }
    for (let i = -5; i <= 5; i++) {
      let h = 5 + Math.sin(b.elapsed * 14 + i) * 3 + 5 - Math.abs(i);
      rect(x + i, y - h, 2, h, "#f1612e");
      rect(x+i,y-h*.67,1,h*.67,"#ffbc3a");
      rect(x+i,y-h*.35,1,h*.35,"#fff5a6");
    }
  }
}

function battleUI() {
  let b = s.danger.battle,
    active = !!b;
  if ($("battle").hidden === active) {
    for (let id of ["hint", "stats", "dock", "prompt", "risk"]) $(id).hidden = active;
    $("battle").hidden = !active;
  }
  if (!b) return;
  $("pickup").hidden=true;
  $("notice").textContent = "";
  let d = D.waves[b.type],
    html = '<div class="tag">'+d.name+' · From the '+b.edge+'</div><div class="matchup"><b>Defense '+b.defense+'</b><small>vs</small><b>Strength '+
      (b.elapsed>duration(b)*T.scoreReveal?b.roll:"~"+b.estimate)+'</b></div>';
  if (d.leader) html = '<h1>★ The last shift ★</h1>' + html;
  if ($("battle").dataset.label !== html) {
    $("battle").innerHTML = html;
    $("battle").dataset.label = html;
  }
  if (b.elapsed >= duration(b) && menu !== "report") {
    if (d.leader && b.won) {
      panel("report", "The Foreman fell", '<div class="stack"><h2>Defense ' + b.defense + ' • The Foreman ' + b.roll + '</h2><p>The dust settles. For a while you wait for a second horn. Instead, somebody down the road starts whistling.</p><p>It’s over. No more raids. No more rationing. Take the wagon anywhere, or stay and put a little paint on something.</p>' + btn("Listen to the quiet", "report", "primary") + '</div>', "Run won • Sandbox unlocked", "report");
      return;
    }
    let lost = b.hit.map(id => spec(find(id)).name).join(", ");
    panel("report", d.name + "  /  " + (b.won ? "Line held" : "Breached"), '<div class="stack"><div class="card"><h2>' + b.edge.toUpperCase() + ' • Defense ' + b.defense + ' vs ' + b.roll + '</h2><p>Estimated strength ' + b.estimate + ' • Health lost ' + b.injury + '</p></div><p>' + (lost ? 'Wreckage • ' + lost + '. Press E there to rebuild for ' + T.rebuild + ' junk each.' : 'Everything is still standing. Including me.') + '</p><p>' + (d.fire ? "Firebrands reach exposed flammables. Cover them with dirt, water barrels or sand." : "Place defenses closest to the " + b.edge + " edge. They count for that side.") + '</p>' + btn(s.health ? "Back to the yard" : "Wake up", "report", "primary") + '</div>', "The junkyard keeps the score.", "report");
  }
}

function risk() {
  if (s.peace) {
    let text = "The quiet  •  " + D.locations[s.site].name;
    if ($("risk").textContent !== text) {
      $("risk").textContent = text;
      $("risk").dataset.text = text;
    }
    return;
  }
  let w = s.danger.warning,
    edge = D.locations[s.site].edge;
  let html = !edge ? '<span class="gold">◆</span> '+D.locations[s.site].name : '<span class="gold">Threat ' + threat() + '</span> • ' + edge.toUpperCase() + ' guard ' + rating(edge);
  if (edge && !w && s.danger.exposure) html += ' <small>• Notice ' + Math.min(T.exposure, s.danger.exposure) + '/' + T.exposure + '</small>';
  if (w) html += '<div class="bad">' + D.waves[w.type].name + ' ~' + w.estimate + ' • Day ' + w.day + ' · ' + w.edge + '</div>' + (D.waves[w.type].fire ? "Gasoline rag found • Cover flammables" : "");
  if (s.site === "campus" && count("pudding")) html += '<div>Pudding ' + count("pudding") + ' • ' + s.diet + ' nights</div>';
  if (s.site === "river" && s.day % T.season === 0) html += '<div>Frost • Outdoor plots dormant</div>';
  if (s.diet >= T.fatigue) html += '<div class="bad">Pudding Fatigue • −' + T.penalty + ' Thoughts</div>';
  if (s.reading && s.site === "campus") html += '<div>Reading • ' + s.reading.left + ' nights</div>';
  if (html !== $("risk").dataset.text) {
    $("risk").innerHTML = html;
    $("risk").dataset.text = html;
  }
}
