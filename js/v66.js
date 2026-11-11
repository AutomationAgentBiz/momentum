/* =====================================================================
   v66 — stretches first, with how-tos (and room for the Netlify tag)
   v66 — more stretches in "Stretch it out after", each with a how-to
   ---------------------------------------------------------------------
   Pete's mobility stretches join the after-lifting stretch list. Each one
   gets a ▶ button that pops up the video right in the app, plus a
   one-line "how" under its name. The doorway chest stretch that was
   already there stays; nothing new was added for chest/shoulders.
   Ticks are for today only, as before — nothing goes into history.
   ===================================================================== */
(function(){
const $id = id => document.getElementById(id);
const yt = q => "https://www.youtube.com/results?search_query=" + encodeURIComponent(q);

/* name → how to do it + video. vid is a YouTube id (pops up in the app);
   q is a search, for the ones without a set video. */
const HOW = {
  "Cat-cow":                       {how:"On hands and knees, slowly round and arch your back within a comfortable range.", vid:"vdXoIJSFJMg", t:963},
  "Open-book upper-back rotation": {how:"Lie on your side and slowly open your top arm toward the other side. Keep the twist gentle.", vid:"OW6YHlxY6JI"},
  "90/90 hip switches":            {how:"Sit on the floor and rotate your bent knees side to side. Hands behind you for support.", vid:"m51AZSXMvEA"},
  "Supported deep squat":          {how:"Hold onto something sturdy, lower as far as is comfortable, and rise again. Builds ankle and hip control.", vid:"X8DnpBl7Hwk"},
  "Hip flexor lunge":              {how:"Kneeling lunge, hips pushed gently forward. 30 seconds per side, twice. Great after sitting.", vid:"gqoPYLUgP48"},
  "Hamstring stretch — towel or strap": {how:"Lie on your back, lift one leg with a towel or strap, and gently stretch. Then switch legs.", vid:"7sDw6uhba0w"},
  "Butterfly stretch":             {how:"Sit, put the soles of your feet together, pull your heels gently in and let your knees fall out. Inner thighs, groin, hips.", vid:"59rwJs4xbCc"},
  "Standing straddle stretch":     {how:"Feet wide and parallel, grow tall, then hinge forward from the hips and let your head hang. Hamstrings, inner thighs, low back.", q:"standing wide legged forward bend how to"}
};

/* the list: what was there, with the two near-duplicates swapped for Pete's versions */
const cool = PREP.lift.cool;
const swap = (oldName, row) => { const i = cool.findIndex(x=>x[0]===oldName); if(i>-1) cool[i]=row; else cool.push(row); };
swap("Kneeling hip flexor", ["Hip flexor lunge","2 min"]);
swap("Hamstring stretch",   ["Hamstring stretch — towel or strap","2 min"]);
const addBefore = (beforeName, rows) => {
  rows = rows.filter(r=>!cool.some(x=>x[0]===r[0]));
  const i = cool.findIndex(x=>x[0]===beforeName);
  if(i>-1) cool.splice(i, 0, ...rows); else cool.push(...rows);
};
addBefore("Hip flexor lunge", [["Cat-cow","2 min"],["Open-book upper-back rotation","2 min"],
                               ["90/90 hip switches","2 min"],["Supported deep squat","2 min"]]);
addBefore("Calf stretch on a wall", [["Butterfly stretch","1 min"],["Standing straddle stretch","1 min"]]);
/* Pete's cut list (Nov 11) */
["Chest doorway stretch","Wall bicep stretch","Lat stretch — hang or reach","Standing forward fold","Cat-cow","Child's pose"]
  .forEach(n=>{ const i=cool.findIndex(x=>x[0]===n); if(i>-1) cool.splice(i,1); });

/* Stretching comes first now: the stretch card moves to the top of the
   workout, ahead of the warm-up, and gets a bright look so it isn't missed. */
function moveStretchUp(){
  const body = $id("wkBody"); if(!body) return;
  const cards = [...body.children];
  const st = cards.find(c=>/togglePrepOpen\('lift-cool'/.test(c.innerHTML.slice(0,600)));
  const warm = cards.find(c=>/togglePrepOpen\('lift-warm'/.test(c.innerHTML.slice(0,600)));
  if(!st) return;
  st.classList.add("st66card");
  const t = st.querySelector(".card-title"); if(t) t.textContent = "🧘 Stretch first";
  const all = /all done/.test(st.textContent);
  st.classList.toggle("st66done", all);
  const closed = !st.querySelector(".prep");
  const n = st.querySelector(".card-head + .wk-note");
  if(n && closed) n.innerHTML = all ? "All done — nice. Now warm up and lift." : "<b>Start here.</b> Tap to open your stretches, then warm up and lift.";
  st.querySelectorAll(".wk-note").forEach(x=>{ if(/still warm/.test(x.textContent)) x.textContent = "Take it slow. Stop anything that pinches or hurts."; });
  const cmp = body.querySelector("#wsCmp");
  if(cmp) cmp.before(st); else if(warm) warm.before(st); else body.prepend(st);
}

/* ---- the pop-up ---- */
window.mmStretch66 = function(name){
  const h = HOW[name]; if(!h) return;
  const link = h.vid ? `https://www.youtube.com/watch?v=${h.vid}${h.t?`&t=${h.t}s`:""}` : yt(h.q);
  const frame = h.vid ? `<div class="st66v"><iframe src="https://www.youtube-nocookie.com/embed/${h.vid}?${h.t?`start=${h.t}&`:""}rel=0&playsinline=1"
        title="${esc(name)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>` : ``;
  closeAll();
  $id("nodeBody").innerHTML = `<h2>${esc(name)}</h2>
    <p class="st66p">${esc(h.how)}</p>${frame}
    <div class="btns" style="margin-top:12px;display:flex;gap:8px">
      <a class="b b-ghost st66a" href="${link}" target="_blank" rel="noopener noreferrer">${h.vid?"Open in YouTube":"Find a video on YouTube"}</a>
      <button class="b b-primary" style="flex:1" onclick="closeAll()">Done</button></div>`;
  openSheet("node");
};

/* closing the pop-up stops the video too */
const _ca66 = closeAll;
closeAll = function(){ try{ document.querySelectorAll("#nodeBody .st66v iframe").forEach(f=>f.remove()); }catch(e){} return _ca66.apply(this, arguments); };

/* ---- ▶ and the "how" line on each row ---- */
function decorate(){
  document.querySelectorAll("#wkBody .prep").forEach(row=>{
    if(row.querySelector(".st66b")) return;
    const nameEl = row.children[1]; if(!nameEl) return;
    const name = (nameEl.textContent||"").trim();
    const h = HOW[name]; if(!h) return;
    const how = document.createElement("div"); how.className = "st66h"; how.textContent = h.how;
    nameEl.appendChild(how);
    const b = document.createElement("div"); b.className = "st66b"; b.textContent = "▶"; b.title = "How to do it";
    b.setAttribute("role","button");
    b.onclick = ev => { ev.stopPropagation(); mmStretch66(name); };
    row.appendChild(b);
  });
}
const _rs66 = renderSession;
renderSession = function(){ const r = _rs66.apply(this, arguments); try{ moveStretchUp(); decorate(); }catch(e){} return r; };
try{ if(wkSession && $id("wsRep0")){ moveStretchUp(); decorate(); } }catch(e){}

/* The "Powered by Netlify" tag sits in the bottom-right corner on the
   Netlify address and can't be switched off on the free plan. On that
   address only, the bottom tabs sit a little higher so the tag lands
   below them instead of on top of Body / Review. */
try{ if(/netlify\.app$/.test(location.hostname)) document.body.classList.add("onnetlify"); }catch(e){}
})();
