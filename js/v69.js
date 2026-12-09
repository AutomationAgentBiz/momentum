/* =====================================================================
   v69 — Pete's Dec 9 requests (each runs once on the phone, then never again)
     1. Rest timer: 2 minutes by default.
     2. Abs: Seated Bicycles, Oblique V-Ups and Leg Climbs become two moves
        each (forward / backward, left / right). Past numbers are kept.
     3. Dec 8 Upper Body A: adds the round 3 curls he couldn't log (8 × 35).
   ===================================================================== */
(function(){
const DONE = k => { try{ return localStorage.getItem("momentum.v69."+k)==="1"; }catch(e){ return true; } };
const MARK = k => { try{ localStorage.setItem("momentum.v69."+k, "1"); }catch(e){} };
let changed = false;

/* 1. two-minute rest */
if(!DONE("rest")){
  try{ localStorage.setItem("momentum.rest", "120"); }catch(e){}
  MARK("rest");
}

/* 2. abs: split three moves */
if(!DONE("abs")){
  try{
    const w = wkById("core");
    if(w){
      const splits = {
        "Seated Bicycles": ["Seated Bicycles — Forward", "Seated Bicycles — Backward"],
        "Oblique V-Ups":   ["Oblique V-Ups — Left",      "Oblique V-Ups — Right"],
        "Leg Climbs":      ["Leg Climbs — Left",         "Leg Climbs — Right"]
      };
      const out = [];
      w.ex.forEach(e=>{
        const s = splits[e.n];
        if(s && !w.ex.some(x=>x.n===s[0])){
          s.forEach(n=>out.push(Object.assign({}, e, {n})));
          if(wkSession && wkSession.id==="core"){
            s.forEach(n=>{ if(!wkSession.entries[n])
              wkSession.entries[n] = Array.from({length:wkSession.rounds||1}, ()=>({reps:0, wt:0})); });
          }
          changed = true;
        } else out.push(e);
      });
      w.ex = out;
    }
    MARK("abs");
  }catch(e){ console.warn("v69 abs", e); }
}

/* 3. Dec 8 round 3 curls */
if(!DONE("dec8")){
  try{
    const rec = ((wkHist||{})["g-ua"]||[]).find(h=>h && h.d==="2026-12-08" && h.rr && h.rr["Dumbbell Biceps Curls"]);
    if(rec){
      const rr = rec.rr["Dumbbell Biceps Curls"];
      while(rr.length < 3) rr.push({reps:0, wt:0});
      if(!(+rr[2].reps > 0)){
        rr[2] = Object.assign({}, rr[2], {reps:8, wt:35});
        const done = rr.filter(c=>c && +c.reps>0);
        rec.entries = rec.entries || {};
        rec.entries["Dumbbell Biceps Curls"] = {
          reps: done.reduce((a,c)=>a+(+c.reps||0),0),
          wt: done.reduce((m,c)=>Math.max(m,+c.wt||0),0)
        };
        rec.logged = (+rec.logged||0) + 1;
        rec.vol = (+rec.vol||0) + 8*35;
        rec.ut = Date.now();
        changed = true;
      }
      MARK("dec8");
    } else if(Object.keys(wkHist||{}).length){
      MARK("dec8");            // nothing to fix on this device's copy
    }
  }catch(e){ console.warn("v69 dec8", e); }
}

if(changed){
  try{ save(); }catch(e){}
  try{ if(typeof logChange==="function") logChange("v69: 2-min rest, abs split left/right, Dec 8 round 3 curls"); }catch(e){}
  try{ if(document.getElementById("wsRep0")) renderSession(); }catch(e){}
}
})();
