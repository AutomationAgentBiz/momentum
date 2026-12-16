/* v74 — Mind tab: Speaking Gym tracker.
   The practice itself happens in a voice chat with Claude. This tab keeps the
   streak, today's goal, the level plan, and the history, and sends its own
   8 AM reminder (purple brain icon) plus a 6 PM nudge only if you skipped.
   Data lives in prefs.mind, which is already saved and synced, so nothing
   else in the app changes. The gym game plan moves to noon (one time). */
(function(){
const $id = id => document.getElementById(id);
const pad = n => String(n).padStart(2,"0");
const dstr = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today = () => dstr(new Date());
const addDays = (s,n) => { const d = new Date(s+"T12:00:00"); d.setDate(d.getDate()+n); return dstr(d); };
const esc2 = s => String(s==null?"":s).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const LEVELS = [
  {n:1, name:"Point",                     how:"Answer with one point, fast.",                          ex:"“Building systems.”",                                       goal:25},
  {n:2, name:"Point + because",           how:"Say your point, then “because” right away.",            ex:"“Work hard, because nothing's handed to you.”",            goal:20},
  {n:3, name:"Point + because + example", how:"Add “like the time…”.",                                 ex:"“Respect your workers, because the business needs them. Like when a cleaner covered last minute.”", goal:15},
  {n:4, name:"Real conversation",         how:"Claude pushes back and asks follow-ups.",              ex:"Answer, then handle the follow-up without freezing.",        goal:10}
];
const PER_LEVEL = 5;          // sessions that hit the goal before you level up
const WEEK_GOAL = 5;          // days a week
const START = "https://claude.ai/new?q=" + encodeURIComponent("Let's do a Speaking Gym session.");

/* ---------- data ---------- */
function M(){
  if(!prefs.mind || typeof prefs.mind!=="object"){
    /* first run: session 1 happened by voice on Dec 16 (about 100 questions,
       finished on level 2) */
    prefs.mind = {level:2, sessions:[{d:"2026-12-16", level:2, q:100, feel:"Okay"}], on:"on", hour:8, nudgeHour:18};
    try{ save(); }catch(e){}
  }
  const m = prefs.mind;
  if(!Array.isArray(m.sessions)) m.sessions = [];
  if(!m.level) m.level = 1;
  return m;
}
const lv = n => LEVELS[Math.min(LEVELS.length, Math.max(1,n))-1];
function days(){ return new Set(M().sessions.map(s=>s.d)); }
function streak(){
  const ds = days(); let x = today(), n = 0;
  if(!ds.has(x)) x = addDays(x,-1);           // today not done yet: streak still alive from yesterday
  while(ds.has(x)){ n++; x = addDays(x,-1); }
  return n;
}
function weekDays(){
  const t = new Date(), mon = addDays(today(), -((t.getDay()+6)%7)), ds = days(), out = [];
  for(let k=0;k<7;k++){ const d = addDays(mon,k); out.push({d, on:ds.has(d), future:d>today()}); }
  return out;
}
function todayQ(){ const L=M().level; return M().sessions.filter(s=>s.d===today() && s.level===L).reduce((t,s)=>t+(+s.q||0),0); }
function levelProgress(){
  const m = M(), g = lv(m.level).goal;
  const byDay = {};
  m.sessions.filter(s=>s.level===m.level).forEach(s=>{ byDay[s.d] = (byDay[s.d]||0) + (+s.q||0); });
  return Object.values(byDay).filter(q=>q>=g).length;
}

/* ---------- the page ---------- */
function buildView(){
  if($id("view-mind")) return;
  const v = document.createElement("div"); v.className = "view"; v.id = "view-mind";
  v.innerHTML = `
    <div class="topbar">
      <div class="iconbtn" onclick="openDrawer()"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></div>
      <div class="titleblock">
        <div class="brand"><svg class="spark" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 6.1L20.4 10l-6.2 1.9L12 18l-2.2-6.1L3.6 10l6.2-1.9z"/></svg>Momentum</div>
        <h1>Mind</h1>
        <div class="date">Speaking Gym · think on your feet</div>
      </div>
    </div>
    <div class="wrap" id="mdBody"></div>`;
  const anchor = $id("view-workouts");
  anchor.parentNode.insertBefore(v, anchor);
}
function buildTab(){
  const bar = document.querySelector("#tabbar .tbin");
  if(!bar || bar.querySelector('[data-hub="mind"]')) return;
  const t = document.createElement("div"); t.className = "tab"; t.dataset.hub = "mind";
  t.setAttribute("onclick","go('mind')");
  t.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a3 3 0 0 0-3-1z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/></svg>Mind`;
  const body = bar.querySelector('[data-hub="body"]');
  if(body) body.after(t); else bar.appendChild(t);
}

function render(){
  const B = $id("mdBody"); if(!B) return;
  const m = M(), L = lv(m.level), q = todayQ(), st = streak(), wk = weekDays(), wkOn = wk.filter(x=>x.on).length;
  const prog = levelProgress(), ready = prog>=PER_LEVEL && m.level<LEVELS.length && m.snoozeUntil!==today();
  const pct = Math.min(100, Math.round(q/L.goal*100));
  const status = q===0 ? `<div class="md-status">Not done yet today</div>`
    : q>L.goal ? `<div class="md-status good">✅ ${q} questions — ${q-L.goal} over your goal 🚀</div>`
    : q===L.goal ? `<div class="md-status good">✅ ${q} questions — goal hit</div>`
    : `<div class="md-status">${q} of ${L.goal} questions so far</div>`;
  B.innerHTML = `
  <div class="card md-hero">
    <div class="md-top">
      <div class="md-brain">🧠</div>
      <div style="flex:1">
        <div class="md-streak">${st ? `🔥 ${st}-day streak` : `Start a streak today`}</div>
        <div class="md-lvl">Level ${m.level} · ${esc2(L.name)}</div>
      </div>
    </div>
    <div class="md-goal"><span>Today's goal: <b>${L.goal} questions</b></span><span>${q}/${L.goal}</span></div>
    <div class="md-bar"><i style="width:${pct}%"></i></div>
    ${status}
    <a class="md-start" href="${START}" target="_blank" rel="noopener">▶ Start a session with Claude</a>
    <button class="b b-ghost md-log" onclick="mindLog()">${q ? "Log another session" : "Log today's session"}</button>
  </div>

  ${ready ? `<div class="card md-up">
    <div style="font-size:15px;font-weight:800">⬆ Ready for level ${m.level+1}</div>
    <div class="md-sub">You hit your goal ${PER_LEVEL} times on level ${m.level}. Next: ${esc2(lv(m.level+1).name)}.</div>
    <div class="wk-row" style="padding:10px 0 0"><button class="b b-primary" onclick="mindLevel(1)">Level up</button><button class="b b-ghost" onclick="mindLevel(0)">Stay a bit longer</button></div>
  </div>` : ``}

  <div class="card">
    <div class="card-head"><span class="card-title">This week</span><span class="md-sub">${wkOn} of ${WEEK_GOAL} days${wkOn>=WEEK_GOAL?" 🎯":""}</span></div>
    <div class="md-week">${wk.map(x=>`<div class="md-day${x.on?" on":""}${x.d===today()?" now":""}"><b>${"MTWTFSS"[(new Date(x.d+"T12:00:00").getDay()+6)%7]}</b><span>${x.on?"🧠":x.future?"":"·"}</span></div>`).join("")}</div>
  </div>

  ${roadmap(m, prog)}

  <div class="card">
    <div class="card-head"><span class="card-title">When you freeze</span></div>
    <div class="md-tips">
      <div>👤 Picture a real person or a real moment.</div>
      <div>🎯 Say “the first thing that comes to mind is…”</div>
      <div>➡️ Say “because” before you know the reason.</div>
    </div>
  </div>

  <div class="card">
    <div class="card-head"><span class="card-title">History</span><span class="md-sub">${m.sessions.length} session${m.sessions.length===1?"":"s"}</span></div>
    <div class="md-hist">${m.sessions.slice().sort((a,b)=>b.d.localeCompare(a.d)).slice(0,30).map(s=>{
      const g = lv(s.level).goal, d = new Date(s.d+"T12:00:00");
      return `<div class="md-row" onclick="mindRow(${M().sessions.indexOf(s)})"><span>${d.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"})}</span><span>Level ${s.level}${s.feel?" · "+esc2(s.feel):""}</span><span>${s.q} q${+s.q>=g?" ⭐":""}</span></div>`;
    }).join("") || `<div class="md-sub" style="padding:4px 0 10px">Nothing logged yet.</div>`}</div>
  </div>`;
}

/* ---------- game plan timeline ----------
   Where you've been, where you are, and when you'll reach each level if you
   keep training 5 days a week (Mon–Fri). Dates move as you log. */
const AFTER = {name:"Keep it sharp", how:"Real conversations on new topics, 3 times a week.", goal:10};
const DRILLS = {
  1:["Answer in one line, fast","Start with the point — no “um” first"],
  2:["Point, then “because” right away","Keep the reason to one sentence"],
  3:["Point + because + “like the time…”","Use a real job, client or cleaner"],
  4:["Claude pushes back — you hold your point","Handle 2–3 follow-ups without freezing"]
};
const fmt = d => new Date(d+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"});
function trainDays(from, n){            // next n training days (Mon–Fri) starting at `from`
  const out = []; let d = from;
  while(out.length < n){ const w = new Date(d+"T12:00:00").getDay(); if(w!==0 && w!==6) out.push(d); d = addDays(d,1); }
  return out;
}
function roadmap(m, prog){
  const L = lv(m.level), doneToday = todayQ() >= L.goal;
  let next = doneToday ? addDays(today(),1) : today();
  const firstAt = n => { const s = m.sessions.filter(x=>x.level===n).map(x=>x.d).sort(); return s[0]; };
  const lastAt  = n => { const s = m.sessions.filter(x=>x.level===n).map(x=>x.d).sort(); return s[s.length-1]; };
  const rows = [], starts = {}; let end = null;
  LEVELS.forEach(l=>{
    let when, state, left = 0;
    if(l.n < m.level){ state="done"; const f=firstAt(l.n), e=lastAt(l.n); when = f ? (f===e?`Done ${fmt(f)}`:`${fmt(f)} – ${fmt(e)} · done`) : "Done"; }
    else {
      left = l.n===m.level ? Math.max(1, PER_LEVEL - prog) : PER_LEVEL;
      const ds = trainDays(next, left); next = addDays(ds[ds.length-1],1); end = ds[ds.length-1];
      const start = l.n===m.level ? (firstAt(l.n) || ds[0]) : ds[0];
      starts[l.n] = start; state = l.n===m.level ? "cur" : "next";
      when = `${fmt(start)} – ${fmt(end)}`;
    }
    rows.push(`<div class="md-tl ${state}">
      <div class="md-dot">${state==="done"?"✓":l.n}</div>
      <div class="md-tlb">
        <div class="md-when">${when}${state==="cur"?` <span class="md-pill">you're here</span>`:""}</div>
        <div class="md-name">Level ${l.n} · ${esc2(l.name)}</div>
        ${state==="done"?"":`<ul class="md-dr">${DRILLS[l.n].map(x=>`<li>${esc2(x)}</li>`).join("")}</ul>
        <div class="md-sub">${l.goal} questions a day · ${PER_LEVEL} goal days${state==="cur"?` · ${Math.min(prog,PER_LEVEL)} done, ${Math.max(0,PER_LEVEL-prog)} to go`:""}</div>
        ${state==="cur"?`<div class="md-ex">${esc2(l.ex)}</div>`:""}`}
      </div></div>`);
  });
  const after = end ? addDays(end,1) : next;
  rows.push(`<div class="md-tl next">
      <div class="md-dot">∞</div>
      <div class="md-tlb">
        <div class="md-when">From ${fmt(trainDays(after,1)[0])} on</div>
        <div class="md-name">${esc2(AFTER.name)}</div>
        <div class="md-sub">${esc2(AFTER.how)} ${AFTER.goal} questions a session.</div>
      </div></div>`);
  return `<div class="card">
    <div class="card-head"><span class="card-title">Your game plan</span><span class="md-sub">5 days a week</span></div>
    <div class="md-sub" style="padding:0 16px 10px">${end?`At this pace: ${LEVELS.filter(l=>l.n>m.level).map(l=>`Level ${l.n} starts <b>${fmt(starts[l.n])}</b>`).join(", ")}${m.level<LEVELS.length?", and ":""}you finish the plan around <b>${fmt(end)}</b>. Miss a day and the dates slide.`:""}</div>
    <div class="md-tls">${rows.join("")}</div>
  </div>`;
}

/* ---------- log a session: taps only ---------- */
let draft = null;
window.mindLog = function(){
  const m = M();
  draft = {q:lv(m.level).goal, level:m.level, feel:"Okay"};
  paintLog(); openSheet("hlSheet");
};
function paintLog(){
  const L = lv(draft.level);
  const chips = (vals, cur, fn) => vals.map(v=>`<span class="chip${cur===v?" on":""}" onclick="${fn}(${typeof v==="number"?v:`'${v}'`})">${v}</span>`).join("");
  $id("hlSheetBody").innerHTML = `<h2>🧠 Log today's session</h2>
    <div class="md-q">How many questions?</div>
    <div class="chips">${chips([10,15,20,25,30,40,50,75,100], draft.q, "mindQ")}</div>
    <div class="md-sub" style="margin-top:6px">Goal on level ${draft.level}: ${L.goal}${draft.q>L.goal?` · ${draft.q-L.goal} over 🚀`:draft.q===L.goal?" · goal hit ✅":""}</div>
    <div class="md-q">Level</div>
    <div class="chips">${chips(LEVELS.filter(l=>l.n<=M().level).map(l=>l.n), draft.level, "mindL")}</div>
    <div class="md-q">How did it feel?</div>
    <div class="chips">${chips(["Easy","Okay","Hard"], draft.feel, "mindF")}</div>
    <div class="btns"><button class="b b-ghost" onclick="closeAll()">Cancel</button><button class="b b-primary" onclick="mindSave()">Save</button></div>`;
}
window.mindQ = v => { draft.q = v; paintLog(); };
window.mindL = v => { draft.level = v; paintLog(); };
window.mindF = v => { draft.feel = v; paintLog(); };
window.mindSave = function(){
  const m = M(), s = {d:today(), level:draft.level, q:draft.q, feel:draft.feel, at:Date.now()};
  m.sessions.push(s); save(); closeAll(); render();
  const g = lv(s.level).goal, tq = M().sessions.filter(x=>x.d===s.d && x.level===s.level).reduce((t,x)=>t+(+x.q||0),0);
  toastUndo(tq>g ? `Logged — ${tq} today, ${tq-g} over your goal 🚀` : tq===g ? "Logged — goal hit ✅" : `Logged — ${g-tq} more to hit today's goal`,
    ()=>{ const i = m.sessions.indexOf(s); if(i>=0) m.sessions.splice(i,1); save(); render(); });
  return;
  toastUndo(s.q>g ? `Logged — ${s.q-g} over your goal 🚀` : s.q===g ? "Logged — goal hit ✅" : "Logged — every rep counts",
    ()=>{ const i = m.sessions.indexOf(s); if(i>=0) m.sessions.splice(i,1); save(); render(); });
};
window.mindRow = function(i){
  const m = M(), s = m.sessions[i]; if(!s) return;
  $id("hlSheetBody").innerHTML = `<h2>🧠 ${esc2(new Date(s.d+"T12:00:00").toLocaleDateString("en-US",{weekday:"long",month:"short",day:"numeric"}))}</h2>
    <div class="md-sub">Level ${s.level} · ${s.q} questions${s.feel?" · felt "+esc2(s.feel):""}</div>
    <div class="btns"><button class="b b-ghost" onclick="closeAll()">Close</button><button class="b b-danger" onclick="mindDel(${i})">Delete</button></div>`;
  openSheet("hlSheet");
};
window.mindDel = function(i){
  const m = M(), s = m.sessions[i]; if(!s) return;
  m.sessions.splice(i,1); save(); closeAll(); render();
  toastUndo("Session deleted", ()=>{ m.sessions.splice(i,0,s); save(); render(); });
};
window.mindLevel = function(up){
  const m = M();
  if(up){ const old = m.level; m.level = Math.min(LEVELS.length, m.level+1); save(); render();
    toastUndo(`Level ${m.level}: ${lv(m.level).name}`, ()=>{ m.level = old; save(); render(); }); }
  else { m.snoozeUntil = today(); save(); render(); }
};

/* ---------- navigation ---------- */
const _go74 = go;
go = function(v){
  const r = _go74.apply(this, arguments);
  const on = (v==="mind");
  document.querySelectorAll("#tabbar .tab").forEach(t=>{ if(t.dataset.hub==="mind") t.classList.toggle("on", on); else if(on) t.classList.remove("on"); });
  if(on){ render(); const pf = $id("plusFab"); if(pf) pf.classList.remove("on"); }
  return r;
};
const _hdl74 = handleDeepLink;
handleDeepLink = function(){
  const h = (location.hash||"").replace("#","");
  if(h==="mind"){ try{ window.history.replaceState(null,"",location.pathname); }catch(e){} go("mind"); return; }
  return _hdl74.apply(this, arguments);
};
window.addEventListener("hashchange", ()=>{ if(location.hash==="#mind") handleDeepLink(); });

/* ---------- notifications ---------- */
/* one time: the gym game plan moves to noon so the Mind reminder owns 8 AM */
try{
  if(!localStorage.getItem("momentum.v74.noon")){
    if(notif.morningHour==null || notif.morningHour===8) notif.morningHour = 12;
    M(); save();
    localStorage.setItem("momentum.v74.noon","1");
    if(notif.on) setTimeout(()=>{ try{ savePushPrefs(); }catch(e){} }, 1500);
  }
}catch(e){}
const _spp74 = savePushPrefs;
savePushPrefs = function(){
  const mm = M();
  return pushCall({do:"prefs", prefs:{
    weekly:notif.weekly, meds:notif.meds, water:notif.water,
    weeklyHour:notif.weeklyHour, medHour:notif.medHour, waterHour:notif.waterHour,
    recapDay:notif.recapDay, recapMonth:notif.recapMonth, recapHour:notif.recapHour, recapMorning:notif.recapMorning, morningHour:notif.morningHour,
    mind:mm.on||"on", mindHour:(mm.hour==null?8:mm.hour), mindNudgeHour:(mm.nudgeHour==null?18:mm.nudgeHour),
    tzOffsetHours: -Math.round(new Date().getTimezoneOffset()/60)
  }});
};
window.setMind = function(k,v){ M()[k] = v; save(); try{ savePushPrefs(); }catch(e){} renderNotifSettings(); };
const _rns74 = renderNotifSettings;
renderNotifSettings = function(){
  _rns74.apply(this, arguments);
  try{
    const mm = M(), B = $id("hlSheetBody");
    const hp = (k,cur)=>`<select class="f" style="width:auto;display:inline-block;padding:6px 8px" onchange="setMind('${k}',+this.value)">${Array.from({length:24},(_,h)=>
      `<option value="${h}"${cur===h?" selected":""}>${h%12===0?12:h%12}${h<12?"am":"pm"}</option>`).join("")}</select>`;
    const box = document.createElement("div");
    box.innerHTML = `<div class="card md-set">
      <div class="card-head"><span class="card-title">🧠 Mind reminders</span></div>
      <div style="padding:0 16px 6px;font-size:12.5px;color:var(--ink3)">A morning reminder for your Speaking Gym session, and an evening nudge only if you haven't logged one.</div>
      <div class="chips" style="padding:2px 16px 6px">${["off","on"].map(v=>`<span class="chip${(mm.on||"on")===v?" on":""}" onclick="setMind('on','${v}')">${v==="on"?"On":"Off"}</span>`).join("")}</div>
      <div style="padding:0 16px 4px;font-size:12px;color:var(--ink3)">Reminder at ${hp("hour", mm.hour==null?8:mm.hour)}</div>
      <div style="padding:0 16px 12px;font-size:12px;color:var(--ink3)">Nudge if skipped at ${hp("nudgeHour", mm.nudgeHour==null?18:mm.nudgeHour)}</div>
    </div>`;
    const first = B.querySelector(".rc70-set");
    if(first) first.after(box.firstElementChild);
    else { const h2 = B.querySelector("h2"); (h2.nextElementSibling||h2).after(box.firstElementChild); }
  }catch(e){ console.warn(e); }
};

/* ---------- start ---------- */
function start(){ buildView(); buildTab(); M(); if(location.hash==="#mind") setTimeout(()=>handleDeepLink(), 600); }
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", start); else start();
setTimeout(buildTab, 800);   // the tab bar is built during start-up; make sure ours is in it
window.mindRender = render;
})();
