/* =====================================================================
   v67 — workout fixes from Pete's Dec 8 gym session
   ---------------------------------------------------------------------
     1. Sync can't roll a workout back any more. History used to be merged
        by DATE, so two copies of today's session fought and the older one
        could win — losing rounds you'd already logged. Now each session
        is matched by its own id and the copy with more in it wins. While
        you're inside a workout, a merge waits until you leave it (a merge
        reloads the page, which is what threw you to the top).
     2. Coming back from another app keeps you on the same move — even
        after a reload, and on every workout.
     3. Switching rounds keeps you on the move you're doing, so you can go
        R1 → R2 → R3 on curls without scrolling.
     4. Round 3 on a "2 set" move isn't locked or marked Done any more.
        It's a normal move you can log. Each move's set count can be changed.
     5. The ⋯ menu on each move: move up / down, skip today, take it off the
        workout, sets, rest timer on/off, split into left & right.
     6. The round buttons stay pinned at the top while you scroll.
     7. The weight box starts at what you actually lifted last time on that
        round — not the biggest number that was ever sitting in the box.
   Nothing here deletes history. Old records are read, never rewritten.
   ===================================================================== */
(function(){
const $id = id => document.getElementById(id);
const viewNow = () => ((document.querySelector(".view.active")||{}).id||"").replace(/^view-/,"");
const inLive = () => viewNow()==="workouts" && !!wkSession && !!$id("wsRep0");
const hasReps = c => !!c && (+c.reps>0 || +c.sec>0);

/* ===================================================================
   1. SYNC SAFETY
   =================================================================== */
const recScore = r => [ +(r&&r.ut)||0, r&&r.partial===false?1:0, +(r&&r.logged)||0 ];
function better(a, c, mineNewer){
  const A = recScore(a), C = recScore(c);
  for(let k=0;k<A.length;k++){ if(A[k]>C[k]) return a; if(C[k]>A[k]) return c; }
  return mineNewer ? a : c;
}
const _mdl67 = mergeDayList;
mergeDayList = function(a, c, mineNewer){
  const isSess = l => Array.isArray(l) && l.some(r=>r && r.sid);
  if(!isSess(a) && !isSess(c)) return _mdl67.apply(this, arguments);
  if(!Array.isArray(a)) return Array.isArray(c)?c:[];
  if(!Array.isArray(c)) return a;
  const key = r => (r && r.sid) ? "s:"+r.sid : dayKey(r);
  const m = new Map();
  a.forEach(r=>m.set(key(r), r));
  c.forEach(r=>{ const k=key(r); m.set(k, m.has(k) ? better(m.get(k), r, mineNewer) : r); });
  const out = [...m.values()];
  out.sort((x,y)=>String((x&&x.d)||"").localeCompare(String((y&&y.d)||"")));
  return out;
};
window.mm67merge = mergeDayList;

/* The workout you're in the middle of: same session on both sides → keep
   the one touched last. */
const _mb67 = mergeBlobs;
mergeBlobs = function(baseStr, mineStr, theirsStr){
  const outStr = _mb67.apply(this, arguments);
  try{
    const mine = JSON.parse(mineStr), theirs = JSON.parse(theirsStr), out = JSON.parse(outStr);
    const ms = mine.wkSession, ts = theirs.wkSession;
    if(ms && ms.sid){
      const finishedThere = ((theirs.wkHist||{})[ms.id]||[]).some(h=>h && h.sid===ms.sid && h.partial===false);
      if(!finishedThere && (!ts || ts.sid===ms.sid) && (+ms.ut||0) >= (+(ts&&ts.ut)||0)){
        out.wkSession = ms; return JSON.stringify(out);
      }
    }
  }catch(e){}
  return outStr;
};

/* A merge reloads the page. Mid-workout that's the jump to the top, so it
   waits. Your sets are safe on the phone meanwhile; nothing is pushed over
   the other side, because a push only happens when the other side hasn't
   changed. */
let mergeWaiting = false;
const _smg67 = syncMerge;
syncMerge = function(remote, quiet){
  if(inLive()){ mergeWaiting = true; try{ sync.note = "Waiting until your workout is done"; saveSync(); }catch(e){}
    return Promise.resolve("Waiting until your workout is done"); }
  return _smg67.apply(this, arguments);
};
function runWaitingMerge(){
  if(!mergeWaiting || inLive()) return;
  mergeWaiting = false;
  setTimeout(()=>{ try{ if(!inLive()) syncNow(true).catch(()=>{}); }catch(e){} }, 400);
}

/* time stamps, and weight = what you lifted, not what was left in the box */
const _ps67 = persistSession;
persistSession = function(done){
  if(wkSession) wkSession.ut = Date.now();
  noSkip++;
  let r;
  try{ r = _ps67.apply(this, arguments); }
  finally{ noSkip--; }
  try{
    if(r && wkSession){
      const rec = (wkHist[wkSession.id]||[]).find(h=>h && h.sid===wkSession.sid) || r;
      rec.ut = wkSession.ut;
      allEx().forEach(e=>{
        const row = rec.entries && rec.entries[e.n]; if(!row) return;
        const sets = (wkSession.entries[e.n]||[]).filter(hasReps);
        row.wt = sets.reduce((m,c)=>Math.max(m,+c.wt||0),0);
      });
      save();
    }
  }catch(e){}
  return r;
};

/* ===================================================================
   SKIPPING A MOVE FOR TODAY (sessEx hides it, history still counts it)
   =================================================================== */
let noSkip = 0;
const _se67 = sessEx;
function allEx(){ noSkip++; try{ return _se67(); } finally{ noSkip--; } }
sessEx = function(){
  const l = _se67.apply(this, arguments);
  const s = !noSkip && wkSession && wkSession.skip;
  return s ? l.filter(e=>!s[e.n]) : l;
};
const _st67 = sessTotals;
sessTotals = function(){ noSkip++; try{ return _st67.apply(this, arguments); } finally{ noSkip--; } };

/* ===================================================================
   7. THE WEIGHT BOX STARTS AT LAST TIME'S REAL NUMBER
   =================================================================== */
const _ow67 = openWorkout;
openWorkout = function(id, historyOnly){
  const before = wkSession && wkSession.sid;
  const r = _ow67.apply(this, arguments);
  try{
    if(!historyOnly && wkSession && wkSession.sid!==before && wkSession.id===id && !sessTotals().logged){
      const last = baseSess(id);
      allEx().forEach(e=>{
        const rr = last.rr && last.rr[e.n];
        const sets = wkSession.entries[e.n]||[];
        if(rr){
          const lifted = rr.filter(hasReps).map(x=>+x.wt||0);
          const top = lifted.length ? Math.max(...lifted) : 0;
          sets.forEach((c,k)=>{ const x = rr[k]; c.wt = (x && hasReps(x) && +x.wt) ? +x.wt : top; });
        }
      });
      save(); renderSession();
    }
  }catch(e){ console.warn(e); }
  return r;
};

/* ===================================================================
   SET COUNTS, REST, SIDES — stored on the move itself
   =================================================================== */
function defOf(n){
  const w = wkSession && wkById(wkSession.id); if(!w) return null;
  return w.ex.find(x=>x.n===n) || (wkSession.extra||[]).find(x=>x.n===n) || null;
}
function planSets(e){
  const d = defOf(e.n);
  if(d && +d.sets) return +d.sets;
  const t = window.gymTipFor ? gymTipFor(wkSession.id, e.n) : null;
  return (t && t.sets) || wkSession.rounds || 1;
}
function restOn(e){
  const d = defOf(e.n) || e;
  if(d.rest===true) return true;
  if(d.rest===false) return false;
  return !(wkSession.id==="core" || d.t==="s");       // abs and timed holds: off unless you turn it on
}

/* the rest timer: v53 starts it on the first reps of a set. Moves with it
   switched off stop it again straight away, before it's ever drawn. */
let stepIdx = null;
["repStep","setReps"].forEach(fn=>{
  const orig = window[fn];
  window[fn] = function(i){
    stepIdx = i;
    const r = orig.apply(this, arguments);
    try{ const e = sessEx()[i]; if(e && !restOn(e) && typeof restStop==="function") restStop(); }catch(err){}
    return r;
  };
});

/* ===================================================================
   4. ROUND 3 ON A 2-SET MOVE: loggable, not "Done"
   =================================================================== */
function unlockRows(){
  if(!wkSession) return;
  const R = wkSession.round;
  sessEx().forEach((e,i)=>{
    const inp = $id("wsRep"+i); const row = inp && inp.closest(".ex"); if(!row) return;
    const t = window.gymTipFor ? gymTipFor(wkSession.id, e.n) : null;
    const d = defOf(e.n);
    if(!t && !(d && +d.sets)) return;
    const sets = planSets(e), extra = R > sets;
    row.classList.remove("exskip");
    row.classList.toggle("exextra", extra);
    const pill = row.querySelector(".setpill");
    if(pill){ pill.classList.remove("off"); pill.textContent = extra ? `${sets} sets · extra round` : `${sets} sets`; }
  });
  const n = [...document.querySelectorAll("#wkBody .wk-note")].find(x=>/greyed out below|already finished/i.test(x.textContent||""));
  if(n) n.innerHTML = n.innerHTML.replace(/\s*<b>\d+ moves? (is|are) already finished<\/b>[^<]*/,"");
}

/* ===================================================================
   6. PINNED ROUND BAR
   =================================================================== */
function pinRounds(){
  const tab = document.querySelector("#wkBody .rtab"); if(!tab) return;
  const card = tab.closest(".card"); if(!card || card.classList.contains("rb67")) return;
  card.classList.add("rb67");
  const note = card.querySelector(".wk-note");
  if(note){ note.classList.add("rbnote67"); card.after(note); }
}

/* ===================================================================
   2 & 3. STAY ON THE SAME MOVE
   =================================================================== */
function barH(){ const c = document.querySelector("#wkBody .rb67"); return c ? c.getBoundingClientRect().height : 0; }
function anchor(){
  const rows = [...document.querySelectorAll("#wkBody .ex[data-n]")];
  const top = barH() + 8;
  const r = rows.find(el=>el.getBoundingClientRect().bottom > top + 40);
  return r ? {n:r.dataset.n, off:Math.round(r.getBoundingClientRect().top), y:Math.round(window.scrollY)} : {n:null, off:0, y:Math.round(window.scrollY)};
}
function putAt(a){
  if(!a) return;
  let y = a.y||0;
  if(a.n){
    const el = [...document.querySelectorAll("#wkBody .ex[data-n]")].find(x=>x.dataset.n===a.n);
    if(el) y = window.scrollY + el.getBoundingClientRect().top - (a.off||0);
  }
  if(Math.abs(window.scrollY - y) > 6) window.scrollTo(0, Math.max(0, y));
}
let userMoved = false;
["touchstart","wheel","keydown"].forEach(ev=>window.addEventListener(ev, ()=>{ userMoved = true; }, {passive:true}));
function settle(a, times){
  userMoved = false;
  (times||[0,120,350,800,1500,2500]).forEach(t=>setTimeout(()=>{ if(!userMoved && inLive()) putAt(a); }, t));
}

/* keep a copy, so a reload or the phone closing the tab can come back to it */
const AKEY = "momentum.anchor67";
function keep(){
  try{ if(!inLive()) return;
    const a = anchor(); a.sid = wkSession.sid; a.at = Date.now();
    localStorage.setItem(AKEY, JSON.stringify(a)); }catch(e){}
}
let kt = null;
window.addEventListener("scroll", ()=>{ clearTimeout(kt); kt = setTimeout(keep, 200); }, {passive:true});
let hiddenA = null;
document.addEventListener("visibilitychange", ()=>{
  if(document.visibilityState==="hidden"){ hiddenA = inLive() ? anchor() : null; keep(); return; }
  if(hiddenA){ const a = hiddenA; hiddenA = null; settle(a); }
  runWaitingMerge();
});
window.addEventListener("pagehide", keep);
/* after a reload */
setTimeout(()=>{
  try{
    const a = JSON.parse(localStorage.getItem(AKEY)||"null");
    if(!a || !wkSession || a.sid!==wkSession.sid || Date.now()-(a.at||0) > 12*3600*1000) return;
    if(!inLive()){
      if(viewNow()!=="workouts") go("workouts");
      const w = wkById(wkSession.id);
      if(w && !inLive()){ try{ $id("wkTabs").parentElement.style.display="none"; $id("wkTitle").textContent=w.name;
        $id("wkSub").textContent="Picking up where you left off"; $id("wkBack").style.display="flex"; }catch(e){}
        renderSession(); }
    }
    settle(a, [50,300,700,1200,2000,3000]);
  }catch(e){}
}, 450);

/* Redrawing the page in the middle of a workout keeps you where you were. */
let jump = false;
const _rs67 = renderSession;
renderSession = function(){
  const live = inLive() && !jump;
  const a = live ? anchor() : null;
  const r = _rs67.apply(this, arguments);
  try{ carryWeight(); unlockRows(); pinRounds(); addSkipped(); if(window.mm65) mm65.paintAll(); unlockRows(); tidyTabs(); }catch(e){ console.warn(e); }
  if(a && a.y > 60) putAt(a);
  return r;
};

/* switching rounds: same move, same spot */
setRound = function(r){
  const a = inLive() ? anchor() : null;
  wkSession.round = r; save();
  jump = true; try{ renderSession(); } finally{ jump = false; }
  if(a && a.n) putAt(a); else window.scrollTo(0,0);
  try{ if(window.mm65) mm65.paintAll(); }catch(e){}
  if(a && a.n) putAt(a);
};

/* leaving the workout: anything that waited can sync now */
const _go67 = go;
go = function(){ const r = _go67.apply(this, arguments); setTimeout(runWaitingMerge, 300); return r; };
["finishWorkout","leaveWorkout"].forEach(fn=>{
  const o = window[fn]; if(typeof o!=="function") return;
  window[fn] = function(){ const r = o.apply(this, arguments);
    Promise.resolve(r).finally(()=>setTimeout(runWaitingMerge, 600)); return r; };
});

/* ===================================================================
   5. THE ⋯ MENU
   =================================================================== */
function ref(i){
  const e = sessEx()[i]; if(!e || !wkSession) return {};
  const w = wkById(wkSession.id);
  const own = w && w.ex.find(x=>x.n===e.n);
  return {e, w, own, def: own || (wkSession.extra||[]).find(x=>x.n===e.n)};
}
function loggedToday(n){ return (wkSession.entries[n]||[]).some(hasReps); }
const _omm67 = window.openMoveMenu;
window.openMoveMenu = function(i){
  _omm67.apply(this, arguments);
  try{
    const {e, w, own, def} = ref(i); const body = $id("nodeBody"); if(!e || !def || !body) return;
    const EX = sessEx(), sets = planSets(e), rounds = wkSession.rounds||1, ron = restOn(e);
    const side = /\s—\s(Left|Right)$/.exec(e.n);
    const box = document.createElement("div"); box.className = "mm67";
    box.innerHTML = `
      <div class="mm67row">
        <button class="b b-ghost" ${i===0?"disabled":""} onclick="mm67Move(${i},-1)">▲ Move up</button>
        <button class="b b-ghost" ${i===EX.length-1?"disabled":""} onclick="mm67Move(${i},1)">▼ Move down</button>
      </div>
      ${rounds>1?`<div class="mm-l" style="margin-top:12px">Sets for this move</div>
      <div class="chips mm67chips">${Array.from({length:Math.max(rounds,sets)},(_,k)=>k+1).map(k=>
        `<span class="chip${k===sets?" on":""}" onclick="mm67Sets(${i},${k})">${k}</span>`).join("")}</div>`:``}
      <div class="mm67tog" onclick="mm67Rest(${i})"><span>⏱ Rest timer after each set</span><b class="${ron?"on":""}">${ron?"On":"Off"}</b></div>
      ${def.t!=="s"?`<div class="mm67tog" onclick="mm67Sides(${i})"><span>↔ ${side?"Join left & right back into one":"Split into left & right"}</span><b>›</b></div>`:``}
      <button class="b b-ghost mm-b" onclick="mm67Skip(${i})">Skip it today</button>
      ${own?`<button class="b b-ghost mm-b" style="color:#ff9d9d" onclick="mm67Remove(${i})">Take it off this workout</button>`:``}`;
    const btns = body.querySelector(".btns");
    if(btns) btns.before(box); else body.appendChild(box);
  }catch(err){ console.warn(err); }
};
function redraw(toName){
  save(); try{ persistSession(false); }catch(e){}
  renderSession();
  if(toName) setTimeout(()=>{ const el=[...document.querySelectorAll("#wkBody .ex[data-n]")].find(x=>x.dataset.n===toName);
    if(el) el.scrollIntoView({behavior:"smooth", block:"center"}); }, 60);
}
window.mm67Move = function(i, d){
  const {e, w, own} = ref(i); if(!e) return;
  const list = own ? w.ex : (wkSession.extra||[]);
  const visible = sessEx().map(x=>x.n).filter(n=>list.some(y=>y.n===n));
  const k = visible.indexOf(e.n), to = visible[k+d];
  if(to==null){ toast(own ? "It's already at the "+(d<0?"top":"bottom") : "Today-only moves stay at the end"); return; }
  const a = list.findIndex(x=>x.n===e.n), b = list.findIndex(x=>x.n===to);
  const old = list.slice();
  [list[a], list[b]] = [list[b], list[a]];
  closeAll(); redraw(e.n);
  toastUndo(`${e.n} moved ${d<0?"up":"down"}`, ()=>{ list.length=0; old.forEach(x=>list.push(x)); redraw(e.n); });
};
window.mm67Sets = function(i, k){
  const {e, def} = ref(i); if(!def) return;
  def.sets = k; save(); renderSession(); openMoveMenu(i);
  toast(`${e.n}: ${k} set${k===1?"":"s"} from now on`);
};
window.mm67Rest = function(i){
  const {e, def} = ref(i); if(!def) return;
  def.rest = !restOn(e); save(); openMoveMenu(i);
  toast(def.rest ? `Rest timer on for ${e.n}` : `No rest timer on ${e.n}`);
};
window.mm67Skip = function(i){
  const {e} = ref(i); if(!e) return;
  (wkSession.skip = wkSession.skip || {})[e.n] = true;
  closeAll(); redraw();
  toastUndo(`Skipped ${e.n} today`, ()=>{ delete wkSession.skip[e.n]; redraw(e.n); });
};
window.mm67Unskip = function(n){ try{ $id("toast").classList.remove("on"); undoFn=null; }catch(e){} if(wkSession && wkSession.skip){ delete wkSession.skip[n]; redraw(n); } };
window.mm67Remove = async function(i){
  const {e, w, own} = ref(i); if(!own) return;
  const ok = await ask(`Take ${e.n} off ${w.name}?\n\nIt won't show up next time. Your past numbers for it are kept.`
    + (loggedToday(e.n) ? `\n\nWhat you logged on it today stays in today's workout.` : ``), "Take it off");
  if(!ok) return;
  const at = w.ex.indexOf(own);
  w.ex.splice(at, 1);
  let kept = false;
  if(loggedToday(e.n)){ (wkSession.extra = wkSession.extra||[]).push(Object.assign({}, own, {once:1})); kept = true; }
  closeAll(); redraw();
  toastUndo(`${e.n} taken off ${w.name}`, ()=>{
    w.ex.splice(at, 0, own);
    if(kept) wkSession.extra = (wkSession.extra||[]).filter(x=>x.n!==e.n);
    redraw(e.n);
  });
};
window.mm67Sides = function(i){
  const {e, w, own, def} = ref(i); if(!def) return;
  const list = own ? w.ex : wkSession.extra;
  const side = /^(.*)\s—\s(Left|Right)$/.exec(e.n);
  const old = list.slice(), oldEntries = Object.assign({}, wkSession.entries);
  const blank = n => { if(!wkSession.entries[n]){ const wt = ((wkSession.entries[e.n]||[])[0]||{}).wt||0;
    wkSession.entries[n] = Array.from({length:wkSession.rounds}, ()=>({reps:0, wt})); } };
  if(side){
    const base = side[1], L = base+" — Left", Rn = base+" — Right";
    const li = list.findIndex(x=>x.n===L), ri = list.findIndex(x=>x.n===Rn);
    if(li<0 || ri<0){ toast("Couldn't find both sides"); return; }
    if(loggedToday(L) || loggedToday(Rn)){ toast("You've logged sides today — join them after this workout"); return; }
    const one = Object.assign({}, list[li], {n:base}); delete one.once; if(!own) one.once = 1;
    const first = Math.min(li, ri);
    list.splice(Math.max(li,ri),1); list.splice(first,1,one);
    blank(base);
    closeAll(); redraw(base); toastUndo(`${base} is one move again`, ()=>{ list.length=0; old.forEach(x=>list.push(x)); redraw(L); });
  } else {
    if(loggedToday(e.n)){ toast("You've logged it today — split it after this workout"); return; }
    const at = list.indexOf(def);
    const L = Object.assign({}, def, {n:e.n+" — Left"}), Rr = Object.assign({}, def, {n:e.n+" — Right"});
    list.splice(at, 1, L, Rr);
    blank(L.n); blank(Rr.n);
    closeAll(); redraw(L.n);
    toastUndo(`${e.n} split into left and right`, ()=>{ list.length=0; old.forEach(x=>list.push(x));
      wkSession.entries = oldEntries; redraw(e.n); });
  }
};

/* skipped moves get a line at the bottom so they can come back */
function addSkipped(){
  if(!wkSession) return;
  const s = Object.keys(wkSession.skip||{}).filter(n=>wkSession.skip[n]);
  const add = [...document.querySelectorAll("#wkBody button")].find(b=>/\+ Add a move/i.test(b.textContent||""));
  const old = document.querySelector("#wkBody .skip67"); if(old) old.remove();
  if(!s.length || !add) return;
  const el = document.createElement("div"); el.className = "skip67";
  el.innerHTML = `<b>Skipped today</b>` + s.map(n=>`<span class="chip" onclick="mm67Unskip(${JSON.stringify(n).replace(/"/g,"&quot;")})">${esc(n)} · bring back</span>`).join("");
  add.closest(".wk-row").before(el);
}


/* ===================================================================
   AUDIT FIXES
   =================================================================== */
/* sets counter: never more than 100% — a move counts its planned sets, or
   however many you actually did if you went past that */
const _st67b = sessTotals;
sessTotals = function(){
  const t = _st67b.apply(this, arguments);
  try{ if(wkSession && window.gymTipFor){
    noSkip++; let ex; try{ ex = _se67(); } finally{ noSkip--; }
    t.slots = ex.reduce((a,e)=>a+Math.max(planSets(e), (wkSession.entries[e.n]||[]).filter(hasReps).length),0);
  } }catch(e){}
  return t;
};
/* the weight follows you from one round to the next, unless you changed it */
["setWt","wtStep"].forEach(fn=>{
  const o = window[fn]; if(typeof o!=="function") return;
  window[fn] = function(i){
    try{ const e = sessEx()[i]; const c = e && (wkSession.entries[e.n]||[])[wkSession.round-1]; if(c) c.wtSet = 1; }catch(err){}
    return o.apply(this, arguments);
  };
});
function carryWeight(){
  if(!wkSession) return;
  const R = wkSession.round-1; if(R<1) return;
  sessEx().forEach((e,i)=>{
    const sets = wkSession.entries[e.n]||[], c = sets[R], prev = sets[R-1];
    if(!c || hasReps(c) || c.wtSet || !prev || !hasReps(prev) || !(+prev.wt)) return;
    if(+c.wt === +prev.wt) return;
    c.wt = +prev.wt;
    const box = $id("wsWt"+i); if(box) box.value = c.wt;
  });
}
window.mm67carry = carryWeight;
/* short round labels so they fit on one line */
function tidyTabs(){
  document.querySelectorAll("#wkBody .rtab").forEach(b=>{ b.textContent = b.textContent.replace(/\s*done$/i,"").replace(/^Round /,"Round "); });
  const n = document.querySelector("#wkBody .rbnote67");
  if(n && wkSession && window.gymTipFor && gymTipFor(wkSession.id, (sessEx()[0]||{}).n))
    n.innerHTML = `You're on <b>round ${wkSession.round} of ${wkSession.rounds}</b>. Doing one move at a time? Log it, tap the next round up top, and you'll stay on the same move.`;
}
const _prt67 = paintRoundTabs;
paintRoundTabs = function(){ const r = _prt67.apply(this, arguments); try{ tidyTabs(); }catch(e){} return r; };
const _pt67 = paintTotals;
paintTotals = function(){ const r = _pt67.apply(this, arguments); try{ tidyTabs(); }catch(e){} return r; };


/* ===================================================================
   v67.1 — from the real phone
   1. Scroll guard: if the page ends up at the top in the middle of a
      workout and YOU didn't scroll it there, it goes straight back to the
      move you were on — whatever caused the jump.
   2. The rest timer sits above the bottom bar (on the phone it was hiding
      behind it).
   =================================================================== */
let lastTouch = 0, good = null, guardOff = 0;
["touchstart","touchmove","pointerdown","wheel","keydown"].forEach(ev=>
  window.addEventListener(ev, ()=>{ lastTouch = Date.now(); }, {passive:true, capture:true}));
const intentional = ms => { guardOff = Date.now() + (ms||900); };
window.mm67intentional = intentional;
window.addEventListener("scroll", ()=>{
  if(!inLive()) { good = null; return; }
  const y = window.scrollY;
  if(y > 120){ const a = anchor(); if(a.n) good = Object.assign(a, {sid: wkSession.sid}); return; }
  if(!good || good.sid !== wkSession.sid || good.y < 300) return;
  if(Date.now() < guardOff) return;
  if(Date.now() - lastTouch < 1200) return;            // you scrolled up yourself
  const a = good;
  requestAnimationFrame(()=>{ if(inLive() && window.scrollY < 120 && Date.now() - lastTouch > 1200) putAt(a); });
}, {passive:true});
["pageshow","resume","focus"].forEach(ev=>window.addEventListener(ev, ()=>{
  if(good && inLive()) settle(good, [0,150,400,900,1600]);
}));
/* jumps the app makes on purpose don't count */
const _ow671 = openWorkout;
openWorkout = function(){ intentional(1500); good = null; return _ow671.apply(this, arguments); };
const _go671 = go;
go = function(){ intentional(1500); return _go671.apply(this, arguments); };

/* rest timer above the bottom bar, whatever size the bar is on this phone */
function placeRest(){
  try{
    const bars = [...document.querySelectorAll(".tabbar, nav, [class*='tabbar']")].filter(el=>{
      const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
      return cs.position==="fixed" && r.bottom >= innerHeight - 4 && r.height < innerHeight/3 && r.height > 20; });
    const top = bars.length ? Math.min(...bars.map(el=>el.getBoundingClientRect().top)) : innerHeight - 74;
    document.documentElement.style.setProperty("--rest67", Math.max(70, Math.round(innerHeight - top + 10)) + "px");
  }catch(e){}
}
window.addEventListener("resize", placeRest);
setInterval(placeRest, 3000); setTimeout(placeRest, 500);

window.mm67 = {anchor, putAt, planSets, restOn, unlockRows};
try{ if(inLive()) renderSession(); }catch(e){}
})();
