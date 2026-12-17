"use strict";
function frame(now) {
  let dt = document.hidden ? 0 : Math.min(T.cap, (now - last) / 1000);
  last = now;
  clock += dt;
  if (nightfall && clock-nightfall.start >= T.sleepSeconds) wakeAtDawn();
  if(finishUntil && clock>=finishUntil)clearResult();
  if(lockedPiece&&puzzle&&menu==="puzzle"){
    if(clock-lockedPiece.start>=T.snap)lockedPiece=null;
    paintPuzzle();
  }
  if (clock > toastTime && $("notice").textContent) $("notice").textContent = "";
  if (scene === "play") {
    if (!nightfall && !menu && !leaving && !document.hidden) {
      let on = (a, b) => Number(!!(pressed[a] || pressed[b]));
      step(dt * 1000, stick?.dx ?? (on("d", "arrowright") - on("a", "arrowleft")), stick?.dy ?? (on("s", "arrowdown") - on("w", "arrowup")));
    }
    if(menu && !document.hidden)advanceMods(dt);
    updateMods();
    for (let e of effects) e.age += dt;
    effects = effects.filter(e => e.age < T.popup);
    shake = Math.max(0, shake - dt * T.nudge / T.bounce);
    drain();
  }
  draw();
  if (scene === "play" && !nightfall) {
    battleUI();
    if (!menu && !s.danger.battle) hud();
  }
  requestAnimationFrame(frame);
}
if (debug) window.__jy = {
  get state() {
    return s;
  },
  get gathering() { return gathering; },
  get puzzle() {
    return puzzle;
  },
  get camera() {
    return {
      ...cam,
      zoom
    };
  },
  get net() {
    return net;
  },
  step(ms) {
    step(ms);
    drain();
  },
  give,
  teleport(x, y) {
    s.player = {
      x,
      y
    };
  },
  solvePuzzle() {
    solvePuzzle();
    checkPuzzle();
  },
  triggerWave,
  threat,
  rating,
  announce,
  start,
  jump,
  use,
  place,
  act,
  save,
  relocate,
  resetRun,
  finishWave,
  encode,
  restore,
  connect,
  find,
  one,
  generate,
  create,
  morning,
  operate,
  queuePrint
};
window.onresize = resize;
resize();
title();
let last = performance.now();
requestAnimationFrame(frame);
