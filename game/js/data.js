"use strict";
// A content row can override any default or take its numbers from TUNING.

function table(group, rows) {
  for (const [id, data] of Object.entries(rows)) {
    const balance = TUNING[group][id] || {};
    const defaults = group === "objects" ? {
      recipe: {},
      parts: null,
      printer: null,
      power: 0,
      footprint: [1, 1],
      threat: 0,
      flammable: false
    } : {};
    const row = rows[id] = {
      ...defaults,
      ...balance,
      ...data
    };
    if (data.requires) row.unlock = {
      cost: row.cost,
      requires: data.requires
    };
  }
  return rows;
}
const TUNING={
 // Recipes, machine rates, loads and ratings
 objects:{
  // Wearable salvage tools. Time multiplies each resource hold.
  hook:{cost:2,recipe:{junk:4},timeFactor:.8},
  claw:{cost:4,recipe:{junk:6,metal:2},timeFactor:.6},
  apron:{cost:2,recipe:{junk:4},findChance:.10},
  magnet:{cost:4,recipe:{junk:6,copper:1},findChance:.18},
  hopper:{recipe:{junk:4},input:{junk:1},capacity:50,seconds:4.5,power:1,threat:1}, // one junk per release
  belt:{recipe:{},bundle:5,power:1,threat:0}, // five powered belt tiles per kit
  bin:{recipe:{junk:3},threat:1}, // unpowered bulk storage
  bench:{recipe:{junk:3},threat:1}, // hand-built bench
  pikes:{recipe:{junk:2},defense:2},
  fence:{recipe:{junk:3},defense:3},
  bow:{recipe:{junk:2},defense:7,cost:3},
  reinforced:{recipe:{metal:2},defense:14,cost:5},
  dirt:{recipe:{junk:1},cover:1},
  barrel:{recipe:{junk:2,water:1},cover:3},
  sand:{recipe:{junk:2},cover:2},
  books:{stock:{thought:3}},
  pudding:{stock:{pudding:1}},
  resin:{recipe:{metal:3,plastic:4},power:3,threat:4,cost:4},
  lens:{recipe:{copper:2},threat:3,supply:12,cost:3},
  floor:{recipe:{junk:1},bundle:8},
  wall:{recipe:{junk:1},bundle:8},
  door:{recipe:{junk:1},bundle:3},
  bed:{recipe:{junk:3},threat:2,cost:3},
  turbine:{recipe:{metal:2},threat:2,supply:8,cost:3},
  extra:{recipe:{metal:3},power:2,threat:2,cost:4},
  hydro:{recipe:{metal:2},power:2,threat:6,input:{water:1},output:{food:5},seconds:12,cost:3},
  greenhouse:{recipe:{junk:3},threat:2,input:{water:1},output:{food:5},seconds:17,cost:3},
  storage:{recipe:{junk:2},threat:2,cost:2},
  utility:{recipe:{copper:2},threat:2,cost:3},
  wagon:{recipe:{junk:6,metal:2},cost:3},
  rack:{recipe:{metal:3},cost:5},
  metalprint:{recipe:{metal:5,copper:2},power:4,threat:9,cost:5},
  salvage:{stock:{metal:2,plastic:2,copper:1}},
  stock:{stock:{filament:1}},
  pile:{stock:{junk:1}},
  peaches:{stock:{food:1}},
  jugs:{stock:{water:1}},
  computer:{power:1,repair:{junk:3}},
  printer:{power:2,repair:{junk:3}},
  propane:{supply:12},
  cable:{recipe:{junk:1},batch:2},
  pipe:{recipe:{junk:1},batch:2},
  crank:{recipe:{junk:3},supply:6},
  sorter:{recipe:{junk:2},capacity:5,power:1,threat:1,input:{junk:3},seconds:12,cost:1},
  spool:{recipe:{junk:2},threat:1,input:{plastic:2},output:{filament:3},seconds:10,cost:2},
  fast:{recipe:{junk:3,metal:2},power:3,threat:5,input:{junk:2},output:{metal:4,copper:2,plastic:4},seconds:4,cost:4},
  collector:{recipe:{junk:3},threat:1,input:{},output:{water:2},seconds:18,cost:2},
  garden:{recipe:{junk:2},threat:1,input:{water:1},output:{food:3},seconds:20,cost:2},
  solar:{recipe:{junk:6},threat:2,supply:6,cost:4},
  cpu:{recipe:{junk:1},threat:1,cost:2},
  auto:{recipe:{copper:1},threat:2,cost:3},
  discount:{recipe:{metal:2},threat:3,cost:4},
  precision:{recipe:{copper:2},threat:4,cost:5}
 },
 minimumBuild:10, // minimum active seconds for a paid machine modification
 modifications:{
  // Per-device cycle or buffer multiplier, price and installation seconds
  collectorDrive:{"thought":3,"recipe":{"junk":5,"metal":1},"seconds":15,"tier":2,"timeFactor":0.5},
  collectorRack:{"thought":2,"recipe":{"junk":4},"seconds":10,"tier":1,"bufferFactor":2},
  gardenDrive:{"thought":3,"recipe":{"junk":5,"metal":1},"seconds":15,"tier":2,"timeFactor":0.5},
  gardenRack:{"thought":2,"recipe":{"junk":4},"seconds":10,"tier":1,"bufferFactor":2},
  greenhouseDrive:{"thought":3,"recipe":{"junk":5,"metal":1},"seconds":15,"tier":2,"timeFactor":0.5},
  greenhouseRack:{"thought":2,"recipe":{"junk":4},"seconds":10,"tier":1,"bufferFactor":2},
  spoolDrive:{"thought":3,"recipe":{"junk":5,"metal":1},"seconds":15,"tier":2,"timeFactor":0.5},
  spoolRack:{"thought":2,"recipe":{"junk":4},"seconds":10,"tier":1,"bufferFactor":2},
  fastDrive:{"thought":3,"recipe":{"junk":5,"metal":1},"seconds":15,"tier":2,"timeFactor":0.5},
  fastRack:{"thought":2,"recipe":{"junk":4},"seconds":10,"tier":1,"bufferFactor":2},
  metalprintDrive:{"thought":3,"recipe":{"junk":5,"metal":1},"seconds":15,"tier":2,"timeFactor":0.5},
  metalprintRack:{"thought":2,"recipe":{"junk":4},"seconds":10,"tier":1,"bufferFactor":2},
  resinDrive:{"thought":3,"recipe":{"junk":5,"metal":1},"seconds":15,"tier":2,"timeFactor":0.5},
  resinRack:{"thought":2,"recipe":{"junk":4},"seconds":10,"tier":1,"bufferFactor":2},
  drum:{thought:2,recipe:{junk:4},seconds:10,level:1,tier:2}, // sorter stage one
  twin:{thought:3,recipe:{junk:6,metal:1},seconds:15,level:2,tier:3} // sorter stage two
 },
 sorting:{
  weights:{metal:45,plastic:35,copper:20},
  protection:true, // boost the relative weight after every miss until the material drops
  missFactor:1.08,
  levels:[
   {amount:[80,17,3],bonus:0},
   {amount:[60,30,10],bonus:.25,tier:2},
   {amount:[40,40,20],bonus:.50,tier:3}
  ],
  legacy:{junk:2,output:{metal:2,copper:1,plastic:2}} // preserve inputs and finished batches from older saves
 },
 // Strength and loss limits
 waves:{
  leader:{base:38,damage:3,injury:24},
  scout:{base:3,injury:4},
  patrol:{base:8,damage:1,injury:9},
  raid:{base:14,damage:2,injury:15},
  fire:{base:16,damage:2,injury:16}
 },
 // Cosmetic Thought costs
 keepsakes:{
  paint:{cost:5},
  finish:{cost:5},
  name:{cost:3},
  eagle:{cost:8},
  flag:{cost:3}
 },
 // Translation times and rewards
 books:{
  manual:{nights:3,prize:12},
  history:{nights:2,prize:9},
  botany:{nights:3,prize:14}
 },
 // Travel days
 locations:{
  campus:{days:2},
  river:{days:1,junk:150,richDays:2,nightly:40,spillCap:80},
  plant:{days:2},
  yard:{days:1,junk:210,richDays:2,nightly:40,spillCap:80}
 },
 assembly:.72, // seconds of impact dust, ring and sparks
 sparkCount:12, // steel sparks in a full build
 drop:6, // settling distance in art pixels
 glint:3.6, // seconds between salvage glints
 smoke:1.9, // seconds per smoke puff
 shimmer:4.8, // title sparkle cycle
 floaters:21, // sunlit motes
 workRate:9, // gearbox frames per second
 filing:1.12, // completed puzzle display in seconds, interruptible
 snap:.22, // pulse on a locked piece
 reveal:1.18, // unlock flash in seconds
 low:2, // low-supply alert
 discount:1, // bargain chip savings
 fade:.009, // oscillator attack seconds
 release:1.6, // note length multiplier
 rise:14, // pickup text pixels per second
 printerSpeed:7, // print head oscillation
 impactSpeed:80, // camera vibration speed
 wind:7, // quiet-yard drift
 runSpeed:26, // raider gait
 volley:7, // bolt volleys per encounter
 scoreReveal:.6, // portion elapsed at reveal
 approach:.44, // fraction spent approaching
 retreat:.24, // fraction spent leaving
 fireStart:.38, // fraction before damage appears
 exposure:92, // accrued visibility before the leader
 leadDays:3, // days to prepare for the Foreman
 finalDuration:8, // finale seconds
 beat:.235, // motif tempo in seconds
 party:10, // leader entourage
 petals:26, // drifting leaves after victory
 metalKit:{metal:2}, // reinforced kit
 resinKit:{plastic:2}, // fine kit
 loud:5, // extra metal printer threat
 hidden:.33, // enclosed hydroponics visibility
 screen:.5, // threat hidden by each perimeter wall
 maxScreen:.5, // maximum concealed fraction
 industry:1.5, // plant visibility
 minimum:2, // minimum camp visibility for scouts
 cadence:5, // base days between attacks
 pressure:8, // threat per lost day
 warning:1, // days of advance warning
 fireAfter:3, // completed waves before fire
 waveFactor:.45, // threat contribution to strength
 roll:.14, // strength variation
 rebuild:3, // junk per wreck
 assault:5, // battle presentation seconds
 raiders:6, // figures in standard wave
 fatigue:3, // consecutive pudding days
 penalty:2, // lost Thoughts per night
 pudding:14, // giant cans per cache
 health:100, // full health
 damage:16, // daily injury per empty supply
 heal:6, // health recovered after a full supper
 refund:.8, // fraction refunded after knock-out
 slots:6, // wagon cargo stacks
 rackSlots:4, // additional cargo stacks
 stack:12, // units per cargo stack
 cold:.5, // riverside solar output
 season:3, // riverside frost every nth day
 bedBonus:3, // extra bedroom ideas
 techSpeed:.35, // per additional printer
 efficiency:.5, // utility load multiplier
 storage:5, // extra hopper batches per storehouse
 seed:7631, // repeatable new yard
 day:300, // real seconds per day
 sleepSeconds:3, // night to morning, including Thought arrivals
 dawn:6, // starting hour
 night:19, // solar cutoff
 speed:4.1, // tiles per second
 reach:1.62, // interaction distance
 radius:.26, // player collision
 start:{food:4,water:4,filament:5}, // Marcus's pockets
 pile:15, // pieces in a standard full pile
 yield:3, // pieces per old grab and per inspiration roll
 touch:{lift:60,dead:9,radius:44}, // finger clearance and stick dead zone / travel in CSS pixels
 nails:{first:45,second:75,third:120,repeat:180,tap:2,volume:.15}, // seconds per idea, tap spacing and gain
 spillSize:8, // junk in each overnight slide
 beltSeconds:.5, // seconds per tile
 binCapacity:200, // mixed pieces stored
 baseFind:.05, // bonus material chance per ordinary junk piece without a tool
 hold:{bank:10,junk:3,metal:3,copper:3,plastic:3,filament:3,water:3,food:3,pudding:3,thought:3}, // seconds per loose piece
 junkLimit:210, // loose junk that can be carried, one full starting yard
 cache:6, // servings per cache
 fuel:7, // days per tank
 ration:1, // daily food and water
 thoughts:3, // ideas per sleep
 chance:.055, // inspiration on work
 firstJob:2, // Thoughts for first useful output by device type per run
 milestone:10, // identical builds per award
 reward:4, // achievement Thoughts
 print:5, // base seconds per tier
 prep:2, // file setup seconds
 boost:2, // processor and optional slicing speed
 kit:{filament:1}, // basic print materials
 crank:90, // crank seconds
 hopper:5, // buffered batches
 queue:8, // jobs per printer
 squash:.26, // sprite compression
 bounce:.32, // impact seconds
 dust:11, // particles
 scatter:17, // dust speed
 nudge:2, // camera impact in pixels
 popup:1.25, // floating text seconds
 notice:3, // toast seconds
 step:.04, // maximum simulation step
 cap:.1, // max real frame seconds
 volume:.065, // synth gain
 note:.09, // note spacing
 hum:.55, // low note duration
 tint:.48, // midnight opacity
 walk:12, // walk frames per second
 zoom:248, // target viewport height in pixels of art
};
const DATA={
 modifications:table("modifications",{
  collectorDrive:{"device":"collector","name":"Tin fins","desc":"Cycle 18 s → 9 s"},
  collectorRack:{"device":"collector","name":"Rain barrel","desc":"Output buffer 5 → 10 batches"},
  gardenDrive:{"device":"garden","name":"Mirror stakes","desc":"Cycle 20 s → 10 s"},
  gardenRack:{"device":"garden","name":"Harvest crate","desc":"Output buffer 5 → 10 batches"},
  greenhouseDrive:{"device":"greenhouse","name":"Salvaged skylight","desc":"Cycle 17 s → 8.5 s"},
  greenhouseRack:{"device":"greenhouse","name":"Pantry rack","desc":"Output buffer 5 → 10 batches"},
  spoolDrive:{"device":"spool","name":"Pedal drive","desc":"Cycle 10 s → 5 s"},
  spoolRack:{"device":"spool","name":"Reel tree","desc":"Output buffer 5 → 10 batches"},
  fastDrive:{"device":"fast","name":"Chain drive","desc":"Cycle 4 s → 2 s"},
  fastRack:{"device":"fast","name":"Ore bins","desc":"Output buffer 5 → 10 batches"},
  metalprintDrive:{"device":"metalprint","name":"Twin nozzles","desc":"Print time 100% → 50%"},
  metalprintRack:{"device":"metalprint","name":"Job carousel","desc":"Queue 8 → 16 jobs"},
  resinDrive:{"device":"resin","name":"Curing lamps","desc":"Print time 100% → 50%"},
  resinRack:{"device":"resin","name":"File rack","desc":"Queue 8 → 16 jobs"},
  drum:{device:"sorter",name:"Magnetic drum",desc:"Extra material 0% → 25%. One / two / three units 80 / 17 / 3% → 60 / 30 / 10%."},
  twin:{device:"sorter",name:"Twin chutes",requires:"drum",desc:"Extra material 25% → 50%. One / two / three units 60 / 30 / 10% → 40 / 40 / 20%."}
 }),
 sorterStages:["Standard","Magnetic drum","Twin chutes"],
 skipNight:"Press any key to wake up",
 researchGroups:["Unlockable","Locked","Already unlocked"],
 loadKeys:"← → Adjust &nbsp; ↑ Max &nbsp; ↓ Min &nbsp; Enter Load",
 starterOrder:['sorter','spool','collector','garden','wagon','crank','cable','pipe','solar','fast'],
 items:{pudding:"Pudding",junk:"Junk",metal:"Metal",copper:"Copper",plastic:"Plastic",filament:"Filament",food:"Food",water:"Water",thought:"Thoughts"},
 keepsakes:table("keepsakes",{
  paint:{name:"Wagon paint",desc:"Sunset enamel. Positively irresponsible."},
  finish:{name:"Printer finish",desc:"A lilac finish for every printer."},
  name:{name:"Name the computer",desc:"It has earned a proper name."},
  eagle:{name:"Airbrushed outhouse",desc:"An eagle soaring over a mountain. As nature intended."},
  flag:{name:"Porch pennant",desc:"Nothing to signal. Just a nice breeze."}
 }),
 endings:{yard:"Vines in the office. A sparrow filed a claim on the cot. I approved it.",river:"Someone put up a clothesline by the water. There are little socks on it.",plant:"Scavenged down to the bolts. Someone left the smallest wrench on a clean rag.",campus:"The courtyard has a reading group now. I brought pudding. Nobody clapped."},
 objects:table("objects",{
  eagle:{name:"Eagle outhouse",desc:"An airbrushed eagle flying over the mountain.",tier:0,footprint:[2,1],decor:true},
  flag:{name:"Pennant",desc:"Flying for absolutely no reason.",tier:0,decor:true},
  pikes:{name:"Pikes",desc:"A little edge protection.",tier:1,category:"guard"},
  fence:{name:"Perimeter wall",desc:"Reduces visibility and guards the nearest side.",tier:0,category:"guard",screen:true},
  bow:{name:"Crossbow",desc:"Protects the closest edge.",tier:2,parts:"kit",printer:"pla",category:"guard",requires:["sorter"]},
  reinforced:{name:"Reinforced crossbow",desc:"High defense for the nearest edge.",tier:3,parts:"metalKit",printer:"metal",category:"guard",requires:["bow","metalprint"]},
  dirt:{name:"Firebreak",desc:"Bare dirt. Covers one tile around it.",tier:0,category:"guard",floor:true},
  barrel:{name:"Water barrel",desc:"Covers three tiles against fire.",tier:1,category:"guard"},
  sand:{name:"Sand bucket",desc:"Covers two tiles against fire.",tier:1,category:"guard"},
  library:{name:"Library",desc:"Every book is in Spanish. Luckily, the nights are long.",tier:0,fixed:true},
  books:table("books",{
  manual:{name:"Manual de impresión"},
  history:{name:"Historia del mundo"},
  botany:{name:"Flores y frutos"}
 }),
  pudding:{name:"Giant pudding cans",desc:"Chocolate. Institutional. Possibly structural.",tier:0},
  resin:{name:"Resin printer",desc:"Translate the library manual first. Fine parts and PLA support.",tier:4,parts:"kit",printer:"pla",category:"work",prints:"resin",region:"campus",manual:true,requires:[]},
  lens:{name:"Resin sun tracker",desc:"A solar array twice as strong as a regular panel.",tier:3,parts:"resinKit",printer:"resin",category:"lines",requires:["resin"]},
  floor:{name:"Floor",desc:"Decking for outdoor plots or room interiors.",tier:0,parts:"kit",printer:"pla",flammable:true,category:"room",floor:true},
  wall:{name:"Car-door wall",desc:"Encloses a room. Run a cable or pipe to the wall.",tier:0,parts:"kit",printer:"pla",flammable:true,category:"room",wall:true},
  door:{name:"Door",desc:"Walk through. Keeps the weather out.",tier:0,parts:"kit",printer:"pla",flammable:true,category:"room",wall:true,door:true},
  bed:{name:"Spring bed",desc:`Sleep here inside a closed ring of walls and a door for +${TUNING.bedBonus} Thoughts.`,tier:2,parts:"kit",printer:"pla",flammable:true,category:"room",bed:true,requires:[]},
  turbine:{name:"River turbine",desc:"Riverside plans. Continuous power on the east bank.",tier:2,parts:"kit",printer:"pla",category:"lines",region:"river",requires:[]},
  extra:{name:"Second printer",desc:"A PLA rig. Every extra printer in a tech bay adds speed.",tier:2,parts:"kit",printer:"pla",category:"room",prints:"pla",requires:["sorter"]},
  hydro:{name:"Hydroponics",desc:"Grow food inside a room. Needs water and power.",tier:2,parts:"kit",printer:"pla",category:"room",indoor:true,requires:["garden"]},
  greenhouse:{name:"Greenhouse",desc:"Outdoor decking only. Works through the cold.",tier:2,parts:"kit",printer:"pla",footprint:[2,1],flammable:true,category:"room",outdoor:true,requires:["garden"]},
  storage:{name:"Stock shelves",desc:"In a storehouse, increase every hopper by five batches.",tier:2,parts:"kit",printer:"pla",flammable:true,category:"room",requires:[]},
  utility:{name:"Transformer",desc:"A utility room halves loads above one power.",tier:2,parts:"kit",printer:"pla",category:"room",requires:[]},
  wagon:{name:"Wagon",desc:"Research, print and repair the wagon in the southeast lot.",tier:2,parts:"kit",printer:"pla",footprint:[2,1],flammable:true,category:"road",fixed:true,requires:["sorter"]},
  rack:{name:"Wagon rack",desc:"Fit four more cargo slots. Place beside the wagon.",tier:3,parts:"kit",printer:"pla",category:"road",requires:["wagon"]},
  metalprint:{name:"Metal deposit printer",desc:"Loud. Prints metal parts and basic polymer kits.",tier:3,parts:"kit",printer:"pla",footprint:[2,1],category:"work",prints:"metal",region:"plant",requires:["sorter"]},
  river:{name:"River pump",desc:"Free water. Connect pipes or draw a jug with E.",tier:0,waterSource:true,fixed:true},
  salvage:{name:"Sorted bin",desc:"The last shift left the good stuff.",tier:0},
  stock:{name:"Print supplies",desc:"Someone stocked up for the end.",tier:0},
  bank:{name:"Scrap slide",desc:"The loose stuff on top goes first.",fixed:true,flammable:false,tier:0,threat:0},
  hook:{name:"Gutter hook",desc:"A bent gutter saves my back. Gather in 2.4 seconds, or 8 at a slide.",tier:1,category:"tools",tool:"speed",parts:"kit",printer:"pla",requires:[],threat:0,flammable:false},
  claw:{name:"Salvage claw",desc:"Five fingers and a spare. Gather in 1.8 seconds, or 6 at a slide.",tier:2,category:"tools",tool:"speed",parts:"kit",printer:"pla",requires:["hook"],threat:0,flammable:false},
  apron:{name:"Pocket apron",desc:"Pockets for the things that fall out of my pockets. 10% bonus finds in ordinary junk.",tier:1,category:"tools",tool:"luck",parts:"kit",printer:"pla",requires:[],threat:0,flammable:true},
  magnet:{name:"Magnet satchel",desc:"Collects loose change and the occasional hinge. 18% bonus finds in ordinary junk.",tier:2,category:"tools",tool:"luck",parts:"kit",printer:"pla",requires:["apron"],threat:0,flammable:true},
  hopper:{name:"Junk hopper",desc:"Load once. Point a belt away from the chute to send junk to a sorter.",tier:1,parts:"kit",printer:"pla",category:"freight",flammable:false},
  belt:{name:"Conveyor",desc:"Drag a line away from output or into an input. One power per tile. Touching belts share a connection.",tier:0,parts:"kit",printer:"pla",category:"freight",flammable:false},
  bin:{name:"Storage bin",desc:"One big box. Take a whole stack at once, no power required.",tier:1,parts:"kit",printer:"pla",category:"freight",flammable:true},
  bench:{name:"Nail bench",desc:"Hold to straighten bent nails. Thoughts come slower as the day wears on.",tier:0,category:"work",flammable:true},
  pile:{name:"Junk pile",desc:"Never two of the same screw.",tier:0},
  peaches:{name:"Canned peaches",desc:"Still in heavy syrup. Still here.",tier:0},
  jugs:{name:"Water cache",desc:"A vintage year for tap water.",tier:0},
  cot:{name:"Office cot",desc:"Sleep until dawn and bank your Thoughts.",tier:0,flammable:true,bed:true},
  computer:{name:"Computer",desc:"Spend Thoughts on blueprints.",tier:1},
  printer:{name:"PLA / ABS printer",desc:"Print parts for unlocked designs.",tier:1,prints:"pla"},
  propane:{name:"Propane generator",desc:"Seven good days. Then a very heavy table.",tier:0},
  cable:{name:"Power cable",desc:"Join a power source to a machine. Two lengths per junk.",tier:0,line:"power"},
  pipe:{name:"Water pipe",desc:"Run from a collector to a garden.",tier:0,line:"water"},
  crank:{name:"Hand crank",desc:"Turn with E to power a line for 90 seconds.",tier:1},
  sorter:{name:"Scrap sorter",desc:"Feed junk and connect power to recover random materials.",output:{},tier:1,parts:"kit",printer:"pla",category:"work",requires:[]},
  spool:{name:"Filament spooler",desc:"Wind plastic into printable filament.",tier:1,parts:"kit",printer:"pla",category:"work",requires:["sorter"]},
  fast:{name:"Electric sorter",desc:"High-volume sorting with guaranteed mixed output.",tier:2,parts:"kit",printer:"pla",footprint:[2,1],category:"work",requires:["sorter"]},
  collector:{name:"Moisture collector",desc:"Condenses water. Feeds nearby pipes.",tier:1,parts:"kit",printer:"pla",category:"work",waterSource:true,requires:[]},
  garden:{name:"Garden plot",desc:"Grow food outdoors. Load water or connect a pipe.",tier:1,parts:"kit",printer:"pla",flammable:true,category:"work",outdoor:true,requires:[]},
  solar:{name:"Solar panel",desc:"Six power while the sun is up.",tier:2,parts:"kit",printer:"pla",footprint:[2,1],category:"work",requires:[]},
  cpu:{name:"Fast processor",desc:"Computer module. Halves slicing and print time.",tier:1,parts:"kit",printer:"pla",category:"work",module:true,requires:[]},
  auto:{name:"Spool manager",desc:"Auto-slice repeat jobs immediately. Skip file preparation.",tier:2,parts:"kit",printer:"pla",category:"work",module:true,requires:["cpu"]},
  discount:{name:"Bargain chip",desc:"One fewer Thought per future blueprint.",tier:3,parts:"kit",printer:"pla",category:"work",module:true,requires:["auto"]},
  precision:{name:"Fine control",desc:"Slice a known print again for double speed.",tier:4,parts:"kit",printer:"pla",category:"work",module:true,requires:["discount"]}
 }),
 locations:table("locations",{
  campus:{name:"University",edge:"west",w:29,h:22,blurb:"Books and knowledge. Low scrap. Cafeteria serves only pudding.",intro:"The library survived. My high-school Spanish did not.",piles:[[4,10],[9,15],[18,9],[21,13]],extras:[["library",7,12],["books",7,13],["books",9,13],["books",21,7],["pudding",18,12]]},
  river:{banks:[[2,11],[3,9],[25,9],[25,11]],name:"Riverside Salvage",edge:"north",w:31,h:21,blurb:"Free water at the east pump. Weak sun and a short growing season.",intro:"The river still runs. First public service I’ve seen in months.",legacyPiles:[[4,6],[4,12],[8,15],[22,6],[22,13],[18,16],[24,11],[14,14],[6,9],[20,9]],piles:[
    [2,6,7],[2,7,3],[2,8,5],[2,9,7],[3,7,3],[3,8,5],[4,8,7],[2,12,3],
    [2,13,5],[2,14,7],[2,15,3],[3,13,5],[3,14,7],[4,13,3],[25,6,5],[25,7,7],
    [25,8,3],[24,7,5],[24,8,7],[23,8,3],[25,12,5],[25,13,7],[25,14,3],[24,13,5],
    [24,14,7],[23,13,3],[6,18,5],[7,18,7],[8,18,3],[7,17,5]
  ],extras:[["river",25,10],["jugs",22,10]]},
  plant:{name:"Recycling Plant",edge:"east",w:30,h:23,blurb:"Refined materials and metal printing. Visible for miles.",intro:"They sorted everything here. Even the paperwork is in piles.",piles:[[4,4],[5,9],[9,14],[20,9],[24,11],[19,15],[7,18],[22,18],[14,19]],extras:[["salvage",5,13],["salvage",17,13],["salvage",18,13],["salvage",22,8],["salvage",11,16]]},
  yard:{banks:[[2,9],[2,11],[24,9],[24,11]],blurb:"Plentiful scrap. Finite water and propane.",name:"Starter Yard",w:27,h:20,legacyPiles:[[15,10],[9,12],[17,7],[19,9],[6,8],[21,14],[17,14],[11,15],[5,15],[6,5],[20,5],[22,11],[4,11],[15,16]],piles:[
    [17,9,15],[2,4,7],[2,5,3],[2,6,5],[2,7,7],[2,8,3],[3,7,5],[3,8,7],
    [4,8,3],[5,8,5],[5,9,7],[2,12,3],[2,13,5],[2,14,7],[2,15,3],[3,13,5],
    [3,14,7],[4,14,3],[4,15,5],[24,4,7],[24,5,3],[24,6,5],[24,7,7],[24,8,3],
    [23,6,5],[23,7,7],[22,7,3],[22,8,5],[21,8,7],[24,12,3],[24,13,5],[24,14,7],
    [24,15,3],[23,13,5],[23,14,7],[22,13,3],[7,17,5],[8,17,7],[9,17,3],[8,16,5]
  ],intro:"You knew this place before the end. That’s why you’re still here."}
 }),
 waves:table("waves",{
  leader:{name:"The Foreman",leader:true},
  scout:{name:"Scouts"},
  patrol:{name:"Patrol"},
  raid:{name:"Raid"},
  fire:{name:"Firebrands",fire:true}
 }),
 books:{manual:{name:"Manual de impresión",nights:3,prize:12},history:{name:"Historia del mundo",nights:2,prize:9},botany:{name:"Flores y frutos",nights:3,prize:14}},

 lastSlide:"One more day of loose scrap. Tomorrow I’ll be down to whatever rolls off in the night.",
 journal:{leader:"The Foreman is coming. I kept his old time card. This will be my last shift.",quiet:"No dust. No horn. There’s a bird on the fence, and today I have time to find out what kind.",raid:"Visitors. They didn’t sign the guest book.",rag:"A gasoline-soaked rag by the fence. Very thoughtful. I’ll put the water barrels out.",fix:"First repair. Warranty expired with the manufacturer.",unlock:"An idea became a file. I made a folder called FUTURE.",machine:"I built a machine. Management has doubled."},
 categories:{freight:"Freight",tools:"Tools",guard:"Defense",room:"Rooms",road:"Road",work:"Workshop",supply:"Supplies",tech:"Computer",lines:"Utilities"},
 nailRemarks:{first:"Almost straight. Good enough for a shed.",second:"That one was a staple.",third:"Who bent all these?",repeat:"I miss the staple."},
 sounds:{lucky:[760,1100,1520],tap:[180,145],slice:[523,659,784,1047],finale:[110,165,220,247,220,165,110,82,98,147,196,220,247,196,147,110,123,185,247,294,247,185,123,93,110,165,220,330,294,247,220,110],peace:[262,330,392,523,659,784],clank:[210,520,320],tick:[610],print:[100,104],unlock:[392,494,587,784],place:[152,78,537],horn:[110,147,98],lock:[440,660]},
 puzzles:{tier1:[4,3,3],tier2:[4,4,4],tier3:[5,4,5],tier4:[6,4,6]},
 palette:{k:"#191f29",d:"#30313a",b:"#534046",r:"#933f2f",t:"#bf5933",o:"#ed833a",y:"#ffbf56",w:"#fff1c3",s:"#f1b579",h:"#ad6950",e:"#724d40",a:"#914c3f",n:"#2e5055",u:"#427674",v:"#65a39a",i:"#a3d6bb",m:"#a09a80",g:"#5d6253",l:"#85914c",f:"#b4b955",p:"#cddef0",j:"#669ebe",z:"#48638c"},
 sprites:{
 hopper:`.kkkkkkkkkkkkk.
koyyyyyyyyyyyok
ktdddddddddddtk
ktggmmmgmgmggtk
.kyyyytttyyyyk.
.ktkkddddkkktk.
.kokkkkkkkkkok.
..ktkkkkkkktk..
..koyyyyyyyok..
...kktttttkk...
...mkoyyyokm...
...mkdddddkm...
..kmk.....kmk..
..kkk.....kkk..`,
 metal:`..ppppp.
.pmmmmpk
pmmmmppk
kgggggkk
.kkkkkk.`,
 copper:`.ooooo..
oyrrryo.
orkkkro.
oyrrryo.
.ooooo..`,
 plastic:`..ppk...
.kjjjk..
.pjjjk..
.pjjjk..
.kzzzk..
..kkk...`,
 filament:`kmmmmmkk
.kyyyyk.
.koooak.
.kyyyyk.
kmmmmmkk`,
 belt:`kkkkkkkkkkkkkkk
ksssssssssssssk
kdddddddddddddk
kgdgdyydgdgdgdk
kgdgdyyydgdgdgk
kgdgdyyyydgdgdk
kgdgdyyydgdgdgk
kgdgdyydgdgdgdk
kdddddddddddddk
khhhhhhhhhhhhhk
kkkkkkkkkkkkkkk`,
 bin:`.kkkkkkkkkkkkk.
knvvvvvvvvvvvnk
kvdddddddddddvk
knkkkkkkkkkkknk
kuuuvuuuuuvuuk.
knuuuyyyyyuuunk
knuuuykkkyuuunk
knuuuyyyyyuuunk
knnnnnnnnnnnnnk
kvmuuuuuuuuumvk
.kkkkkkkkkkkkk.`,
 hook:`.......mk
......mk.
.....mk..
....mk...
...mk....
..mk.....
.yk..pk..
.ykkkpk..
..yyyk...`,
 claw:`.p..p..p.
.pk.pk.pk
.oyyyyok.
..kmmkk..
...mmk...
...mmk...
...ook...
...okk...`,
 apron:`..k...k..
.kek.kek.
.kyyyysk.
.koosook.
.kyykyyk.
.ktoktok.
.kkkkkkk.`,
 magnet:`..kkk....
.k...k...
k..ppkp..
k..tkkt..
.k.tkktr.
.k.rrrtk.
.kokkkok.
..kkkkk..`,
 bench:`..m.p..........
..pmg......mpk.
.kmmmk....hkkk.
.ktrtk...h.....
.ktytk..h......
kkmmmkkkekkkkkk
ksshhsshhmmshsk
khhaaaahshhhahk
keeeeeeebbbeebk
kkakkkkkkkkakk
.kek.......kek.
.kbk.......kbk.
.kkk.......kkk.`,
 fender:`.......kk...kk....
....kkkmmkkkmgk...
...kkyyyyootkkk...
..kotrrrttorrgtk..
.kotkmmmdkrrrkkk..
.koktwwmkktkkmggk.
koyttkggkkkgddkdk.
kyyooooottkdmgmdkk
kwwmmgggmrkdgwgdkb
.kmgdddddkkdmgmdkk
.kdkkkkkgkkkdddk..
..kk...kkk..kkk...`,
 icebox:`..kkkkkkkkk....
.kiiiiiiiivk...
.kivvvvvvvuk...
.kivggvvvvuk...
.kivvvvuvvuk...
.kunnnnnnnuk...
.kkiiiiiivuk.k.
.kvkgvvvvukkkmk
.kuvggvuukkgkdk
.kuvvvvukkdmgmk
kttkkvvkmgkgkdg
kyotkkkgdkkdmgk
krrokkmgdggkkk.
.kkkkkkkkkkkk..`,
 raider:`....kkkkkk....
...ktttorrk...
..krrrtttrrk..
.kkddddddddkk.
.kdkyykktyykdk
..kksskksskdk.
...krtttttrk..
..kdrroorrdk..
.kmgdrtrkkgmk.
.kbdmsgggmdhk.
.kbkddrdddkek.
.kkkggoyggkkk.
...kbbkkbbk...
...kdkkkddk...
..kgggkkgggk..
..kkkkkkkkkk..`,
 swallow:`....kk...
...kwwko.
kkkdukk..
.kkuwsk..
..knkk...
..k.k....`,

 sun:`.....y.....
..y.....y..
.y..yyy..y.
...ywwwy...
..ywwwyoy..
y.ywwyyoy.y
..yyyyyoy..
...yoooy...
.y..yyy..y.
..y.....y..
.....y.....`,
 moon:`....ppp...
...ppp....
..ppp...w.
.pppp.....
.pppj.....
.ppppj...p
..ppppppp.
...jjjjj..`,
 flag:`..y............
.kmk...........
..gkttttttttttk
..gkoyyyyyyykk.
..gkoyyyyokk...
..gkottokk.....
..gkttkk.......
..gkk..........
..gk...........
..gk...........
..gk...........
..gk...........
..gk...........
.kmmmkk........
.kkkkkk........`,
 eagle:`...........kkk...........
........kkkoookkk........
.....kkkooyyyyootkkk.....
..kkkooyyyyyyyyyyoookkk..
.krrrrrrrrrrrrrrrrrrrrrk.
.khsmmmmmmmmmmmmmmmmmshk.
.khsjjjjjjjjjjjjjyyyjshk.
.khsjjjjjjjjjjjjyyyyyshk.
.khsjkkkjjjjjjjkjyyyjshk.
.khsjjkbkkjjjkkkjjjjjshk.
.khsjjjkbkkkbbkjjjjjjshk.
.khsjjjjjkkkwyojjjjjjshk.
.khsjjjjkkjjjjjjjjjjjshk.
.khsjjjjjjjppjjjjjjjjshk.
.khsjjjjjjpwwpjjjjjjjshk.
.khsjjjjjppzzppjjjpjgshk.
.khsjpjjzzzzzzzpjpzpgshk.
.khszzpzzzzzzzzzpzzzzshk.
.khsgglggllgggllllgggshk.
.kheeeeeeeeeeeeeeeeeeehk.
.kkkkkkkkkkkkkkkkkkkkkkk.`,
 pikes:`..m....w....m.
..m....m....m.
..k....k....k.
..h....h....h.
..e....e....e.
..e....e....e.
kssssssssssssk
kheeeheeeehehk
khkkkkkkkkkkhk
kk..........kk`,
 bow:`......w......
..k...m...k..
.km...m...mk.
kmk...e...kmk
kmkk..e..kkmk
.ksssyeysssk.
..kkkhhhkkk..
....khhhk....
...kkmgmkk...
..kgggggggk..
..kkkkkkkkk..`,
 library:`...kwwk.kwwk...
.kwwppmkmpwwwwk
kwpmppmkmppmpwk
kwpppppkpppppwk
kwpmpppkpmppmwk
kwpppppkpppppwk
kwpmpppkpmppmwk
kmmmmmmkmmmmmmk
krrrrrrkrrrrrrk
.kkkkkkkkkkkkk.`,
 sand:`.kkkkkkkk.
kwsssssssk
kmwwwwwmmk
kgmgmmmggk
.kuvvvvuk.
.kunnnnuk.
.kvvvvvuk.
.kunnnnuk.
..kkkkkk..`,
 dirt:`eehhheeehheeeheh
hssshhhhhhhhheeh
hshhhhhhhhshhhhe
hhhheehhhhhhhhhe
ehhhhhhhhhhhehhe
hhshehhhhhhhhhhe
hhhhhhhhheshhhhe
hhhhhhhhhhhhhehh
ehhhhhhhhhhhhhhe
hhhhhehhhhhhhehh
hhhheehhhhehhhhe
hhhhhhhhhhhhhhhh
ehhhhhhhhhhhshhh
ehhhhhhshhhhhehh
hhhhhhhhhhhhhehh
eeeeheeeeeeeheeh`,
 wagon:`...kkkkkkkkkkkkkkkkkkkkkk...
..kmmmmmmmmmmmmmmmmmmmmmgk..
.kivvvvvvvvvvvvvvvvvvvvvvuk.
.kunnnnnnnnnnnnnnnnnnnnnnuk.
.kussssseessssseessssssseuk.
.kuheheeheheeeheheeeeehehuk.
kttooooooooooooooooooooooork
kyytyyyyyyyyyyyyyyyyyyyyytok
kttrtttttttttttttttttttttrrk
krrrkkkkkrrrrrrrrrrkkkkkrrrk
.kkkdmgmdkkkkkkkkkkdmgmdkkk.
...kmgwgmk........kmgwgmk...
...kdmgmdk........kdmgmdk...
....kkkkk..........kkkkk....`,
 wall:`kkkkkkkkkkkkkkkk
kmmmmmmmmmmmmmgk
kuvvvvvvvvvvvuuk
kuunnnnnnnnnnuuk
kunkivvvvviiknuk
kunkvvvvvvvnknuk
kunkvvvvvvnnknuk
kunnnnnnnnnnnnuk
kuvvvvvvvvvvvuuk
kuuuuuuuugmmguuk
kuuuuuuuuuuuuuuk
knnnnnnnnnnnnnnk
kggggggggggggggk
kkkkkkkkkkkkkkkk`,
 door:`kkkkkkkkkkkkkkkk
kmssssssssssssmk
khhhhhhhhhhhhhhk
kheggeeggeeggehk
kheyyeeyyeeyyehk
kheeeeeeeeeeeehk
khtttrttrtttrthk
khrrrrrrrrrrrrhk
khttrtttrttkoyhk
khrrtrrrtrrrrthk
khtrtttrtttrtthk
khrrrrrrrrrrrrhk
kmmmmmmmmmmmmmmk
kkkkkkkkkkkkkkkk`,
 floor:`mmmmmmmmmmmmmmmm
ssssssshsssssssh
hhhhhhhehhhhhhhe
eeeeeeeeeeeeeeee
ssshssssssshssss
hhhehhhhhhhehhhh
eeeeeeeeeeeeeeee
ssssssshsssssssh
hhhhhhhehhhhhhhe
eeeeeeeeeeeeeeee
ssshssssssshssss
hhhehhhhhhhehhhh
eeeeeeeeeeeeeeee
ssssssshsssssssh
hhhhhhhehhhhhhhe
eeeeeeeeeeeeeeee`,
 storage:`kkkkkkkkkkkkkk
kmkkkkkkkkkkmk
kmkoytkkvuukmk
kmkrrrkkunnkmk
kmmmmmmmmmmmmk
kmkkkkkkkkkkmk
kmkoytkkoytkmk
kmkrrrkkrrrkmk
kmmmmmmmmmmmmk
kmkkkkkkkkkkmk
kk..........kk`,
 marcus:`....kkkkkk....
...koyyyook...
..kotttooork..
..krrrrttttyyk
..kebbssbsbk..
..kebsksskpk..
...khhsssssk..
..knkrbbbrk...
.knvnwttwnnk..
.kuunoytnuvk..
.ksknuutnsk...
.khkkkkkkkhk..
...kzzkkzzk...
...knnkkunk...
..kbbbkbbbbk..
..kkkkkkkkkk..`,
 pile:`.........kkk....
.....kk.kvvuk...
....ksmkkuunk.k.
..kkkmmbkunkksmk
.kuvukkbdkkkmggk
.kunukttorkkdkk.
..kkktoyotkdkdk.
..kwmkrtrrkkdgkk
.kkggdkrrkwnvunk
kotkkkuvnkmgunkk
krttkwmnkkdkdkk.
.kkkkkkkkkkkkk..`,
 computer:`..kkkkkkkkkkk..
.kwwwwwwwwwmk.
.kmkkkkkkkkmk.
.kmknnnnnukmk.
.kmknivnnnkmk.
.kmknnniinkmk.
.kmknnnnnnkmk.
.kmmggggglkmk.
..kkggggggkk..
.kkkkkkkkkkkk.
kwmmmmmmmkklmk
kmgmgmgmgkkgmk
kggggggggggggk
.kkkkkkkkkkkk.`,
 printer:`.kkkkkkkkkkkkk.
kivvvvvvvvvvvuk
kukkkkkkkkkkkuk
kukmmggggggmkuk
kukdkkyykkkdkuk
kukdkkokkkkdkuk
kukdknnnnnkdkuk
kukdknnnnnkdkuk
kukdkvvvvukdkuk
kukgmmmmmmggkuk
kunnnnnnnnnnnuk
kvuuuukffkuyouk
knnnnnkkkkunnnk
.kkkkkkkkkkkkk.`,
 cot:`kkkkkkkkkkkkkkk
kmwwwwwwwwwwsmk
kmwwwwwwwwwwsmk
kmsssssssssshmk
kttooooooooootk
ktoyoyoyoyoyotk
krtrtrtrtrtrtrk
kgdddddddddddgk
kk...........kk`,
 propane:`...kkkk...kk..
..kmgmgk.kggk.
.kkkkkkkkkggk.
koyyyyyyyyookk
kotttttttttork
ktyykkkykkkyrk
ktokdkdkdgdkok
ktokgkgkdgdkok
ktokdkdkdgdkok
ktokkkkykkkyok
krttttrrttttrk
kggdddddddddgk
.kkkkkkkkkkkk.`,
 peaches:`..kkkk..kkkk..
.kwwwmkkyyyyk.
.kotrokkottrk.
.ktyytkkyyrtk.
.kmmmmkkmmmmk.
kkkkkkkkkkkkkk
ksssysssyssshk
khhhehhhehhhek
ksyssssysssssk
keeeeeeeeeeeek
.kkkkkkkkkkkk.`,
 jugs:`..kkk....kkk..
.kjjjk..kjjjk.
.kpppkkkkpppk.
kpjppjkkpppjpk
kpjjjjkkpjjjjk
kpjjjzkkpjjjzk
kjzzzjkkjzzzjk
kpjjjjkkpjjjjk
kjjjjzkkjjjjzk
.kzzzkkkkzzzk.
..kkk....kkk..`,
 sorter:`kkkkkkkkkkkkkkk
kwmmmmmmmmmmmgk
.kdddddddddkgk.
..kmmmmmmmmgk..
..kggggggggdk..
.kkkkkkkkkkkkk.
koyoyoyoyoyoyok
ktttkkkkkkktttk
kotkgmmkmgdkyok
kotkgkkmkmgktok
krtkggkgkgdktrk
krrrkkkkkkkrrrk
.kkkkkkkkkkkkk.
.kdgk.....kgdk.
.kkkk.....kkkk.`,
 spool:`....kkkkkk....
..kkwiivvukk..
.kiiwvvvvvuvk.
kwvvukkknuuvuk
kivukmmmknuvuk
kvvnkmkkknuvnk
kivukmmmknuvuk
.kiivkkknnuvk.
..kkvvvvuukk..
.kggkkkkkkggk.
kttooooooootrk
krrrtttttrrrrk
.kkkkkkkkkkkk.`,
 collector:`.....kkkk.....
...kkiwwikk...
..kivvwwvvik..
.kivvvwwvvvik.
kivvvvwwvvvvuk
.kkkkkwwkkkkk.
...kggmmggk...
..kkkkkkkkkk..
.kivvuuuvvnuk.
.kivvvvvvvnuk.
.kvujjjjjunuk.
.kvujppjzunuk.
.kvujjjjzunuk.
.knnnnnnnnnnk.
..kkkkkkkkkk..`,
 garden:`....klk..kfk...
..kfkfk.kflkkfk
..klllk..klklgk
.kkkgkkkkkgkgkk
khheeehhheheehk
keelkkeleelleek
kekffklkeklklkk
khkgkgkhklggghk
khekleehheklehk
ksysssssssssyhk
keeeeeeeeeeeeek
.kkkkkkkkkkkkk.`,
 crank:`..kkk........
.kvwuk...kkk.
.kvunk..koyok
..kgk..kkotk.
..kgkkkmgkk..
.kkgmmggk....
kwwmkkkmgk...
kmkkmmkkgk...
kgkgmmgkgk...
kgkkggkkgk...
kdggkkggdk...
.kkkkkkkk....`,
 solar:`kkkkkkkkkkkkkkk
kiiiiiiiiiiiiik
kpzzjpzzjpzzjmk
kpzjjpzjjpgjjmk
kppppppppppppmk
kpzjjpzjjpzjjmk
kpjjjpjjjpjjjmk
kmmmmmmmmmmmmmk
kkkkkkkgkkkkkkk
......kgk......
...kkkmmmkkk...`,
 chip:`..k.k.k.k..
.kkkkkkkkk.
kivvvvvvvuk
.kukkkkkuk.
kvukmmmkuvk
.kukmmmkun.
kvukkkkkuvk
.kuuuuuunk.
kkknnnnnkkk
..k.k.k.k..`,
 heart:`.rr..rr.
rwwrrttr
rwtoooot
rtooooot
.rtooot.
..rttt..
...rr...`,water:`...j...
..jpj..
..jpj..
.jppjj.
jpjjjjz
jpjjjzz
.jjjzz.
..zzz..`,food:`..ll..
.wyyw.
yoooot
yoooot
yoooot
.ottt.
..tt..`,thought:`..yyy..
.ywwwy.
ywwywwy
ywwywwy
.yyyyoy
..yoy..
..mmm..
..ggg..`,power:`...yy.
..yy..
.yyy..
yyyyyy
..yyy.
..yy..
.yy...
.y....`,junk:`...mmm..
.mmgwwg.
mgdgdgmg
mgdkkdg.
.gdgdmgg
.gmmggg.
..ggg...`,sound:`...w..w.
..ww...w
wwww.w.w
wwww.w.w
wwww...w
..ww..w.
...w....`,
 car:`.......kkkkkkkkkkkkk........
......kttoooooorrtttk.......
.....ktkvivukvuunktrrk......
....ktkvvvukkvunnnkrrtk.....
.kkktknnnnukkunnnnnkrrokkkk.
kyyyyyyoyoooooottttttttttork
kwyotttttttttrtggtrrrrtttrrk
ktttkkkkkttttrrrrrrkkkkkrrrk
kggkddgddkrrrrrrrrkddgddkgmk
kkkdkgmgkdkkkkkkkdkdgmgkdkkk
...kddgddk........kddgddk...
....kkkkk..........kkkkk....`,
 tire:`...kkkkk...
..kdddddk..
.kddgggddk.
kddgkkkgddk
kdgkmmmkdgk
kdgkmggkdgk
kdgkgggkdgk
kddgkkkgddk
.kddgggddk.
..kdddddk..
...kkkkk...`,
 barrel:`.kkkkkkkk.
kyoootttrk
ksyoottrrk
ktttttrrrk
kmmggggggk
ksyoottrrk
ksooyytrrk
ksooyytrrk
kmmggggggk
ksooottrrk
ktttttrrrk
.kkkkkkkk.`,
 cactus:`.....kk....
....kflk...
....kflk...
.kk.kllk...
kflkkllkkk.
kflkkllkflk
.kllkllklgk
..klllllgk.
...kkllkk..
....klgk...
....klgk...
....kggk...`
},
 shapes:["00 10 20 30","00 10 01 11","00 10 20 11","00 01 02 12","00 10 11 21","00 01 11 12","10 11 12 02"]
};
