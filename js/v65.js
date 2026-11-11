/* =====================================================================
   v65 — the scoreboard workout screen
   ---------------------------------------------------------------------
   Every move in a workout now shows:
     • a big name with its number (1, 2, 3…)
     • a gold "Last workout" box for the round you're on. Its reps and
       weight turn green (+), gold (+0) or red (−) live as you tap.
       The ▾ opens every round from last workout.
     • blue boxes for the rounds you already did today
     • a green "Log it" button: folds the move into one green line and
       slides you to the next move. Tap the green line to open it again.
   Plus a move counter at the top and bigger + / − buttons.

   Each round is now also saved on its own (rec.rr) so next time the gold
   box can show the real round, not the total split evenly. Older history
   is untouched — it just shows "~" (the total ÷ rounds) until then.
   Works the same for every workout: gym, P90X, Abs and ones you build.
   ===================================================================== */
(function(){
const $id = id => document.getElementById(id);

/* ---------- saving each round, not just the total ---------- */
const _ps65 = persistSession;
persistSession = function(done){
  const r = _ps65.apply(this, arguments);
  try{
    if(r && wkSession && wkSession.sid){
      const rec = (wkHist[wkSession.id]||[]).find(h=>h && h.sid===wkSession.sid);
      if(rec){
        const rr = {};
        sessEx().forEach(e=>{ rr[e.n] = (wkSession.entries[e.n]||[]).map(c=>({reps:+c.reps||0, wt:+c.wt||0, sec:+c.sec||0})); });
        rec.rr = rr; save();
      }
    }
  }catch(e){}
  return r;
};

/* ---------- last workout, one round ---------- */
function lastRound(e, R){
  const last = baseSess(wkSession.id);
  if(!last || !last.entries) return null;
  const rr = last.rr && last.rr[e.n] && last.rr[e.n][R];
  if(rr) return (+rr.reps>0 || +rr.sec>0) ? {reps:+rr.reps, wt:+rr.wt||0, sec:+rr.sec||0} : null;
  const tot = last.entries[e.n];
  if(!tot || !(+tot.reps>0)) return null;
  const n = Math.max(1, +last.rounds || wkSession.rounds || 1);
  if(R >= n) return null;
  return {reps:Math.round(tot.reps/n), wt:+tot.wt||0, sec:+tot.sec||0, approx:n>1};
}
const isTimed = e => e.t==="s";
const isWt    = e => e.t==="w";
function fmt(e, x){
  if(!x) return "—";
  if(isTimed(e)) return x.sec ? `${x.sec}s` : "—";
  if(!(+x.reps>0)) return "—";
  return isWt(e) && +x.wt ? `${x.reps} × ${x.wt}` : `${x.reps}`;
}
const col = (v,t) => v>t ? "up" : v<t ? "dn" : "eq";

/* the gold box: last workout's numbers, coloured against what you're doing now */
function goldInner(e, L, c){
  if(!L) return `<b class="g-big">—</b><div class="g-dl"><i>Nothing to beat yet</i></div>`;
  const ap = L.approx ? "~" : "";
  if(isTimed(e)){
    const has = c && +c.sec>0;
    return `<b class="g-big"><span class="${has?col(+c.sec,L.sec):""}">${L.sec}s</span></b>
      <div class="g-dl">${has?dl(+c.sec,L.sec,"s"):`<i>beat it</i>`}</div>`;
  }
  const hasR = c && +c.reps>0;
  const rS = `<span class="${hasR?col(+c.reps,L.reps):""}">${ap}${L.reps}</span>`;
  if(!(isWt(e) && L.wt)) return `<b class="g-big">${rS}</b><div class="g-dl">${hasR?dl(+c.reps,L.reps,""):`<i>tap +</i>`}</div>`;
  const wS = `<span class="${c?col(+c.wt||0,L.wt):""}">${L.wt}</span>`;
  return `<b class="g-big">${rS} × ${wS}</b>
    <div class="g-dl">${hasR?dl(+c.reps,L.reps,""):`<i>tap +</i>`}${dl(+c.wt||0,L.wt," lb")}</div>`;
}
function dl(a,b,u){ const x=a-b; return `<i class="${col(a,b)}">${x<0?"−":"+"}${Math.abs(x)}${u}</i>`; }

/* ---------- state for this session (saved with it) ---------- */
const lg = () => (wkSession.lg = wkSession.lg || {});
const isLogged = (n,R) => !!(lg()[n] && lg()[n][R]);
let unfold = {};      // moves you tapped open again — screen only
let dropOpen = {};    // which ▾ lists are open — screen only
let lastSid = null;
function rowOf(i){ const r=$id("wsRep"+i); return r && r.closest(".ex"); }
function skipped(row){ return !!(row && row.classList.contains("exskip")); }

/* ---------- draw one move ---------- */
function paintBoard(i){
  try{
    if(!wkSession) return;
    const e = sessEx()[i], row = rowOf(i); if(!e || !row) return;
    const R = wkSession.round-1, c = (wkSession.entries[e.n]||[])[R];
    let sb = row.querySelector(".sb65");
    if(!sb){
      sb = document.createElement("div"); sb.className = "sb65";
      const after = row.querySelector(".gymtip") || row.querySelector(".ex-top");
      after.after(sb);
    }
    const L = lastRound(e, R);
    const earlier = (wkSession.entries[e.n]||[]).slice(0, R).map((x,k)=>({x,k})).slice(-2)
      .map(({x,k})=>`<div class="t65"><b>${fmt(e,x)}</b><span>Today · R${k+1}</span></div>`).join("");
    const rounds = wkSession.rounds||1;
    const open = !!dropOpen[e.n];
    let list = "";
    if(open){
      const last = baseSess(wkSession.id);
      const when = last && last.d ? new Date(last.d+"T12:00:00").toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"}) : "";
      list = `<div class="dd65">${Array.from({length:rounds},(_,k)=>{ const x=lastRound(e,k);
          return `<div class="${k===R?"here":""}"><span>Round ${k+1}${k===R?" ← this round":""}</span><b>${x&&x.approx?"~":""}${fmt(e,x)}</b></div>`; }).join("")}
        ${when?`<div class="t">Last workout: ${when}${L&&L.approx?" · ~ means the round was guessed from the total":""}</div>`:""}</div>`;
    }
    sb.innerHTML = `<div class="row65${earlier?"":" solo"}">
        <div class="g65${open?" open":""}" onclick="mmDrop65(${i})" role="button" tabindex="0">
          <i class="chev">${open?"▴":"▾"}</i>${goldInner(e,L,c)}
          <span class="g-lbl">Last workout${rounds>1?` · R${R+1}`:""}</span></div>
        ${earlier}
      </div>${list}`;
  }catch(err){ console.warn(err); }
}

/* ---------- Log it / fold ---------- */
function paintFold(i){
  const e = sessEx()[i], row = rowOf(i); if(!e || !row) return;
  const R = wkSession.round-1, c = (wkSession.entries[e.n]||[])[R];
  if(skipped(row)){ row.classList.remove("exfold"); const b=row.querySelector(".log65"); if(b) b.remove(); return; }
  const done = isLogged(e.n, R);
  let btn = row.querySelector(".log65");
  if(!btn){ btn = document.createElement("button"); btn.className = "log65"; row.appendChild(btn); }
  btn.className = "log65" + (done ? " again" : "");
  btn.textContent = done ? "✓ Logged — fold it up" : "Log it";
  btn.onclick = ev => { ev.stopPropagation(); done ? fold(i) : logIt(i); };
  row.classList.toggle("exdone", done);
  const badge = row.querySelector(".donebadge"); if(badge && !done) badge.remove();
  const folded = done && !unfold[e.n+"|"+R];
  row.classList.toggle("exfold", folded);
  let line = row.querySelector(".fl65");
  if(folded){
    if(!line){ line = document.createElement("div"); line.className = "fl65"; row.prepend(line); }
    line.innerHTML = `<span class="ck">✓</span><b>${i+1}. ${esc(e.n)}</b><span class="v">${fmt(e,c)}</span><em>▾</em>`;
    line.onclick = () => { unfold[e.n+"|"+R] = true; paintFold(i); };
  } else if(line) line.remove();
}
function fold(i){ const e=sessEx()[i]; delete unfold[e.n+"|"+(wkSession.round-1)]; paintFold(i); paintCounter(); }
function logIt(i){
  const e = sessEx()[i]; if(!e) return;
  const R = wkSession.round-1, c = (wkSession.entries[e.n]||[])[R];
  if(!c || !(+c.reps>0 || +c.sec>0)){ toast("Put in your reps first"); return; }
  const m = lg(); m[e.n] = m[e.n] || []; m[e.n][R] = true;
  delete unfold[e.n+"|"+R];
  save(); try{ persistSession(false); }catch(err){}
  paintFold(i); paintCounter();
  // slide to the next move that still needs doing
  const EX = sessEx();
  for(let j=i+1;j<EX.length;j++){
    const r = rowOf(j); if(!r || skipped(r) || isLogged(EX[j].n,R)) continue;
    setTimeout(()=>{ r.scrollIntoView({behavior:"smooth", block:"center"}); r.classList.add("next65");
      setTimeout(()=>r.classList.remove("next65"), 1000); }, 60);
    return;
  }
  const left = EX.filter((x,j)=>{ const r=rowOf(j); return r && !skipped(r) && !isLogged(x.n,R); }).length;
  if(!left) toast(R+1 < (wkSession.rounds||1) ? `Round ${R+1} done 🔥 Tap Round ${R+2} when you're ready` : "Every move logged 🔥 Tap Finish workout");
}
window.mmDrop65 = function(i){ const e=sessEx()[i]; if(!e) return; dropOpen[e.n]=!dropOpen[e.n]; paintBoard(i); };

/* ---------- the counter at the top ---------- */
function paintCounter(){
  try{
    const first = rowOf(0); if(!first) return;
    const card = first.closest(".card"); if(!card) return;
    let el = card.querySelector(".mc65");
    if(!el){ el = document.createElement("div"); el.className = "mc65";
      const head = card.querySelector(".card-head"); if(head) head.after(el); else card.prepend(el); }
    const EX = sessEx(), R = wkSession.round-1;
    let total=0, done=0, at=0;
    EX.forEach((e,i)=>{ const r=rowOf(i); if(!r || skipped(r)) return; total++;
      if(isLogged(e.n,R)) done++; else if(!at) at=total; });
    const rounds = wkSession.rounds||1;
    el.innerHTML = `<div><b>${done>=total && total ? (R+1<rounds?`Round ${R+1} done 🔥`:"All logged 🔥") : `Move ${at||total} of ${total}`}</b>
      <span> · ${done} done</span><div class="bar"><i style="width:${total?Math.round(done/total*100):0}%"></i></div></div>
      ${rounds>1?`<span class="rr">Round ${R+1} of ${rounds}</span>`:""}`;
  }catch(e){}
}

/* ---------- hook in ---------- */
function paintAll(){
  if(!wkSession || !$id("wsRep0")) return;
  if(wkSession.sid!==lastSid){ unfold={}; dropOpen={}; lastSid=wkSession.sid; }
  sessEx().forEach((e,i)=>{
    const row = rowOf(i); if(!row) return;
    row.classList.add("v65");
    const nm = row.querySelector(".ex-n");
    if(nm && !nm.querySelector(".num65")){ const b=document.createElement("span"); b.className="num65"; b.textContent=i+1; nm.prepend(b); }
    // a one-off move keeps its ✕ even though the old "last time" line is hidden
    const x = row.querySelector(".ex-last .xrm"); if(x && nm && !nm.querySelector(".xrm")) nm.appendChild(x);
    paintBoard(i); paintFold(i);
  });
  paintCounter();
}
const _rs65 = renderSession;
renderSession = function(){ const r = _rs65.apply(this, arguments); paintAll(); return r; };
const _pc65 = paintChase;
paintChase = function(i){ const r = _pc65.apply(this, arguments); paintBoard(i); return r; };
const _pt65 = paintTotals;
paintTotals = function(){ const r = _pt65.apply(this, arguments);
  try{ if(wkSession && $id("wsRep0")) sessEx().forEach((e,i)=>{ paintBoard(i); paintFold(i); }); paintCounter(); }catch(e){} return r; };

const _rep65 = repStep;
repStep = function(i,d){
  try{
    const e = sessEx()[i], R = wkSession.round-1, c = e && (wkSession.entries[e.n]||[])[R];
    if(d>0 && c && !(+c.reps) && !isTimed(e)){
      const L = lastRound(e,R);
      if(L && L.reps){ setReps(i, L.reps, 1); toast(`Filled in last time's ${L.reps} — tap + or − to change it`); return; }
    }
  }catch(err){}
  return _rep65.apply(this, arguments);
};
window.mm65 = {lastRound, paintAll};
try{ if(wkSession && $id("wsRep0")) paintAll(); }catch(e){}
})();
