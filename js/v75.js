/* v75 — Gym check-in: the tiny habit.
   "After coffee, shoes on." One tap a day: Went / Shoes only / Missed.
   Shoes-only still keeps the chain alive. Never miss twice: if yesterday was a
   miss, the card says today's the day that counts.
   A logged workout or cardio counts as "Went" by itself, so nothing to tap
   on gym days. Data lives in prefs.gymci (saved and synced like everything
   else). Nothing else in the app changes. A morning reminder (default 6 AM, set from the card)
   comes from the hourly notify function: prefs.gym / prefs.gymHour. */
(function(){
const $id = id => document.getElementById(id);
const pad = n => String(n).padStart(2,"0");
const dstr = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today = () => dstr(new Date());
const addDays = (s,n) => { const d = new Date(s+"T12:00:00"); d.setDate(d.getDate()+n); return dstr(d); };

function G(){
  if(!prefs.gymci || typeof prefs.gymci!=="object"){ prefs.gymci = {start:today(), log:{}}; try{ save(); }catch(e){} }
  const g = prefs.gymci;
  if(!g.log || typeof g.log!=="object") g.log = {};
  if(!g.start) g.start = today();
  return g;
}
/* a workout or cardio logged that day */
function active(d){
  try{
    for(const id in (wkHist||{})) for(const r of (wkHist[id]||[]))
      if(r && r.d===d && (+r.logged>0 || +r.vol>0)) return true;
  }catch(e){}
  try{ if((cardio||[]).some(c=>c && c.d===d && (+c.mi>0 || +c.min>0))) return true; }catch(e){}
  return false;
}
/* went | shoes | missed | open (today, nothing yet) | none (before you started) */
function state(d){
  const g = G();
  if(active(d)) return "went";
  const v = g.log[d];
  if(v) return v;
  if(d < g.start) return "none";
  return d===today() ? "open" : "missed";
}
const kept = s => s==="went" || s==="shoes";
function chain(){
  let x = today(), n = 0;
  if(!kept(state(x))) x = addDays(x,-1);        // today not done yet: chain still alive from yesterday
  while(kept(state(x))){ n++; x = addDays(x,-1); }
  return n;
}
const hourLabel = h => `${h%12===0?12:h%12}${h<12?"am":"pm"}`;

function cardHTML(){
  const t = today(), s = state(t), y = state(addDays(t,-1)), n = chain();
  const auto = active(t);
  const wk = []; for(let k=6;k>=0;k--){ const d = addDays(t,-k); wk.push({d, s:state(d)}); }
  const icon = {went:"💪", shoes:"👟", missed:"✕", open:"", none:""};
  const warn = (s==="open" && y==="missed")
    ? `<div class="gc-warn">⚠️ Yesterday was a miss. <b>Never miss twice</b> — today's the one that counts.</div>` : "";
  const done = {
    went:  `<div class="gc-done">💪 Went today${auto?" — workout logged":""}. Nice.</div>`,
    shoes: `<div class="gc-done">👟 Shoes on today. Chain kept. ${y==="shoes"?"Go tomorrow — don't let shoes-only become the habit.":"Tomorrow, try to go."}</div>`,
    missed:`<div class="gc-done miss">Missed today. That's fine once. <b>Tomorrow counts.</b></div>`
  }[s] || "";
  const h = G().hour==null ? 6 : +G().hour;
  return `<div class="card gc" id="gcCard">
    <div class="gc-top">
      <div class="gc-shoe">👟</div>
      <div style="flex:1">
        <div class="gc-t">Gym check-in</div>
        <div class="gc-sub">After coffee, shoes on.</div>
      </div>
      <div class="gc-chain">${n?`🔥 ${n}`:"—"}<span>${n===1?"day":"days"}</span></div>
    </div>
    ${warn}
    ${s==="open" ? `<div class="gc-btns">
        <button class="gc-b went" onclick="gcSet('went')">💪<b>Went</b></button>
        <button class="gc-b shoes" onclick="gcSet('shoes')">👟<b>Shoes only</b></button>
        <button class="gc-b miss" onclick="gcSet('missed')">✕<b>Missed</b></button>
      </div>` : done + (auto ? "" : `<div class="gc-chg" onclick="gcSet(null)">Change today</div>`)}
    <div class="gc-week">${wk.map(x=>`<div class="gc-d ${x.s}${x.d===t?" now":""}"><b>${"SMTWTFS"[new Date(x.d+"T12:00:00").getDay()]}</b><span>${icon[x.s]||"·"}</span></div>`).join("")}</div>
    <div class="gc-rem">Reminder at <select onchange="gcHour(+this.value)">${`<option value="-1"${h<0?" selected":""}>off</option>`+Array.from({length:24},(_,i)=>`<option value="${i}"${i===h?" selected":""}>${hourLabel(i)}</option>`).join("")}</select>${notif && notif.on ? "" : ` · <span class="gc-off">notifications are off</span>`}</div>
  </div>`;
}

function paint(){
  try{
    const body = $id("wkBody"), back = $id("wkBack");
    if(!body) return;
    if(typeof wkTab!=="undefined" && wkTab!=="strength") return;
    if(back && back.style.display!=="none") return;          // inside a workout
    const old = $id("gcCard"); if(old) old.remove();
    const sw = body.querySelector(".progcard");
    if(sw) sw.insertAdjacentHTML("afterend", cardHTML()); else body.insertAdjacentHTML("afterbegin", cardHTML());
  }catch(e){ console.warn(e); }
}

window.gcSet = function(v){
  const g = G(), t = today(), prev = g.log[t];
  if(v) g.log[t] = v; else delete g.log[t];
  save(); paint();
  if(!v) return;
  const n = chain();
  const msg = v==="went" ? `💪 Logged — ${n}-day chain` : v==="shoes" ? `👟 Chain kept — ${n} day${n===1?"":"s"}` : "Logged. Tomorrow counts.";
  toastUndo(msg, ()=>{ if(prev) g.log[t] = prev; else delete g.log[t]; save(); paint(); });
};
window.gcHour = function(h){
  G().hour = h;
  try{ save(); }catch(e){}
  try{ savePushPrefs(); }catch(e){}
  try{ toast(h<0 ? "Gym reminder off" : `Gym reminder at ${hourLabel(h)}`); }catch(e){}
  paint();
};
/* every prefs upload also carries the gym reminder */
const _pc75 = pushCall;
pushCall = function(payload){
  try{
    if(payload && payload.do==="prefs" && payload.prefs){
      const hh = G().hour==null ? 6 : +G().hour;
      payload.prefs.gym = hh<0 ? "off" : "on";
      payload.prefs.gymHour = hh<0 ? 6 : hh;
    }
  }catch(e){}
  return _pc75.apply(this, arguments);
};
/* tapping the reminder opens Workouts with the card on top */
const _hdl75 = handleDeepLink;
handleDeepLink = function(){
  if((location.hash||"")==="#gym"){
    try{ window.history.replaceState(null,"",location.pathname); }catch(e){}
    try{ closeAll(); }catch(e){}
    go("workouts"); setTimeout(paint, 300); return;
  }
  return _hdl75.apply(this, arguments);
};
if((location.hash||"")==="#gym") [600,1500].forEach(t=>setTimeout(()=>{ try{ go("workouts"); paint(); }catch(e){} }, t));
/* first run: send the new reminder setting once */
try{ if(!localStorage.getItem("momentum.v75.gym")){ localStorage.setItem("momentum.v75.gym","1"); if(notif.on) setTimeout(()=>{ try{ savePushPrefs(); }catch(e){} }, 2000); } }catch(e){}

const _rw75 = renderWorkouts;
renderWorkouts = function(){ const r = _rw75.apply(this, arguments); paint(); return r; };
document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) paint(); });   // new day while the app was open
function start(){ G(); paint(); }
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", start); else start();
window.gcPaint = paint; window.gcState = state; window.gcChain = chain;
})();
