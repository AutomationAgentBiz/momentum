/* =====================================================================
   v64 — come back to where you were
   ---------------------------------------------------------------------
   1. Close the app, open it again: same page, same spot on the page.
      (Before, a fresh open always started on Today at the top, unless
      you happened to be inside a workout.)
   2. Leave a workout for another tab and tap Workouts again: you're
      back inside the workout at the same move, not on the list.
   Nothing here touches workouts, history or settings. It only remembers
   which page you were on and how far down — in its own small key.
   ===================================================================== */
(function(){
const $id = id => document.getElementById(id);
const KEY = "momentum.spot";
const FRESH_MS = 12*3600*1000;          // after half a day, start fresh on Today

const viewNow = () => ((document.querySelector(".view.active")||{}).id||"").replace(/^view-/,"");
const inSess  = () => viewNow()==="workouts" && !!wkSession && !!$id("wsRep0");

function remember(){
  try{
    const v = viewNow(); if(!v) return;
    localStorage.setItem(KEY, JSON.stringify({
      view: v, y: Math.round(window.scrollY||0),
      sid: inSess() ? wkSession.sid : null, at: Date.now() }));
  }catch(e){}
}
let t = null;
window.addEventListener("scroll", ()=>{ clearTimeout(t); t = setTimeout(remember, 300); }, {passive:true});
document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="hidden") remember(); });
window.addEventListener("pagehide", remember);

/* Put the workout screen back up the same way opening it does — title,
   back arrow, tabs hidden — without starting a new session. */
function reopenSession(){
  const w = wkById(wkSession.id); if(!w) return false;
  try{
    $id("wkTabs").parentElement.style.display = "none";
    $id("wkTitle").textContent = w.name;
    $id("wkSub").textContent = "Picking up where you left off";
    $id("wkBack").style.display = "flex";
  }catch(e){}
  renderSession();
  return true;
}
function scrollBack(y){
  if(!(y>0)) return;
  const put = () => { if(Math.abs((window.scrollY||0) - y) > 30) window.scrollTo(0, y); };
  requestAnimationFrame(()=>requestAnimationFrame(put));
  setTimeout(put, 350);
  setTimeout(put, 900);                 // once fonts and the gym tips have drawn
}
const sidMatches = sid => !!wkSession && !!sid &&
  (wkSession.sid===sid || (wkSession.pair && wkSession.pair.sid===sid));

/* ---- 1. on a fresh open ---- */
function resume(){
  try{
    if(location.hash) return;                                   // a notification link wins
    const st = JSON.parse(localStorage.getItem(KEY)||"null");
    if(!st || !st.view || Date.now()-(st.at||0) > FRESH_MS) return;
    if(!$id("view-"+st.view)) return;
    if(viewNow()!==st.view) go(st.view);
    if(st.view==="workouts" && st.sid){
      if(sidMatches(st.sid) && !inSess()){
        if(wkSession.sid!==st.sid && wkSession.pair){            // you were on the other half
          const a=wkSession, b=a.pair; delete a.pair; b.pair=a; wkSession=b; }
        reopenSession();
      }
    }
    scrollBack(st.y);
  }catch(e){ console.warn(e); }
}
setTimeout(resume, 200);                // after the older start-up code has drawn its page

/* ---- 2. Workouts tab while a workout is open ---- */
let left = null;                        // {sid, y} when you stepped out of a live workout
const _go64 = go;
go = function(v){
  const from = viewNow();
  if(from==="workouts" && v!=="workouts") left = inSess() ? {sid:wkSession.sid, y:window.scrollY||0} : null;
  const r = _go64.apply(this, arguments);
  try{
    if(v==="workouts" && from!=="workouts" && left && sidMatches(left.sid) && wkSession.sid===left.sid){
      const y = left.y; left = null;
      if(reopenSession()) scrollBack(y);
    }
  }catch(e){}
  return r;
};
window.momentumRemember = remember;
})();
