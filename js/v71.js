/* v71 — data fix Pete approved: remove the stray Upper Body A on Dec 9
   (1 set of Dumbbell Bench Press 10 x 30 tapped by accident — he did legs that day).
   Very narrow match, and it stays gone after a sync. */
(function(){
const stray71 = r => r && r.d==="2026-12-09" && r.partial!==false && (+r.logged||0)<=1 &&
  Object.keys(r.rr||{})[0]==="Dumbbell Bench Press" &&
  Object.values(r.rr||{}).flat().filter(x=>x && +x.reps>0).length<=1;
const _mdl71 = mergeDayList;
mergeDayList = function(){ const out=_mdl71.apply(this, arguments);
  return Array.isArray(out) ? out.filter(r=>!stray71(r)) : out; };
try{
  if(!localStorage.getItem("momentum.v71.stray")){
    const l = wkHist && wkHist["g-ua"];
    if(Array.isArray(l) && l.some(stray71)){ wkHist["g-ua"] = l.filter(r=>!stray71(r)); try{ saveNow(); }catch(e){ try{ save(); }catch(_){} } }
    localStorage.setItem("momentum.v71.stray","1");
  }
}catch(e){}
window.mm71stray = stray71;
})();
