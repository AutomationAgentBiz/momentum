/* v70 — workout recaps: daily (streak, you vs last time, weekly goal of 4), Sunday week wrap, Friday month so far, badges, rest/missed-day nudges */
/* recap-core v2 — shared by the app (js/v70.js) and the server (notify + push).
   Pure: reads the saved data, returns what the recap shows and what the
   notification says. Never changes anything.
   Built around: streaks, beating your last time, a weekly goal of 4 active
   days (any workout or cardio counts), "never miss twice", fresh starts,
   surprise badges, and you vs. your own last month. */
function momentumRecap(blob, kind, today, opts){
  opts = opts || {};
  const GOAL = +opts.goal || 4;
  const WK = blob.WK || [], H = blob.wkHist || {}, CARDIO = blob.cardio || [];
  const wname = id => ((WK.find(w=>w && w.id===id)||{}).name) || id;
  const ok = c => c && (+c.reps>0 || +c.sec>0);
  const add = (d,n) => { const t = new Date(d+"T12:00:00Z"); t.setUTCDate(t.getUTCDate()+n); return t.toISOString().slice(0,10); };
  const dow = d => new Date(d+"T12:00:00Z").getUTCDay();             // 0 Sun … 6 Sat
  const monday = d => add(d, -((dow(d)+6)%7));
  const between = (a,b) => Math.round((new Date(b+"T12:00:00Z") - new Date(a+"T12:00:00Z"))/864e5);
  const short = s => String(s);

  /* ---------- what happened ---------- */
  const recs = [];
  Object.keys(H).forEach(id => (H[id]||[]).forEach(r => {
    const stray = id==="g-ua" && r && r.d==="2026-12-09" && r.partial!==false && (+r.logged||0)<=1;
    if(r && r.d && !stray && (+r.logged>0 || +r.vol>0)) recs.push(Object.assign({id}, r));
  }));
  recs.sort((a,b)=>String(a.d).localeCompare(String(b.d)) || (+a.ut||0)-(+b.ut||0));
  const cardio = CARDIO.filter(c=>c && c.d && (+c.mi>0 || +c.min>0));
  const activeDays = new Set(recs.map(r=>r.d).concat(cardio.map(c=>c.d)));
  const activeUpTo = d => [...activeDays].filter(x=>x<=d).sort();

  function category(id){
    const n = (wname(id)||"").toLowerCase();
    if(/ab|core/.test(n) && !/arm/.test(n)) return "abs";
    if(/leg|lower|squat/.test(n)) return "legs";
    if(/stair|cardio|run|walk|bike|treadmill|climb/.test(n)) return "cardio";
    return "upper";
  }
  const CAT = {upper:"💪 Arms & upper body", legs:"🦵 Leg days", abs:"🔥 Abs", cardio:"🏃 Cardio"};
  const ICON = {upper:"💪", legs:"🦵", abs:"🔥", cardio:"🏃"};
  function workoutsOn(d){
    const rs = recs.filter(r=>r.d===d), cats = rs.map(r=>category(r.id));
    const gym = cats.filter(c=>c==="upper"||c==="legs").length;
    if(gym) return gym;
    return (cats.length || cardio.some(c=>c.d===d)) ? 1 : 0;
  }
  /* each gym workout gets its own emoji so A and B days look different */
  const WICON = [[/upper body a/i,"💪","Upper Body A"],[/upper body b/i,"🏋️","Upper Body B"],[/lower body a/i,"🦵","Lower Body A"],[/lower body b/i,"🦿","Lower Body B"]];
  function iconOf(id){ const n = wname(id)||""; const m = WICON.find(w=>w[0].test(n)); return m ? m[1] : ICON[category(id)]; }
  function labelOf(icon){ const m = WICON.find(w=>w[1]===icon); if(m) return m[2];
    const k = Object.keys(ICON).find(c=>ICON[c]===icon); return {upper:"Upper body", legs:"Legs", abs:"Abs", cardio:"Cardio"}[k] || ""; }
  const ORDER = ["💪","🏋️","🦵","🦿","🔥","🏃"];
  function iconsOn(d){
    const ic = recs.filter(r=>r.d===d).map(r=>iconOf(r.id));
    if(cardio.some(c=>c.d===d)) ic.push(ICON.cardio);
    return [...new Set(ic)].sort((a,b)=>(ORDER.indexOf(a)+99)%99-(ORDER.indexOf(b)+99)%99);
  }
  function abbr(id){
    const n = wname(id) || id;
    const m = /^(Upper|Lower)\s+Body\s+([A-Z])/i.exec(n); if(m) return (m[1][0]+m[2]).toUpperCase();
    if(category(id)==="abs") return "AB";
    return n.replace(/[^A-Za-z ]/g,"").split(/\s+/).filter(Boolean).map(w=>w[0]).join("").slice(0,2).toUpperCase() || "W";
  }

  /* ---------- lifts ---------- */
  function top(rec, move){
    const sets = rec.rr && rec.rr[move];
    if(sets){
      const done = sets.filter(ok); if(!done.length) return null;
      const wt = Math.max(...done.map(c=>+c.wt||0));
      const reps = Math.max(...done.filter(c=>(+c.wt||0)===wt).map(c=>+c.reps||0));
      return {wt, reps};
    }
    const e = rec.entries && rec.entries[move];
    if(e && +e.reps>0) return {wt:+e.wt||0, reps:null};
    return null;
  }
  const movesOf = rec => [...new Set(Object.keys(rec.rr||{}).concat(Object.keys(rec.entries||{})))].filter(m=>top(rec,m));
  function lastBefore(move, d){
    for(let k=recs.length-1;k>=0;k--){ const r = recs[k]; if(r.d>=d) continue; const t = top(r,move); if(t) return {r,t}; }
    return null;
  }
  function bestBefore(move, d){
    let b = null; recs.forEach(r=>{ if(r.d>=d) return; const t = top(r,move);
      if(t && (!b || t.wt>b.wt)) b = t; }); return b;
  }
  function compare(now, was){
    if(!was) return {res:"new"};
    if(now.wt>was.wt) return {res:"better", how:`+${now.wt-was.wt} lb`};
    if(now.wt<was.wt) return {res:"worse", how:`${now.wt-was.wt} lb`};
    if(now.reps!=null && was.reps!=null && now.reps>was.reps) return {res:"better", how:`+${now.reps-was.reps} reps`};
    if(now.reps!=null && was.reps!=null && now.reps<was.reps) return {res:"worse", how:`${now.reps-was.reps} reps`};
    return {res:"same"};
  }
  const line = t => t ? (t.reps!=null ? (t.wt ? `${t.reps} × ${t.wt} lb` : `${t.reps} reps`) : (t.wt ? `${t.wt} lb` : "done")) : "—";

  /* ---------- streaks, week, pace ---------- */
  function streakOn(d){
    let n = 0, x = d; if(!activeDays.has(x)) return 0;
    while(activeDays.has(x)){ n++; x = add(x,-1); } return n;
  }
  function bestStreakIn(from, to){
    let best = 0; for(let x = from; x<=to; x = add(x,1)) best = Math.max(best, streakOn(x)); return best;
  }
  function weekCount(d){ const m = monday(d); return [...activeDays].filter(x=>x>=m && x<=d).length; }
  const last = activeUpTo(today).filter(x=>x<=today);
  const lastActive = last.length ? last[last.length-1] : null;
  const daysOff = lastActive ? between(lastActive, today) : 99;      // 0 = active today
  const wk = weekCount(today), dayOfWeek = (dow(today)+6)%7 + 1;       // Mon=1 … Sun=7
  const onPace = wk >= Math.floor(GOAL*dayOfWeek/7);

  /* ---------- what's next ---------- */
  function nextWorkout(){
    const gym = ["g-ua","g-la","g-ub","g-lb"].filter(id=>WK.some(w=>w && w.id===id));
    const lastGym = [...recs].reverse().find(r=>gym.includes(r.id));
    const id = gym.length ? gym[lastGym ? (gym.indexOf(lastGym.id)+1)%gym.length : 0] : (recs.length ? recs[recs.length-1].id : null);
    if(!id) return null;
    const prev = [...recs].reverse().find(r=>r.id===id);
    let beat = null;
    if(prev){ const m = movesOf(prev).map(x=>({m:x, t:top(prev,x)})).filter(x=>x.t && x.t.wt).sort((a,b)=>b.t.wt-a.t.wt)[0];
      if(m) beat = {move:short(m.m), wt:m.t.wt, target:m.t.wt+5}; }
    return {id, name:wname(id), beat};
  }

  /* ---------- badges ---------- */
  function badgesAt(d){
    const m0 = d.slice(0,8)+"01";
    const inMonth = recs.filter(r=>r.d>=m0 && r.d<=d);
    const monthDays = [...activeDays].filter(x=>x>=m0 && x<=d).length;
    let prs = 0; inMonth.forEach(r=>movesOf(r).forEach(mv=>{ const t = top(r,mv), b = bestBefore(mv, r.d); if(b && t.wt>b.wt) prs++; }));
    const gymIds = ["g-ua","g-la","g-ub","g-lb"].filter(id=>WK.some(w=>w && w.id===id));
    const gymDone = gymIds.filter(id=>inMonth.some(r=>r.id===id)).length;
    const cardioDays = new Set(cardio.filter(c=>c.d>=m0 && c.d<=d).map(c=>c.d)
      .concat(inMonth.filter(r=>category(r.id)==="cardio").map(r=>r.d))).size;
    const bs = bestStreakIn(m0, d);
    let goalWeeks = 0; for(let x = monday(m0); x<=d; x = add(x,7)){ const end = add(x,6); if(end<=d && weekCount(end)>=GOAL) goalWeeks++; else if(end>d && weekCount(d)>=GOAL) goalWeeks++; }
    return [
      {id:"s3",  icon:"🔥", name:"3-day streak",            have:Math.min(bs,3),  need:3},
      {id:"s5",  icon:"🔥", name:"5-day streak",            have:Math.min(bs,5),  need:5},
      {id:"wk",  icon:"🎯", name:`Hit ${GOAL} in a week`,   have:Math.min(goalWeeks,1), need:1},
      {id:"pr5", icon:"🏆", name:"5 new personal bests",    have:Math.min(prs,5), need:5},
      {id:"all", icon:"📅", name:"Every gym workout once",  have:gymDone, need:gymIds.length||4},
      {id:"c4",  icon:"🏃", name:"4 cardio days",           have:Math.min(cardioDays,4), need:4},
      {id:"d12", icon:"⭐", name:"12 active days",          have:Math.min(monthDays,12), need:12}
    ].map(b=>Object.assign(b,{done:b.have>=b.need}));
  }
  const badgesNow = badgesAt(today);
  const badgesBefore = today.slice(8,10)==="01" ? [] : badgesAt(add(today,-1));
  const newBadges = badgesNow.filter(b=>b.done && !(badgesBefore.find(x=>x.id===b.id)||{}).done);
  const close = badgesNow.filter(b=>!b.done && b.have>0).sort((a,b)=>(b.have/b.need)-(a.have/a.need)).slice(0,3);

  const plural = (n,w) => `${n} ${w}${n===1?"":"s"}`;
  const nxt = nextWorkout();
  const nextLine = nxt ? `Tomorrow: ${nxt.name}${nxt.beat?` — beat ${nxt.beat.wt} lb on ${nxt.beat.move}`:""}.` : "";

  /* ================= MORNING (8 AM game plan) ================= */
  if(kind==="morning"){
    const alive = streakOn(add(today,-1)), left = Math.max(0, GOAL - wk);
    let title, body;
    if(left===0){
      title = `🌅 Week goal done ✅ — ${wk} of ${GOAL}`;
      body = `Anything today is a bonus.${nxt?` Next up: ${nxt.name}.`:""}`;
    } else {
      title = nxt ? `🌅 Today: ${nxt.name}` : `🌅 Let's get a workout in today`;
      const beat = nxt && nxt.beat ? `Beat ${nxt.beat.wt} lb on ${nxt.beat.move} — go for ${nxt.beat.target}. ` : "";
      const streak = alive>=2 ? `🔥 ${alive}-day streak — keep it going. ` : daysOff>=3 && lastActive ? `Fresh start today — even 30 minutes counts. ` : "";
      const daysLeft = 8 - dayOfWeek;
      body = `${beat}${streak}${wk} of ${GOAL} this week` + (left > daysLeft ? ` — today still counts.` : `, ${left} to go.`);
    }
    return {kind:"morning", today, title, body:body.replace(/\s+/g," ").trim().slice(0,190), url:"/#recap-week", next:nxt, week:wk, goal:GOAL};
  }

  /* ================= DAY ================= */
  if(kind==="day"){
    const list = recs.filter(r=>r.d===today);
    const cardioToday = cardio.filter(c=>c.d===today);
    const st = streakOn(today);
    const best = bestStreakIn(today.slice(0,8)+"01", today);
    const score = {better:0, same:0, worse:0, new:0};
    const moves = [];
    list.forEach(r=>movesOf(r).forEach(m=>{
      const now = top(r,m), was = (lastBefore(m,r.d)||{}).t || null, c = compare(now, was);
      const b = bestBefore(m, r.d), pr = !!(b && now.wt>b.wt);
      score[c.res]++; moves.push({move:short(m), workout:wname(r.id), now:line(now), was:was?line(was):null, res:c.res, how:c.how, pr});
    }));
    const names = [...new Set(list.map(r=>wname(r.id)).concat(cardioToday.map(c=>c.type||"Cardio")))];
    const scored = score.better+score.same+score.worse;
    let title, body, mood;
    if(names.length){
      mood = "done";
      const label = names.length===1 ? names[0] : names.slice(0,2).join(" + ");
      const short1 = /lower|leg/i.test(label) ? "Leg day" : /upper/i.test(label) ? "Upper body day" : label;
      title = st>=2 ? `✅ ${short1} done — 🔥 ${st} days in a row!`
            : `✅ ${short1} done — Day 1, fresh start 🔥`;
      const top1 = moves.filter(m=>m.res==="better").sort((a,b)=>(b.pr-a.pr))[0];
      const bits = [];
      if(newBadges.length){ title += " 🏅"; bits.push(`New badge: ${newBadges[0].icon} ${newBadges[0].name}`); }
      if(scored) bits.push(`You beat last time on ${score.better} of ${scored} moves`);
      if(top1) bits.push(`${top1.move} ${top1.how}${top1.pr?" (new best 🏆)":""}`);
      bits.push(wk>=GOAL ? `Week goal hit: ${wk} of ${GOAL} 🎯` : `${wk} of ${GOAL} this week`);
      body = bits.join(". ") + ".";
    } else if(daysOff<=1 && onPace){
      mood = "rest";
      title = `😌 Rest day — earned it`;
      body = `${wk} of ${GOAL} this week, right on pace. ${nextLine}`;
    } else if(daysOff===2 || (daysOff===1 && !onPace)){
      mood = "nudge";
      title = `Never miss twice 💪`;
      body = `${wk} of ${GOAL} this week. ${nextLine} Even 30 minutes on the treadmill counts.`;
    } else if(daysOff>=3 && daysOff<=4){
      mood = "nudge";
      const prevStreak = lastActive ? streakOn(lastActive) : 0;
      title = `⏳ It's been ${daysOff} days since your last workout`;
      body = `${prevStreak>1?`Your streak was ${prevStreak} — come take it back. `:""}${nextLine} Even a 30-minute walk counts.`;
    } else {
      mood = "fresh";
      title = `Fresh start tomorrow 🌅`;
      body = `No guilt — just show up. Any workout counts, even 30 minutes on the treadmill. ${nextLine}`;
    }
    return {kind:"day", today, mood, title, body:body.replace(/\s+/g," ").trim().slice(0,190), url:"/#recap-day",
      names, streak:st, alive:(!st ? streakOn(add(today,-1)) : 0), bestStreak:best, week:wk, goal:GOAL, onPace, daysOff, score, moves, next:nxt,
      newBadges, close, cardio:cardioToday.map(c=>({type:c.type, mi:c.mi, min:c.min}))};
  }

  /* ================= WEEK (Sundays) ================= */
  if(kind==="week"){
    const m = monday(today), days = [];
    for(let k=0;k<7;k++){ const d = add(m,k); days.push({d, on:activeDays.has(d), tags:iconsOn(d)}); }
    const prevWk = weekCount(add(m,-1));
    const title = wk>=GOAL ? `🎯 Week goal hit: ${wk} of ${GOAL}!` : `Week done: ${wk} of ${GOAL}`;
    const body = (wk>=GOAL ? `That's a win. ` : wk ? `Every one counted. ` : `New week tomorrow — fresh start. `)
      + (prevWk ? `Last week: ${prevWk}. ` : ``)
      + (close[0] ? `Close to a badge: ${close[0].icon} ${close[0].name} (${close[0].have}/${close[0].need}).` : ``);
    return {kind:"week", today, title, body:body.trim().slice(0,190), url:"/#recap-week", week:wk, goal:GOAL, prevWeek:prevWk, days, close, badges:badgesNow, next:nxt};
  }

  /* ================= MONTH so far ================= */
  const m0 = today.slice(0,8)+"01";
  const pStart = (()=>{ const t = new Date(m0+"T12:00:00Z"); t.setUTCMonth(t.getUTCMonth()-1); return t.toISOString().slice(0,10); })();
  const pEnd = add(pStart, (+today.slice(8,10))-1);
  const inM = recs.filter(r=>r.d>=m0 && r.d<=today), inP = recs.filter(r=>r.d>=pStart && r.d<=pEnd);
  const cM = cardio.filter(c=>c.d>=m0 && c.d<=today), cP = cardio.filter(c=>c.d>=pStart && c.d<=pEnd);
  const count = (list, cl) => { const o = {upper:0, legs:0, abs:0, cardio:0};
    list.forEach(r=>o[category(r.id)]++); o.cardio += new Set(cl.map(c=>c.d)).size; return o; };
  const now = count(inM, cM), was = count(inP, cP);
  const dIn = (a,b) => [...activeDays].filter(x=>x>=a && x<=b);
  const dayCount = dIn(m0,today).length, dayCountP = dIn(pStart,pEnd).length;
  const workouts = dIn(m0,today).reduce((t,d)=>t+workoutsOn(d),0), workoutsP = dIn(pStart,pEnd).reduce((t,d)=>t+workoutsOn(d),0);
  const climb = {};
  inM.forEach(r=>movesOf(r).forEach(m=>{ const x = top(r,m); if(!x.wt) return;
    if(!climb[m]){ const p = lastBefore(m, r.d); climb[m] = {first:p ? p.t.wt : x.wt, last:x.wt}; } else climb[m].last = x.wt; }));
  const climbs = Object.entries(climb).map(([m,v])=>({move:short(m), from:v.first, to:v.last, d:v.last-v.first})).filter(x=>x.d>0).sort((a,b)=>b.d-a.d);
  const days = {}; dIn(m0,today).forEach(d=>days[d] = iconsOn(d));
  const legend = {}; ORDER.concat(Object.values(days).flat()).forEach(i=>{ if(Object.values(days).flat().includes(i)) legend[i] = labelOf(i); });
  const monthName = new Date(today+"T12:00:00Z").toLocaleString("en-US",{month:"long", timeZone:"UTC"});
  const prevName = new Date(pStart+"T12:00:00Z").toLocaleString("en-US",{month:"long", timeZone:"UTC"});
  const ahead = dayCount - dayCountP;
  const title = `📅 ${monthName}: ${plural(dayCount,"day")} at the gym, ${plural(workouts,"workout")}` + (dayCountP||dayCount ? (ahead>0 ? ` — ahead of ${prevName} 🚀` : ahead===0 ? ` — even with ${prevName}` : ``) : ``);
  const behind = Object.keys(now).filter(k=>now[k]<was[k]).sort((a,b)=>(was[b]-now[b])-(was[a]-now[a]))[0];
  const bits = [];
  if(climbs[0]) bits.push(`${climbs[0].move} ${climbs[0].from} → ${climbs[0].to} lb`);
  if(ahead<0) bits.push(`${-ahead} behind ${prevName} at this point — plenty of month left`);
  if(behind) bits.push(`${CAT[behind].replace(/^\S+\s/,"")} is behind (${now[behind]} vs ${was[behind]})`);
  if(newBadges[0]) bits.push(`New badge: ${newBadges[0].icon} ${newBadges[0].name}`);
  return {kind:"month", today, monthName, prevName, title, body:((bits.join(". ")||"Every workout counts")+". Tap to see your month.").slice(0,190), url:"/#recap-month",
    workouts, workoutsP, dayCount, dayCountP, ahead, days, legend, cats:Object.keys(CAT).map(k=>({k, label:CAT[k], now:now[k], was:was[k]})),
    climbs, badges:badgesNow, newBadges, close, streak:streakOn(today), week:wk, goal:GOAL};
}


/* ---------------- app side ---------------- */
(function(){
const $id = id => document.getElementById(id);
const tz = () => -Math.round(new Date().getTimezoneOffset()/60);
const todayStr = () => ymd(new Date());
const data = () => ({WK, wkHist});
const n0 = n => (+n||0).toLocaleString("en-US");
const short = s => String(s);

/* defaults: daily recap at 8pm, monthly on Fridays */
if(notif.recapDay==null) notif.recapDay = "on";
if(notif.recapMonth==null) notif.recapMonth = "on";
if(notif.recapHour==null) notif.recapHour = 20;
if(notif.recapMorning==null) notif.recapMorning = "on";
if(notif.morningHour==null) notif.morningHour = 8;

const _spp70 = savePushPrefs;
savePushPrefs = function(){
  return pushCall({do:"prefs", prefs:{
    weekly:notif.weekly, meds:notif.meds, water:notif.water,
    weeklyHour:notif.weeklyHour, medHour:notif.medHour, waterHour:notif.waterHour,
    recapDay:notif.recapDay, recapMonth:notif.recapMonth, recapHour:notif.recapHour, recapMorning:notif.recapMorning, morningHour:notif.morningHour,
    tzOffsetHours: tz()
  }});
};


const GOAL = 4;
function ring(have, goal){
  const pct = Math.min(1, have/goal), r = 30, c = 2*Math.PI*r;
  return `<svg width="76" height="76" viewBox="0 0 76 76"><circle cx="38" cy="38" r="${r}" fill="none" stroke="#243042" stroke-width="8"/>
    <circle cx="38" cy="38" r="${r}" fill="none" stroke="${have>=goal?"#ffd25a":"#12c98a"}" stroke-width="8" stroke-linecap="round"
      stroke-dasharray="${c*pct} ${c}" transform="rotate(-90 38 38)"/>
    <text x="38" y="44" text-anchor="middle" font-size="19" font-weight="900" fill="#e6edf7">${have}/${goal}</text></svg>`;
}
function weekStrip(){
  const t = new Date(), out = [];
  const mon = new Date(t); mon.setDate(t.getDate() - ((t.getDay()+6)%7));
  for(let k=0;k<7;k++){ const d = new Date(mon); d.setDate(mon.getDate()+k); const ds = ymd(d);
    const on = Object.values(wkHist||{}).some(l=>(l||[]).some(r=>r && r.d===ds && (+r.logged>0||+r.vol>0))) || (cardio||[]).some(c=>c && c.d===ds);
    out.push(`<i class="${on?"on":""}${ds===ymd(t)?" t":""}">${"MTWTFSS"[k]}</i>`); }
  return `<div class="rc70-week">${out.join("")}</div>`;
}
const badgeRow = b => `<div class="rc70-row ${b.done?"pr":""}"><span>${b.icon} ${esc(b.name)}</span><b class="${b.done?"y":"dim"}">${b.done?"earned":`${b.have} of ${b.need}`}</b></div>`;

window.openRecap = function(kind){
  kind = kind==="month"||kind==="week" ? kind : "day";
  const R = momentumRecap({WK, wkHist, cardio:(typeof cardio!=="undefined"?cardio:[])}, kind, ymd(new Date()), {goal:GOAL});
  let h = `<div class="rc70">`;
  if(R.kind==="day"){
    const dateStr = new Date().toLocaleDateString("en-US",{weekday:"long", month:"short", day:"numeric"}).toUpperCase();
    h += `<div class="rc70-hero ${R.mood==="rest"?"rest":(R.mood==="nudge"||R.mood==="fresh")?"off70":""}"><div class="rc70-k">${dateStr}</div><div class="rc70-t">${esc(R.title)}</div>
      <div class="rc70-hrow"><div><div class="rc70-big">${(R.mood==="nudge"||R.mood==="fresh")?`🧊 ${R.daysOff}`:`🔥 ${R.streak||R.alive||0}`}</div><div class="rc70-small">${(R.mood==="nudge"||R.mood==="fresh")?(R.daysOff===1?"day since your last workout":"days since your last workout"):R.streak>=2?"days in a row":R.streak===1?"Day 1 — fresh start":R.alive?"day streak — keep it alive tomorrow":"streak starts tomorrow"}${R.bestStreak>1?`<br>Best this month: ${R.bestStreak}`:""}</div></div>
      <div style="text-align:center">${ring(R.week,R.goal)}<div class="rc70-small">this week</div></div></div>${weekStrip()}</div>`;
    if(R.newBadges.length) h += R.newBadges.map(b=>`<div class="rc70-badge">🏅 New badge: ${b.icon} <b>${esc(b.name)}</b></div>`).join("");
    if(R.mood==="done"){
      const sc = R.score, n = sc.better+sc.same+sc.worse;
      if(n) h += `<div class="rc70-sec">You vs. last time</div><div class="rc70-score"><span class="g">${sc.better} better</span><span>${sc.same} same</span><span class="${sc.worse?"r":"dim"}">${sc.worse} worse</span></div>`;
      const ups = R.moves.filter(m=>m.res==="better"), rest = R.moves.filter(m=>m.res!=="better");
      if(ups.length) h += `<div class="rc70-sec">💪 Stronger than last time</div>` + ups.map(m=>
        `<div class="rc70-row up"><span>${esc(m.move)}${m.pr?" 🏆":""}<i>last: ${esc(m.was)}</i></span><b>${esc(m.now)} ↑</b></div>`).join("");
      if(rest.length) h += `<div class="rc70-sec">The rest</div>` + rest.map(m=>
        `<div class="rc70-row"><span>${esc(m.move)}<i>${m.was?"last: "+esc(m.was):"first time logged"}</i></span><b class="${m.res==="worse"?"r":"dim"}">${esc(m.now)}${m.res==="same"?" =":m.res==="worse"?" ↓":""}</b></div>`).join("");
      if(R.cardio.length) h += `<div class="rc70-sec">🏃 Cardio</div>` + R.cardio.map(c=>`<div class="rc70-row"><span>${esc(c.type||"Cardio")}</span><b>${[c.mi?c.mi+" mi":"", c.min?c.min+" min":""].filter(Boolean).join(" · ")||"done"}</b></div>`).join("");
      h += `<div class="rc70-note">${n && sc.better ? `You beat last time on <b>${sc.better} of ${n}</b> moves.` : `You showed up — that's the habit.`}
        ${R.next ? `<br>Next: <b>${esc(R.next.name)}</b>${R.next.beat?` — try <b>${R.next.beat.target} lb</b> on ${esc(R.next.beat.move)}`:""}.`:""}</div>`;
    } else {
      h += `<div class="rc70-note">${esc(R.body)}</div>`;
    }
    if(R.close.length) h += `<div class="rc70-sec">🏅 Close to a badge</div>` + R.close.map(badgeRow).join("");
  } else if(R.kind==="week"){
    h += `<div class="rc70-hero week"><div class="rc70-k">YOUR WEEK</div><div class="rc70-t">${esc(R.title)}</div>
      <div class="rc70-hrow"><div class="rc70-small">${R.prevWeek?`Last week: ${R.prevWeek}`:""}</div>${ring(R.week,R.goal)}</div>
      <div class="rc70-week">${R.days.map((d,k)=>`<i class="${d.on?"on":""}">${"MTWTFSS"[k]}${d.tags.length?`<b class="em">${d.tags.join("")}</b>`:""}</i>`).join("")}</div></div>
      <div class="rc70-sec">🏅 Badges this month</div>${R.badges.map(badgeRow).join("")}
      ${R.next?`<div class="rc70-note">Next up: <b>${esc(R.next.name)}</b>${R.next.beat?` — beat ${R.next.beat.wt} lb on ${esc(R.next.beat.move)}`:""}.</div>`:""}`;
  } else {
    h += `<div class="rc70-hero month"><div class="rc70-k">${esc(R.monthName.toUpperCase())} SO FAR</div>
      <div class="rc70-two"><div><div class="rc70-big">${R.dayCount}</div><div class="rc70-small">day${R.dayCount===1?"":"s"} at the gym</div></div>
        <div><div class="rc70-big">${R.workouts}</div><div class="rc70-small">workout${R.workouts===1?"":"s"} done</div></div></div>
      <div class="rc70-sub">${R.ahead>0?`🚀 Ahead of ${esc(R.prevName)} — ${R.dayCountP} gym day${R.dayCountP===1?"":"s"} by this point last month`:R.ahead===0?`Even with ${esc(R.prevName)} at this point`:`${-R.ahead} day${R.ahead===-1?"":"s"} behind ${esc(R.prevName)} — plenty of month left`}</div></div>`;
    const d0 = new Date(R.today.slice(0,8)+"01T12:00:00"), dim = new Date(d0.getFullYear(), d0.getMonth()+1, 0).getDate();
    let cal = ""; for(let k=0;k<d0.getDay();k++) cal += `<i class="x"></i>`;
    for(let k=1;k<=dim;k++){ const ds = R.today.slice(0,8)+String(k).padStart(2,"0"), tg = R.days[ds]||[];
      cal += `<i class="${tg.length?"on":""}${ds===R.today?" t":""}${ds>R.today?" f":""}">${k}${tg.length?`<b class="em">${tg.join("")}</b>`:""}</i>`; }
    h += `<div class="rc70-sec">Your month</div><div class="rc70-cal">${["S","M","T","W","T","F","S"].map(x=>`<u>${x}</u>`).join("")}${cal}</div>
      <div class="rc70-legend">${Object.entries(R.legend).map(([i,n])=>`<span class="em">${i}</span> ${esc(n)}`).join(" &nbsp;")}</div>
      <div class="rc70-sec">More or less than ${esc(R.prevName)}</div>` + R.cats.map(c=>
        `<div class="rc70-row"><span>${c.label}</span><b class="${c.now>c.was?"g":c.now<c.was?"r":"dim"}">${c.now} vs ${c.was} ${c.now>c.was?"↑":c.now<c.was?"↓":"="}</b></div>`).join("");
    if(R.climbs.length) h += `<div class="rc70-sec">📈 Getting stronger</div>` + R.climbs.slice(0,6).map(c=>
      `<div class="rc70-row up"><span>${esc(c.move)}</span><b>${c.from} → ${c.to} lb</b></div>`).join("");
    const behind = R.cats.filter(c=>c.now<c.was).sort((a,b)=>(b.was-b.now)-(a.was-a.now))[0];
    h += `<div class="rc70-note">${behind ? `<b>${esc(behind.label.replace(/^\S+\s/,""))}</b> is the one to catch up on — ${behind.was-behind.now} more gets you even with ${esc(R.prevName)}.` : `You're even or ahead everywhere. Keep stacking it.`}</div>`;
    h += `<div class="rc70-sec">🏅 Badges</div>` + R.badges.map(badgeRow).join("");
  }
  const other = {day:["week","Your week"], week:["month","Month so far"], month:["day","Today"]}[R.kind];
  h += `<div class="btns" style="margin-top:14px"><button class="b b-ghost" onclick="openRecap('${other[0]}')">${other[1]}</button>
    <button class="b b-primary" onclick="closeAll()">Close</button></div></div>`;
  $id("hlSheetBody").innerHTML = h;
  closeAll(); openSheet("hlSheet");
};

/* tapping the notification opens the recap */
const _hdl70 = handleDeepLink;
handleDeepLink = function(){
  const h = (location.hash||"").replace("#","");
  if(/^recap-(day|week|month)$/.test(h)){
    try{ window.history.replaceState(null,"",location.pathname); }catch(e){}
    const k = h.slice(6);
    go("workouts"); setTimeout(()=>openRecap(k), 400);
    /* boot code can close sheets while it settles: make sure it is still open */
    [1300, 2600].forEach(t=>setTimeout(()=>{ const s=$id("hlSheet"); if(!s || !s.classList.contains("on") || !$id("hlSheetBody").querySelector(".rc70-hero")) openRecap(k); }, t));
    return;
  }
  return _hdl70.apply(this, arguments);
};
/* app.js grabs the #link 300ms after start with its own older handler, so keep
   our own copy of it now and open the recap ourselves */
const bootLink = (location.hash||"").replace("#","");
if(/^recap-(day|week|month)$/.test(bootLink)){
  const k = bootLink.slice(6);
  setTimeout(()=>{ go("workouts"); openRecap(k); }, 500);
  [1400, 2800].forEach(t=>setTimeout(()=>{ const s=$id("hlSheet"); if(!s || !s.classList.contains("on") || !$id("hlSheetBody").querySelector(".rc70-hero")) openRecap(k); }, t));
}
/* app already open when the notification is tapped: only the #link changes */
try{ window.removeEventListener("hashchange", _hdl70); }catch(e){}
window.addEventListener("hashchange", ()=>handleDeepLink());

/* send one right now (for trying it out) */
window.recapNow = async function(kind){
  const r = await pushCall({do:"recap", kind:kind||"day", today:todayStr(), goal:4});
  toast(r.error ? r.error : r.ok===false ? (r.error||"No devices signed up") : `Sent — check your notifications`);
};

/* settings: recap cards at the top of Notifications */
const _rns70 = renderNotifSettings;
renderNotifSettings = function(){
  _rns70.apply(this, arguments);
  try{
    const B = $id("hlSheetBody");
    const opt = (k,cur)=>["off","on"].map(v=>`<span class="chip${cur===v?" on":""}" onclick="setNotif('${k}','${v}')">${v==="on"?"On":"Off"}</span>`).join("");
    const hourPick = (k,cur)=>`<select class="f" style="width:auto;display:inline-block;padding:6px 8px" onchange="setNotif('${k}',+this.value)">${Array.from({length:24},(_,h)=>
      `<option value="${h}"${cur===h?" selected":""}>${h%12===0?12:h%12}${h<12?"am":"pm"}</option>`).join("")}</select>`;
    const box = document.createElement("div");
    box.innerHTML = `<div class="card rc70-set">
      <div class="card-head"><span class="card-title">💪 Workout recaps</span></div>
      <div style="padding:0 16px 6px;font-size:12.5px;color:var(--ink3)">Morning game plan + evening recap: your streak, what went up, rest-day and missed-day nudges. Weekly goal: 4 active days (any workout or cardio counts).</div>
      <div style="padding:4px 16px 2px;font-size:13px;font-weight:700">Every morning <span style="color:var(--ink3);font-weight:600">(today's workout + what to beat)</span></div>
      <div class="chips" style="padding:2px 16px 6px">${opt("recapMorning",notif.recapMorning)}</div>
      <div style="padding:0 16px 8px;font-size:12px;color:var(--ink3)">Arrives at ${hourPick("morningHour",notif.morningHour)}</div>
      <div style="padding:4px 16px 2px;font-size:13px;font-weight:700">Every evening <span style="color:var(--ink3);font-weight:600">(Sundays: your week)</span></div>
      <div class="chips" style="padding:2px 16px 6px">${opt("recapDay",notif.recapDay)}</div>
      <div style="padding:4px 16px 2px;font-size:13px;font-weight:700">Fridays: month so far</div>
      <div class="chips" style="padding:2px 16px 6px">${opt("recapMonth",notif.recapMonth)}</div>
      <div style="padding:0 16px 10px;font-size:12px;color:var(--ink3)">Arrives at ${hourPick("recapHour",notif.recapHour)}</div>
      <div class="wk-row"><button class="b b-ghost" onclick="openRecap('day')">Today</button><button class="b b-ghost" onclick="openRecap('week')">Week</button><button class="b b-ghost" onclick="openRecap('month')">Month</button></div>
      ${notif.on?`<div class="wk-row" style="padding-top:0"><button class="b b-primary" onclick="recapNow('day')">Send me today's now</button><button class="b b-ghost" onclick="recapNow('morning')">Send morning</button></div>`:``}
    </div>`;
    const h2 = B.querySelector("h2"); const after = h2 && h2.nextElementSibling;
    (after||h2).after(box.firstElementChild);
  }catch(e){ console.warn(e); }
};
})();
