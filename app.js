const WHATIF_HTML="<article class=\"whatif\">\n  <div class=\"pagehead\"><div><span class=\"lbl\">2026 \u00b7 A results-based what-if</span><h2 class=\"h1\">What if Antonelli had never raced in 2026?</h2>\n  <p>A hypothetical, just for fun. Remove Kimi Antonelli from the recorded Grand Prix and Sprint classifications and see how the points change. This imagines his absence; it implies no wrongdoing.</p></div></div>\n  <div id=\"wi-live\"><p class=\"note2\">Enable JavaScript to calculate this scenario from the site's latest results.</p></div>\n  <section class=\"dsec\"><div class=\"sec\"><h2>How this works</h2></div>\n  <p>For every Grand Prix and Sprint with a published result on Track Almanac, remove Antonelli and move each classified finisher behind him up one place. Award Grand Prix points of 25\u201318\u201315\u201312\u201310\u20138\u20136\u20134\u20132\u20131 and Sprint points of 8\u20137\u20136\u20135\u20134\u20133\u20132\u20131. Unclassified finishers receive no points. Wins count Grands Prix only.</p>\n  <p>This is arithmetic, not a prediction: strategy, incidents, retirements, qualifying and the behaviour of other drivers are not resimulated. Points gained by other drivers need not equal Antonelli's original total. Ties use Grand Prix finishing-position countback; unresolved ties share a position.</p>\n  <p>Remaining points are the maximum one driver can score from Grands Prix and Sprints still awaiting results, using the site's calendar and session schedule. A driver within that total of the leader can still catch or tie them on points; this does not resolve future countback ties.</p>\n  <p class=\"note2\">Calculated in your browser from Track Almanac's own session tables. New results and corrections are included on your next page load. <a href=\"/championship/\" data-go=\"championship\">Compare the actual championship \u2192</a></p></section>\n</article>\n";
/* Pure recalculation: never mutates the live classifications or standings. */
function withoutAntonelli(season=SEASON,races=RACES,drivers=DRIVERS,schedule=SCHED){
  const key=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const people=new Map(drivers.map(d=>[key(d[0].split(' ').pop()),{name:d[0],team:d[2],actual:0,points:0,wins:0,finishes:[],actualFinishes:[]}]));
  const person=s=>{const k=key(s);if(!people.has(k))people.set(k,{name:s,team:'',actual:0,points:0,wins:0,finishes:[],actualFinishes:[]});return people.get(k);};
  const classified=row=>/^\d+$/.test(String(row[0]))&&Number(row[0])>0;
  const gpPoints=[25,18,15,12,10,8,6,4,2,1],sprintPoints=[8,7,6,5,4,3,2,1];
  const winners=[];let gp=0,sprints=0,remaining=0,latest=null;
  for(const r of [...races].sort((a,b)=>a.r-b.r)){
    const s=season[String(r.r)]||{},hasGP=!!s.race?.length,hasSprint=!!s.sprint?.length;
    const sprintScheduled=!!r.sprint||(schedule[String(r.r)]?.[1]||[]).some(x=>x[0]==='Sprint');
    if(!hasGP)remaining+=25;if(sprintScheduled&&!hasSprint)remaining+=8;
    for(const [type,points] of [['race',gpPoints],['sprint',sprintPoints]]){
      if(!s[type]?.length)continue;
      if(type==='race'){gp++;latest=r;}else sprints++;
      const rows=s[type].filter(classified).slice().sort((a,b)=>Number(a[0])-Number(b[0]));
      const antonelli=rows.find(row=>key(row[2])==='antonelli');
      for(const row of rows){
        const p=person(row[2]),pos=Number(row[0]);p.actual+=Number(row[5])||0;
        if(type==='race')p.actualFinishes[pos]=(p.actualFinishes[pos]||0)+1;
        if(key(row[2])==='antonelli')continue;
        const promoted=pos-(antonelli&&pos>Number(antonelli[0])?1:0);
        p.points+=points[promoted-1]||0;
        if(type==='race'){p.finishes[promoted]=(p.finishes[promoted]||0)+1;if(promoted===1)p.wins++;}
      }
      if(type==='race'){
        const original=rows.find(row=>Number(row[0])===1),winner=rows.find(row=>key(row[2])!=='antonelli'&&Number(row[0])-(antonelli&&Number(row[0])>Number(antonelli[0])?1:0)===1);
        if(winner)winners.push({round:r.r,race:r.short,name:person(winner[2]).name,changed:original!==winner});
      }
    }
  }
  const compare=(a,b,actual=false)=>{
    const diff=actual?b.actual-a.actual:b.points-a.points;if(diff)return diff;
    const af=actual?a.actualFinishes:a.finishes,bf=actual?b.actualFinishes:b.finishes;
    for(let i=1;i<Math.max(af.length,bf.length);i++){const n=(bf[i]||0)-(af[i]||0);if(n)return n;}return 0;
  };
  const rank=(rows,actual=false)=>{const sorted=rows.sort((a,b)=>compare(a,b,actual)||a.name.localeCompare(b.name));let rank=1;return sorted.map((p,i)=>{if(i&&compare(sorted[i-1],p,actual))rank=i+1;return {...p,rank};});};
  const all=[...people.entries()],revised=rank(all.filter(([k])=>k!=='antonelli').map(([,p])=>p)),actual=rank([...people.values()],true);
  return {revised,actual,winners,gp,sprints,remaining,latest,compare};
}
function viewWithoutAntonelli(){return WHATIF_HTML;}
function initWithoutAntonelli(){
  const host=document.getElementById('wi-live');if(!host)return;
  const result=withoutAntonelli(),{revised,latest,remaining,winners}=result,lead=revised[0];
  const contenders=lead?revised.filter(p=>lead.points-p.points<=remaining):[];
  const transferred=winners.filter(w=>w.changed),gain=revised.reduce((best,p)=>p.points-p.actual>best.points-best.actual?p:best,revised[0]);
  const teams=CONSTRUCTORS.map(c=>({name:c[0],points:revised.filter(d=>d.team===c[0]).reduce((n,d)=>n+d.points,0)})).sort((a,b)=>b.points-a.points);
  host.innerHTML=`<p class="lbl">${latest?`After round ${latest.r} · ${esc(latest.gp)}`:'No finished Grand Prix yet'} · ${result.gp} Grands Prix + ${result.sprints} Sprints</p>
    <div class="wi-cards">${[['Scenario leader',lead?.name||'—',`${lead?.points||0} points`],['Largest gain',gain?`+${gain.points-gain.actual}`:'0',gain?.name||'—'],['Wins reassigned',transferred.length,'Grand Prix victories'],['Points remaining',remaining,`${contenders.length} drivers can catch or tie the lead`]].map(([label,value,note])=>`<div class="wi-card"><span class="lbl">${label}</span><b class="${typeof value==='string'&&!/^[+0-9]+$/.test(value)?'wi-name':''}">${esc(value)}</b><small>${esc(note)}</small></div>`).join('')}</div>
    <section class="dsec"><div class="sec"><h2>The championship rewritten</h2></div>
    <div class="wi-controls"><label>Table <select id="wi-mode"><option value="revised">Without Antonelli</option><option value="actual">Actual standings</option></select></label><label>Find a driver <input id="wi-search" type="search" placeholder="Driver name"></label><label><input id="wi-all" type="checkbox"> Full field</label></div>
    <p class="note2">Select a driver to compare points. Actual points are summed from the same completed session tables.</p>
    <div id="wi-table"></div><div id="wi-spotlight" class="wi-spotlight" aria-live="polite"></div></section>
    <section class="dsec"><div class="sec"><h2>The winners change</h2><span class="lbl">${transferred.length} inherited victories</span></div><p>Grand Prix winners in this scenario. Marked victories pass to the next classified finisher.</p><ol class="wi-wins">${winners.map(w=>`<li><small>Round ${w.round} · ${esc(w.race)}</small><b>${esc(w.name)}</b>${w.changed?'<small>Inherited victory</small>':''}</li>`).join('')}</ol></section>
    <section class="dsec"><div class="sec"><h2>The title picture</h2></div><p>${lead?`${esc(lead.name)} leads with ${lead.points} points. ${revised[1]?`${esc(revised[1].name)} is ${lead.points-revised[1].points} points behind.`:''}`:'Awaiting results.'} There are ${remaining} points still available per driver.</p><p>Within reach on points: ${contenders.map(p=>`${esc(p.name)} (${p.points}, ${p.wins} GP wins)`).join('; ')||'—'}.</p>
    <ul class="wi-next">${RACES.filter(r=>!(SEASON[r.r]?.race?.length)).map(r=>`<li>Round ${r.r} · ${esc(r.gp)} · ${esc(r.date)}</li>`).join('')||'<li>All Grands Prix completed.</li>'}</ul></section>
    <section class="dsec"><div class="sec"><h2>Constructors in this scenario</h2></div><p>Points attributed using each driver's team in the site's current driver list.</p><ol>${teams.map(t=>`<li>${esc(t.name)} · ${t.points} points</li>`).join('')}</ol></section>`;
  const spotlight=p=>{document.getElementById('wi-spotlight').innerHTML=`<span class="lbl">Driver spotlight</span><p><b>${esc(p.name)}</b> · Actual: ${p.actual} · Without Antonelli: ${p.points} · GP wins: ${p.wins}</p>`;};
  function refresh(){
    const actual=document.getElementById('wi-mode').value==='actual',query=document.getElementById('wi-search').value.toLowerCase();
    const list=actual?result.actual:revised,filtered=list.filter(p=>p.name.toLowerCase().includes(query)),shown=document.getElementById('wi-all').checked||query?filtered:filtered.slice(0,10);
    document.getElementById('wi-table').innerHTML=`<table class="t wi-table"><caption>${actual?'Actual standings':'Hypothetical standings without Antonelli'}</caption><thead><tr><th scope="col" class="n">Pos</th><th scope="col">Driver / team</th><th scope="col" class="n">Actual</th><th scope="col" class="n">Gain</th><th scope="col" class="n">Revised</th><th scope="col" class="n">Wins</th></tr></thead><tbody>${shown.map(p=>`<tr><td class="n">${p.rank}</td><td><div class="wi-driver"><span class="sw" style="background:${tcol(p.team)}" aria-hidden="true"></span><div><button type="button" data-wi-driver="${esc(p.name)}">${esc(p.name)}</button><small>${esc(p.team)}</small></div></div></td><td class="n">${p.actual}</td><td class="n">${p.name==='Kimi Antonelli'?'—':`+${p.points-p.actual}`}</td><td class="n">${p.name==='Kimi Antonelli'?'—':p.points}</td><td class="n">${p.name==='Kimi Antonelli'?'—':p.wins}</td></tr>`).join('')||'<tr><td colspan="6">No matching drivers found.</td></tr>'}</tbody></table>`;
  }
  host.querySelectorAll('select,input').forEach(el=>el.addEventListener('input',refresh));
  host.addEventListener('click',e=>{const b=e.target.closest('[data-wi-driver]');if(b){const p=result.actual.find(p=>p.name===b.dataset.wiDriver);if(p)spotlight(p);}});
  refresh();if(lead)spotlight(lead);
}


const teamOf=n=>(DRIVERS.find(d=>d[0]===n)||[])[2];
Object.keys(ARCHTXT).forEach(y=>{ARCHIVE[y]=ARCHTXT[y];});ARCHIVE[2027]={next:true};
const $=s=>document.querySelector(s);
/* ---------- ROUTING: #hash inside the claude.ai artifact, real paths on trackalmanac.com ---------- */
const PATHMODE=!!window.TA_PATHS;
let NAVD=false;
if(PATHMODE){try{const dsc=Object.getOwnPropertyDescriptor(Document.prototype,"title");Object.defineProperty(document,"title",{configurable:true,get(){return dsc.get.call(document);},set(v){if(NAVD)dsc.set.call(document,v);}});}catch(e){}}
const SLUG=r=>r.short.replace(" (Sepang)","").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const STATIC_KEYS=["season","news","championship","drivers","teams","calendar","archive","history","dictionary","game","about","contact","privacy","terms","disclaimer","sitemap"];
function keyToPath(k){if(k==="without-antonelli")return "/what-if/without-antonelli/";let m;if(!k||k==="season")return "/";if(k==="overview")return "/season/2026/";if(m=k.match(/^ovrace-(\d+)$/))return "/season/2026/?race="+m[1];
  if(m=k.match(/^detail-(\d+)(?:-(\w+))?$/)){const r=RACES.find(x=>x.r===+m[1]);return r?`/races/2026/${SLUG(r)}/${m[2]?"#"+m[2]:""}`:"/";}
  if(m=k.match(/^race-(\d+)$/))return "/?race="+m[1];
  if(m=k.match(/^driver-(\w+)$/))return "/drivers/?driver="+m[1];
  if(m=k.match(/^team-([\w-]+)$/))return "/teams/?team="+m[1];
  if(m=k.match(/^archive-(\d{4})$/))return `/archive/${m[1]}/`;
  if(k==="archive-1946-1949")return "/archive/1946-1949/";
  if(k.startsWith("pre:"))return k.slice(4);
  if(m=k.match(/^history-([\w-]+)$/))return "/history/drivers/"+m[1]+"/";
  if(k==="hcons")return "/history/constructors/";
  if(k==="hcirc")return "/history/circuits/";
  if(k==="hregs")return "/history/regulations/";
  if(m=k.match(/^hcirc-([\w-]+)$/))return "/history/circuits/"+m[1]+"/";
  if(m=k.match(/^hcons-([\w-]+)$/))return "/history/constructors/?team="+m[1];
  if(m=k.match(/^heng-([\w-]+)$/))return "/history/constructors/?engine="+m[1];
  if(k==="game-picks")return "/game/picks/";if(k==="game-lb")return "/game/leaderboard/";if(k==="game-leagues")return "/game/leagues/";if(k==="game-account")return "/game/account/";
  if(k==="sitemap")return "/site-map/";
  return "/"+k+"/";}
const H=k=>PATHMODE?keyToPath(k):"#"+k;
const isLegacy=h=>!!h&&(STATIC_KEYS.includes(h)||/^(race|detail|driver|team|archive)-/.test(h));
function pathToKey(){if(/^\/what-if\/without-antonelli\/?$/.test(location.pathname))return "without-antonelli";const p=location.pathname.replace(/index\.html$/,""),q=new URLSearchParams(location.search),h=decodeURIComponent(location.hash.slice(1));let m;
  if(/^\/season\/2026\/?$/.test(p))return q.get("race")?"ovrace-"+q.get("race"):"overview";
  if(p==="/"){if(isLegacy(h))return {legacy:h};return q.get("race")?"race-"+q.get("race"):"season";}
  if(m=p.match(/^\/races\/2026\/([a-z0-9-]+)\/?$/)){const r=RACES.find(x=>SLUG(x)===m[1]);return r?"detail-"+r.r+(h&&/^\w+$/.test(h)?"-"+h:""):"notfound";}
  if(m=p.match(/^\/archive\/(\d{4})\/?$/))return ARCHIVE[+m[1]]?"archive-"+m[1]:"notfound";
  if(/^\/archive\/1946-1949\/?$/.test(p))return "archive-1946-1949";
  if(/^\/drivers\/?$/.test(p))return q.get("driver")?"driver-"+q.get("driver"):"drivers";
  if(/^\/teams\/?$/.test(p))return q.get("team")?"team-"+q.get("team"):"teams";
  if(/^\/history\/?$/.test(p))return q.get("driver")?"history-"+q.get("driver"):"history";
  if(/^\/history\/regulations\/?$/.test(p))return "hregs";
  /* full pages built by build.py (driver, circuit, season review): shown as served, see showPre() */
  if(/^\/history\/(drivers|circuits)\/[a-z0-9-]+\/?$/.test(p)||/^\/review\/\d{4}\/?$/.test(p)||/^\/stories\/([a-z0-9-]+\/?)?$/.test(p)||/^\/fun-facts\/?$/.test(p))return "pre:"+(p.endsWith("/")?p:p+"/");
  if(/^\/history\/circuits\/?$/.test(p))return q.get("circuit")?"hcirc-"+q.get("circuit"):"hcirc";
  if(/^\/history\/constructors\/?$/.test(p))return q.get("team")?"hcons-"+q.get("team"):q.get("engine")?"heng-"+q.get("engine"):"hcons";
  if(/^\/site-map\/?$/.test(p))return "sitemap";
  if(/^\/game\/?$/.test(p))return "game";if(/^\/game\/picks\/?$/.test(p))return "game-picks";if(/^\/game\/leaderboard\/?$/.test(p))return "game-lb";if(/^\/game\/leagues\/?$/.test(p))return "game-leagues";if(/^\/game\/account\/?$/.test(p))return "game-account";
  m=p.match(/^\/([a-z]+)\/?$/);return m&&STATIC_KEYS.includes(m[1])?m[1]:"notfound";}
function curKey(){if(!PATHMODE)return (location.hash||"#season").slice(1)||"season";
  const k=pathToKey();if(k&&k.legacy){const L=k.legacy.replace(/^race-(\d+)$/,"detail-$1");history.replaceState(null,"",keyToPath(L));NAVD=true;return L;}return k;}
function go(k,replace){NAVD=true;if(PATHMODE){history[replace?"replaceState":"pushState"](null,"",keyToPath(k));route();}
  else if(replace){history.replaceState(null,"","#"+k);route();} else if(location.hash==="#"+k)route(); else location.hash=k;}
function pageTitle(k){if(k==="without-antonelli")return "What if Antonelli had never raced in 2026? | Track Almanac";const T=" | Track Almanac";let m;
  if(k==="overview"||k.startsWith("ovrace-"))return `2026 F1 Season Overview: Every Race, Result & Standings${T}`;if(k==="news")return `F1 News: Announcements, Results & Paddock Talk${T}`;
  if(!k||k==="season"||k.startsWith("race-"))return "Track Almanac · Races. Drivers. Teams. Numbers.";
  if(m=k.match(/^detail-(\d+)/)){const r=RACES.find(x=>x.r===+m[1]);if(!r)return "Track Almanac";const n=r.gp.replace(" (Sepang)","");return r.res?`${n} 2026: Results, Grid & Lap Chart${T}`:`${n} 2026: Schedule, Session Times & Results${T}`;}
  if(k==="archive-1946-1949")return `Grand Prix Racing 1946–1949: Before the F1 World Championship${T}`;
  if(k.startsWith("hcons-")&&HIST&&HIST.tbyid&&HIST.tbyid[k.slice(6)])return `${HIST.tbyid[k.slice(6)].n}: F1 Team History, Stats & Records${T}`;
  if(k.startsWith("heng-")&&HIST&&HIST.ebyid&&HIST.ebyid[k.slice(5)])return `${HIST.ebyid[k.slice(5)].n} F1 Engines: History, Stats & Records${T}`;
  if(k.startsWith("hcirc-")&&HIST&&HIST.cbyid&&HIST.cbyid[k.slice(6)])return `${HIST.cbyid[k.slice(6)].n}: F1 Winners, Lap Record & History${T}`;
  if(k==="hcirc"||k.startsWith("hcirc-"))return `F1 Circuits: Every Track, Lap Records & Calendar Changes${T}`;
  if(k==="hregs")return `History of F1 Regulations 1946–2026 and Beyond, Explained${T}`;
  if(k==="game")return `Track Almanac Predictor: Free F1 Prediction Game${T}`;if(k==="game-picks")return `My Picks · Predictor${T}`;if(k==="game-lb")return `Predictor Leaderboard 2026${T}`;if(k==="game-leagues")return `Predictor Leagues${T}`;if(k==="game-account")return `Predictor Account${T}`;
  if(k==="hcons"||k.startsWith("hcons-")||k.startsWith("heng-"))return `F1 Constructors History: Every Team, Champion, Engine & Record${T}`;
  if(k.startsWith("history-")&&HIST&&HIST.byid[k.slice(8)])return `${HIST.byid[k.slice(8)].n}: F1 Career Stats, Wins & Results${T}`;
  if(k==="history"||k.startsWith("history-"))return `F1 History: Every Driver, World Champion & All-Time Record${T}`;
  if(m=k.match(/^archive-(\d{4})$/)){const y=+m[1],a=ARCHIVE[y]||{};return a.next?`2027 F1 Calendar: All ${CAL2027.length} Races & Sprint Dates${T}`:a.live?`2026 Formula 1 Season${T}`:`${y} Formula 1 Season: Results, Standings & Champion${T}`;}
  if(k.startsWith("driver-")){const b=BIO[k.slice(7)];return b?`${b.name}: Profile, 2026 Season & Career Stats${T}`:`2026 F1 Drivers${T}`;}
  if(k.startsWith("team-")){const n=teamByKey(k.slice(5));return n?`${(TEAMBIO[n]||{}).name||n}: 2026 Line-up, Car & Record${T}`:`2026 F1 Teams${T}`;}
  return ({championship:"2026 F1 Championship Standings & Points Breakdown",drivers:"2026 F1 Drivers: Profiles, Stats & Standings",teams:"2026 F1 Teams: Line-ups, Cars & Standings",calendar:"2026 F1 Calendar: Dates, Circuits & Results",dictionary:"F1 Dictionary: Formula 1 Terms, Slang & Radio Calls Explained",archive:"F1 Season Archive 1946–2025: Results & Champions",sitemap:"Site Map",notfound:"Page not found"}[k]||((PAGES[k]||{}).t)||"Track Almanac")+T;}
function h1Text(k){let m;if(k==="overview")return "2026 Formula 1 season overview";if(k==="news")return "Formula 1 news";
  if(!k||k==="season"||k.startsWith("race-"))return "2026 Formula 1 season";
  if(m=k.match(/^detail-(\d+)/)){const r=RACES.find(x=>x.r===+m[1]);return r?r.gp.replace(" (Sepang)","")+" 2026":"";}
  if(k==="archive")return "Formula 1 season archive";
  if(k==="archive-1946-1949")return "Grand Prix racing 1946–1949";
  if(k==="history"||k.startsWith("history-"))return "Formula 1 history: drivers";
  if(k==="hcons"||k.startsWith("hcons-")||k.startsWith("heng-"))return "Formula 1 history: constructors";
  if(k==="hcirc"||k.startsWith("hcirc-"))return "Formula 1 history: circuits";
  if(m=k.match(/^archive-(\d{4})$/)){const a=ARCHIVE[+m[1]];return !a?"Formula 1 season archive":a.next?"2027 F1 calendar":m[1]+" Formula 1 season";}
  if(k.startsWith("driver"))return "2026 F1 drivers";
  if(k.startsWith("team"))return "2026 F1 teams";
  return {championship:"2026 F1 Championship standings",calendar:"2026 F1 calendar"}[k]||"";}
function setKey(k){if(PATHMODE)history.replaceState(null,"",keyToPath(k));else history.replaceState(null,"","#"+k);}
function viewCalendar(){return `<div class="pagehead"><div><span class="lbl">2026 Formula 1 World Championship</span><h2 class="h1">2026 Calendar</h2>
  <p>All ${RACES.length} rounds of the 2026 season with dates, circuits and results. Select a race for the full weekend.</p></div></div>
  <div class="tw"><table class="t gpt"><thead><tr><th class="n">Rd</th><th>Grand Prix</th><th>Circuit</th><th>Weekend</th><th>Race (your time)</th><th>Format</th><th>Winner</th></tr></thead><tbody>
  ${RACES.map(r=>{const st=raceStart(r);const w=r.res?r.res.pod[0][0]:null;return `<tr class="go" data-detail="${r.r}"><td class="n">${r.r}</td><td>${flagOf(RACECC[r.track])} <a href="${H("detail-"+r.r)}" data-detail="${r.r}"><b>${esc(r.gp.replace(" (Sepang)",""))}</b></a></td><td style="color:var(--ink-2)">${esc(r.circuit)}, ${esc(r.city)}</td><td class="m">${esc(r.days||fmt(r.date))}</td><td class="m">${st?tfmt(st,null):fmt(r.date)}</td><td>${r.sprint?'<span class="tag sig" style="margin:0">Sprint</span>':'<span style="color:var(--ink-3)">Standard</span>'}</td><td>${w?`<b>${esc(w)}</b>`:r===nextRace?'<span class="tag" style="margin:0">Next</span>':'<span style="color:var(--ink-3)">—</span>'}</td></tr>`;}).join("")}
  </tbody></table></div>`;}
function viewNotFound(){return `<article class="doc"><span class="lbl">404</span><h1>Page not found</h1><p>That page doesn't exist. Try the <a href="${H("season")}" data-go="season">2026 season</a>, the <a href="${H("calendar")}" data-go="calendar">calendar</a> or the <a href="${H("archive")}" data-go="archive">season archive</a>.</p></article>`;}

const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const fmt=(iso,o={day:"numeric",month:"short"})=>new Date(iso+"T12:00:00Z").toLocaleDateString("en-GB",o);
const done=RACES.filter(r=>r.res), nextRace=RACES.find(r=>!r.res);
const sur=n=>n.split(" ").slice(-1)[0];
const code=n=>sur(n).normalize("NFD").replace(/[^A-Za-z]/g,"").slice(0,3).toUpperCase();
const norm=s=>s.normalize("NFD").replace(/[^A-Za-z]/g,"").toLowerCase();
const FULL={}; DRIVERS.forEach(d=>FULL[norm(sur(d[0]))]=d[0]);
/* stand-ins and FP1 drivers who aren't on the 2026 list: STANDINS[round][surname] = [full name, team, role] (in data.json) */
const SUBS=typeof STANDINS!=="undefined"?STANDINS:{};
Object.values(SUBS).forEach(o=>Object.entries(o).forEach(([n,v])=>{if(!FULL[n])FULL[n]=v[0];}));
const subAt=(s,r)=>(SUBS[r]||{})[norm(s)]||null;
const fullName=s=>FULL[norm(s)]||s;
function teamAt(s,r){const n=norm(s),sb=subAt(s,r);if(sb)return sb[1];
  if(n==="lawson"&&r>=12&&r<=14) return "Red Bull Racing";
  if(n==="tsunoda") return "Racing Bulls";
  const f=FULL[n]; return f?teamOf(f):null;}
const tcol=t=>TEAMS[t]||"var(--ink-3)";
$("#fr").textContent=done.length;
const secs=t=>{if(!t||!/\d/.test(t))return null;const p=t.split(":");return p.length===2?(+p[0])*60+(+p[1]):+p[0];};

/* ---------- circuit drawing (real geometry, MIT data by Tomislav Bacinger) ---------- */
function pathFor(p){return "M"+p.map(q=>q[0]+","+q[1]).join(" L")+"Z";}
function trkAt(T,f){const p=T.p;f=((f%1)+1)%1;for(let i=1;i<p.length;i++){if(p[i][2]>=f){const a=p[i-1],b=p[i],k=(f-a[2])/((b[2]-a[2])||1);return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,i];}}const a=p[p.length-1],b=p[0],k=(f-a[2])/((1-a[2])||1);return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,p.length];}
function trkSeg(T,a,b){const p=T.p;if(b<a)return trkSeg(T,a,1).concat(trkSeg(T,0,b).slice(1));
  const out=[trkAt(T,a).slice(0,2)];for(const q of p)if(q[2]>a&&q[2]<b)out.push([q[0],q[1]]);if(b>=1)out.push([p[0][0],p[0][1]]);else out.push(trkAt(T,b).slice(0,2));return out;}
const polyD=a=>"M"+a.map(q=>q[0].toFixed(2)+","+q[1].toFixed(2)).join(" L");
function trkNormal(T,f){const a=trkAt(T,f-0.002),b=trkAt(T,f+0.002);const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy)||1;return [-dy/n,dx/n,dx/n,dy/n];}
function zoneSide(T,seg){let best=1,bs=-1;for(const sgn of [1,-1]){let m=1e9;for(let i=0;i<seg.length;i+=2){const q=seg[i],n=segN(seg,i);const ox=q[0]+n[0]*2.6*sgn,oy=q[1]+n[1]*2.6*sgn;for(let j=0;j<T.p.length;j+=3){const d=Math.hypot(T.p[j][0]-ox,T.p[j][1]-oy);if(d<m)m=d;}}if(m>bs){bs=m;best=sgn;}}return best;}
function segN(seg,i){const a=seg[Math.max(0,i-1)],b=seg[Math.min(seg.length-1,i+1)];const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy)||1;return [-dy/n,dx/n];}
function plan(key,{big=false,label="",len=null,sectors=false}={}){
  const T=TRACKS[key];if(!T)return "";
  const all=T.p.map(q=>[q[0],q[1]]);const d=polyD(all)+"Z";
  const s0=trkAt(T,0),n0=trkNormal(T,0);
  if(!big){return `<svg viewBox="0 0 100 64" role="img" aria-label="${esc(label)} layout"><path d="${d}" fill="none" stroke="var(--ink)" stroke-width="3.4" stroke-linejoin="round" opacity=".09"/><path d="${d}" fill="none" stroke="var(--ink)" stroke-width="1.4" stroke-linejoin="round"/><line x1="${(s0[0]+n0[0]*2.4).toFixed(2)}" y1="${(s0[1]+n0[1]*2.4).toFixed(2)}" x2="${(s0[0]-n0[0]*2.4).toFixed(2)}" y2="${(s0[1]-n0[1]*2.4).toFixed(2)}" stroke="var(--signal)" stroke-width="1.4"/></svg>`;}
  const ys=T.p.map(q=>q[1]),xs=T.p.map(q=>q[0]);const x0=Math.min(...xs),x1=Math.max(...xs),y1=Math.max(...ys);
  const [f1,f2]=T.s;const secs=[[0,f1],[f1,f2],[f2,1]];
  const sec=secs.map((s,i)=>`<path d="${polyD(trkSeg(T,s[0],s[1]))}" fill="none" stroke="var(--s${i+1})" stroke-width="1.05" stroke-linejoin="round" stroke-linecap="round"/>`).join("");
  const zones=(T.z||[]).map(([a,b])=>{const seg=trkSeg(T,a,b);const sg=zoneSide(T,seg);const off=seg.map((q,i)=>{const n=segN(seg,i);return [q[0]+n[0]*2.6*sg,q[1]+n[1]*2.6*sg];});
    return `<path d="${polyD(off)}" fill="none" stroke="var(--signal)" stroke-width="1.5" stroke-dasharray=".35 .45"><title>Straight mode zone</title></path>`;}).join("");
  const dot=(f,fill,stroke,title,ring)=>{if(f==null)return "";const q=trkAt(T,f);return `<circle cx="${q[0].toFixed(2)}" cy="${q[1].toFixed(2)}" r="${ring?1.05:0.95}" fill="${ring?"var(--sheet)":fill}" stroke="${stroke}" stroke-width="${ring?0.55:0.3}"><title>${title}</title></circle>`;};
  const turns=(T.c||[]).map(c=>`<g><circle cx="${c[1]}" cy="${c[2]}" r="1.75" fill="var(--sheet)" stroke="var(--ink-3)" stroke-width=".22"/><text x="${c[1]}" y="${(c[2]+0.62).toFixed(2)}" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="${String(c[0]).length>2?1.35:1.7}" fill="var(--ink)">${esc(c[0])}</text></g>`).join("");
  // chequered start/finish
  const t0=[n0[2],n0[3]],w=1.9;let chk="";for(let a=-2;a<2;a++)for(let b=0;b<2;b++){const cx=s0[0]+n0[0]*(a+0.5)*w/2+t0[0]*(b-0.5)*0.95,cy=s0[1]+n0[1]*(a+0.5)*w/2+t0[1]*(b-0.5)*0.95;
    chk+=`<rect x="${(cx-0.475).toFixed(2)}" y="${(cy-0.475).toFixed(2)}" width=".95" height=".95" fill="${(a+b)%2?"#fff":"#111"}" transform="rotate(${(Math.atan2(t0[1],t0[0])*180/Math.PI).toFixed(1)} ${cx.toFixed(2)} ${cy.toFixed(2)})"/>`;}
  const ang=Math.atan2(t0[1],t0[0]),ax=s0[0]+t0[0]*4.2,ay=s0[1]+t0[1]*4.2;
  const arrow=`<path d="M${(ax+Math.cos(ang)*1.8).toFixed(2)},${(ay+Math.sin(ang)*1.8).toFixed(2)} L${(ax+Math.cos(ang+2.5)*1.3).toFixed(2)},${(ay+Math.sin(ang+2.5)*1.3).toFixed(2)} L${(ax+Math.cos(ang-2.5)*1.3).toFixed(2)},${(ay+Math.sin(ang-2.5)*1.3).toFixed(2)}Z" fill="var(--ink-2)"><title>Direction of travel</title></path>`;
  const dims=`<g stroke="var(--ink-3)" stroke-width=".3" fill="var(--ink-3)" font-family="IBM Plex Mono,monospace" font-size="2.6"><line x1="${x0}" y1="${y1+6}" x2="${x1}" y2="${y1+6}"/><line x1="${x0}" y1="${y1+4}" x2="${x0}" y2="${y1+8}"/><line x1="${x1}" y1="${y1+4}" x2="${x1}" y2="${y1+8}"/>${len?`<text x="${(x0+x1)/2}" y="${y1+10.5}" text-anchor="middle" stroke="none">LAP ${dist(len,3).toUpperCase()}</text>`:""}</g>`;
  return `<svg viewBox="-3 -4 106 ${y1+20}" role="img" aria-label="${esc(label)} layout with turn numbers, sectors and aero zones">
    <path d="${d}" fill="none" stroke="var(--rule-2)" stroke-width="4.2" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="#05070b" stroke-width="3.1" stroke-linejoin="round"/>
    ${zones}${sec}${chk}${arrow}
    ${dot(T.st,"#d7ff3a","#000","Speed trap"+(T.stA?" (approximate: point of highest speed)":""))}
    ${dot(T.od,"#3ddc84","#000","Overtake detection")}${dot(T.oa,"#3ddc84","#3ddc84","Overtake activation",true)}
    ${turns}${dims}</svg>`;}
function mapLegend(key){const T=TRACKS[key]||{};const has=(T.z||[]).length,ov=T.od!=null;
  return `<div class="legend mlg"><span><i style="background:var(--s1)"></i>Sector 1</span><span><i style="background:var(--s2)"></i>Sector 2</span><span><i style="background:var(--s3)"></i>Sector 3</span>
  ${has?`<span><i class="zz"></i>Straight mode zone</span>`:""}<span><b class="dt" style="background:#d7ff3a"></b>Speed trap${T.stA?" (approx.)":""}</span>
  ${ov?`<span><b class="dt" style="background:#3ddc84"></b>Overtake detection</span>`:""}${T.oa!=null?`<span><b class="dt ring"></b>Overtake activation</span>`:""}<span><b class="tn">1</b>Turn number${T.ca?"s (approx.)":""}</span></div>
  ${!has&&ov?`<p class="note2" style="margin:4px 0 0">No straight mode zones are used at this circuit.</p>`:""}${!has&&!ov?`<p class="note2" style="margin:4px 0 0">Straight mode and overtake points for this circuit are published by the FIA in race week and will be added then.</p>`:""}`;}

/* ---------- derived season stats ---------- */
const RN=done.map(r=>r.r);
function resultCell(r,s){const d=SEASON[r];if(!d)return null;const row=d.race.find(x=>norm(x[2])===norm(s));
  const sp=d.sprint?d.sprint.find(x=>norm(x[2])===norm(s)):null;return {row,sp};}
const stat=t=>/DNS/.test(t)?"DNS":/DSQ|DQ/.test(t)?"DSQ":/DNF/.test(t)?"Ret":null;
function cellInfo(row){if(!row)return{txt:"",cls:"c-none"};const st=stat(row[4]);const pos=row[0];
  if(st==="DNS")return{txt:"DNS",cls:"c-dns"};if(st==="DSQ")return{txt:"DSQ",cls:"c-dns"};
  if(pos==="NC"||pos==="DQ"){return{txt:st==="Ret"?"Ret":"NC",cls:"c-ret"};}
  const p=+pos;if(p===1)return{txt:"1",cls:"c-p1"};if(p===2)return{txt:"2",cls:"c-p2"};if(p===3)return{txt:"3",cls:"c-p3"};
  if(row[5]>0)return{txt:String(p),cls:"c-pts"};return{txt:String(p),cls:st?"c-ret":"c-fin"};}
const ptsAt=(r,s)=>{const d=SEASON[r];let t=0;(d.race||[]).concat(d.sprint||[]).forEach(x=>{if(norm(x[2])===norm(s))t+=x[5];});return t;};
const poleOf=r=>SEASON[r].quali[0][2];
const flOf=r=>RACES.find(x=>x.r===r).res.fl[0];
function cumulative(names){return names.map(n=>{let c=0;return [0,...RN.map(r=>c+=ptsAt(r,sur(n)))];});}
function teamPtsAt(r,t){const d=SEASON[r];let s=0;(d.race||[]).concat(d.sprint||[]).forEach(x=>{if(teamAt(x[2],r)===t)s+=x[5];});return s;}
function standingsAfter(r){const tot={};RN.filter(x=>x<=r).forEach(x=>{const d=SEASON[x];(d.race||[]).concat(d.sprint||[]).forEach(y=>{const n=fullName(y[2]);tot[n]=(tot[n]||0)+y[5];});});
  return Object.entries(tot).sort((a,b)=>b[1]-a[1]);}
function teamStandingsAfter(r){const tot={};Object.keys(TEAMS).forEach(t=>tot[t]=0);RN.filter(x=>x<=r).forEach(x=>Object.keys(TEAMS).forEach(t=>tot[t]+=teamPtsAt(x,t)));
  return Object.entries(tot).sort((a,b)=>b[1]-a[1]);}

/* ---------- SEASON ---------- */
const RCODE={1:"AUS",2:"CHN",3:"JPN",4:"MIA",5:"CAN",6:"MON",7:"BCN",8:"AUT",9:"GBR",10:"BEL",11:"HUN",12:"NED",13:"ITA",14:"MAD",15:"AZE",16:"BHR",17:"SGP",18:"USA",19:"MEX",20:"BRA",21:"LVG",22:"QAT",23:"ABU"};
const TODAY=new Date();
/* first visit (nothing saved): 12h if the browser's locale uses it, km unless the locale is in the US; these defaults are not saved */
const LOC_H12=(()=>{try{return !!new Intl.DateTimeFormat(undefined,{hour:"numeric"}).resolvedOptions().hour12;}catch(e){return false;}})();
const LOC_US=(()=>{try{const l=navigator.language||"";let r="";try{r=new Intl.Locale(l).maximize().region||"";}catch(e){r=(l.split("-")[1]||"").toUpperCase();}return r==="US";}catch(e){return false;}})();
let CLOCK=LOC_H12?"12":"24";try{CLOCK=localStorage.getItem("ta-clock")||CLOCK;}catch(e){}
/* distance units: KM (default) or MI; distances in km and speeds in km/h are converted when MI is chosen */
/* colour theme: dark (default) or light; build.py applies a saved choice before the page draws */
let THEME=document.documentElement.getAttribute("data-theme")==="light"?"light":"dark";
function setTheme(t){THEME=t==="light"?"light":"dark";if(THEME==="light")document.documentElement.setAttribute("data-theme","light");else document.documentElement.removeAttribute("data-theme");
  try{localStorage.setItem("ta-theme",THEME)}catch(e){}const m=document.querySelector('meta[name="theme-color"]');if(m)m.content=THEME==="light"?"#f3f5f8":"#000000";}
let UNIT=LOC_US?"mi":"km";try{const u=localStorage.getItem("ta-unit");if(u)UNIT=u==="mi"?"mi":"km";}catch(e){}
const KM2MI=0.621371;
const dist=(km,d)=>UNIT==="mi"?(km*KM2MI).toFixed(d)+" mi":km.toFixed(d)+" km";
const spd=(kmh,d)=>UNIT==="mi"?(kmh*KM2MI).toFixed(d)+" mph":kmh.toFixed(d)+" km/h";
function tfmt(iso,tz,o={weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}){try{const h=o.hour?{hour:CLOCK==="12"?"numeric":"2-digit",hour12:CLOCK==="12"}:{};return new Intl.DateTimeFormat("en-GB",{...o,...h,...(tz?{timeZone:tz}:{})}).format(new Date(iso)).replace(/\b(am|pm)\b/g,m=>m.toUpperCase());}catch(e){return new Date(iso).toUTCString().slice(0,22);}}
function tzName(iso,tz){try{const p=new Intl.DateTimeFormat("en-GB",{timeZoneName:"short",...(tz?{timeZone:tz}:{})}).formatToParts(new Date(iso));return (p.find(x=>x.type==="timeZoneName")||{}).value||"";}catch(e){return "";}}
const raceStart=r=>SCHED[r.r]?SCHED[r.r][1].slice(-1)[0][1]:null;
let plateOrder="desc";try{plateOrder=localStorage.getItem("pa-order2")||"desc";}catch(e){}
function ribbon(){
  const t0=Date.parse("2026-03-01T00:00:00Z"),t1=Date.parse("2026-12-15T00:00:00Z");
  const X=d=>((Date.parse(d+"T12:00:00Z")-t0)/(t1-t0)*100);
  const months=["Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((m,i)=>`<span class="mon" style="left:${X(`2026-${String(i+3).padStart(2,"0")}-01`)}%">${m}</span>`).join("");
  const today=X(TODAY.toISOString().slice(0,10));
  const nr=nextRace;
  return `<section class="ribbon" aria-label="2026 calendar">
    <div class="rib-head"><b>2026 Season · <span>${done.length}</span> of ${RACES.length} rounds run</b><span class="lbl">${nr?`Next: Round ${nr.r} ${esc(nr.short)} · ${esc(nr.days)}`:"Season complete"}</span></div>
    <div class="rib-scroll"><div class="rib">
      ${months}<div class="rail"></div><div class="fill" style="width:${Math.min(100,today)}%"></div>
      <div class="today" style="left:${today}%"><i>TODAY<br>${TODAY.toLocaleDateString("en-GB",{day:"numeric",month:"short"}).toUpperCase()}</i></div>
      ${RACES.map(r=>`<button class="${r.res?"done":r===nr?"next":"fut"}" style="left:${X(r.date)}%" data-quick="${r.r}" aria-label="Round ${r.r}, ${esc(r.gp)}, ${fmt(r.date,{day:"numeric",month:"long"})}${r.res?", won by "+esc(r.res.pod[0][0]):""}" title="R${r.r} ${esc(r.gp)} · ${fmt(r.date,{day:"numeric",month:"short"})}${r.res?" · "+esc(r.res.pod[0][0]):""}">
        ${r.sprint?'<span class="sp" aria-hidden="true"></span>':""}<span class="chip">${r.r}</span><span class="cc">${RCODE[r.r]}</span></button>`).join("")}
    </div></div>
    <div class="rib-key"><span><i style="background:var(--done)"></i>Completed</span><span><i style="background:var(--signal)"></i>Next race</span><span><i style="border:1.5px solid var(--ink-3)"></i>Upcoming</span><span><i style="background:var(--signal);border-radius:50%;width:6px;height:6px"></i>Sprint weekend</span><span>Select a round for quick info</span></div>
  </section>`;
}
/* off-season: the same band for next season's calendar (every round upcoming; testing marked) */
function ribbon27(){const C=typeof CAL2027!=="undefined"?CAL2027:[];if(!C.length)return "";const T=typeof TEST2027!=="undefined"?TEST2027:null;
  const day=c=>{const m=c[5].split("–").pop().trim().match(/^(\d+)\s*([A-Za-z]{3})?/),mo=MONS.indexOf(m[2]||c[5].trim().slice(-3));return `2027-${String(mo+1).padStart(2,"0")}-${String(+m[1]).padStart(2,"0")}`;};
  const t0=Date.parse("2027-01-29T00:00:00Z"),t1=Date.parse("2027-12-20T00:00:00Z"),X=d=>((Date.parse(d+"T12:00:00Z")-t0)/(t1-t0)*100);
  const months=MONS.slice(1).map((m,i)=>`<span class="mon" style="left:${X(`2027-${String(i+2).padStart(2,"0")}-01`)}%">${m}</span>`).join("");
  const s=cal27Start(),days=s?Math.max(0,Math.ceil((s.date.getTime()-Date.now())/864e5)):null;
  return `<section class="ribbon r27" aria-label="2027 calendar">
    <div class="rib-head"><b>2027 Season · <span>${C.length}</span> rounds</b><span class="lbl">${days!=null?`First race in ${days} day${days===1?"":"s"} · ${esc(C[0][1])}`:""}</span></div>
    <div class="rib-scroll"><div class="rib">
      ${months}<div class="rail"></div>
      ${T?`<div class="today" style="left:${X(T[2])}%"><i>TEST<br>${+T[2].slice(8)}–${+T[3].slice(8)} FEB</i></div>`:""}
      ${C.map((c,i)=>`<button class="${i===0?"next":"fut"}" style="left:${X(day(c))}%" data-year="2027" aria-label="Round ${c[0]}, ${esc(c[1])}, ${esc(c[5])}" title="R${c[0]} ${esc(c[1])} · ${esc(c[5])}">
        ${c[6]?'<span class="sp" aria-hidden="true"></span>':""}<span class="chip">${c[0]}</span><span class="cc">${esc(c[2])}</span></button>`).join("")}
    </div></div>
    <div class="rib-key"><span><i style="background:var(--signal)"></i>First race</span><span><i style="border:1.5px solid var(--ink-3)"></i>Upcoming</span><span><i style="background:var(--signal);border-radius:50%;width:6px;height:6px"></i>Sprint weekend</span><span>Select a round for the 2027 calendar</span></div>
  </section>`;}
const PLATECTRY={"Miami":"USA","Barcelona":"Spain","Madrid":"Spain","Las Vegas":"USA","Abu Dhabi":"UAE","Bahrain (Sepang)":"Malaysia"};
const plateName=r=>`${esc(r.short.replace(" (Sepang)",""))}${PLATECTRY[r.short]?`<small class="ctyc">(${PLATECTRY[r.short]})</small>`:""}`;
function plateHTML(r){
  if(r.res){const w=r.res.pod[0][0];return `
    <article class="plate" tabindex="0" role="button" data-quick="${r.r}" aria-label="${esc(r.gp)} quick info">
      <div class="fig">${r.sprint?'<span class="spb">Sprint weekend</span>':""}${plan(r.track,{label:r.circuit})}</div>
      <div class="cap"><h3${r.short.replace(" (Sepang)","").length>=10?' class="long"':""}>${plateName(r)}</h3><span class="rn">R${String(r.r).padStart(2,"0")}<br>${fmt(r.date)}</span>
      <ol class="pod">${r.res.pod.map((p,k)=>`<li><b>P${k+1}</b><i style="background:${tcol(teamAt(p[0],r.r)||teamOf(p[0]))}"></i><span>${esc(p[0])}</span></li>`).join("")}</ol></div>
      <div class="acts"><button data-quick="${r.r}">Quick info</button><a href="${H("detail-"+r.r)}" data-detail="${r.r}">Detailed info</a></div>
    </article>`;}
  const st=raceStart(r), tz=SCHED[r.r]?SCHED[r.r][0]:null, nx=r===nextRace;
  return `
    <article class="plate up${nx?" nx":""}" tabindex="0" role="button" data-quick="${r.r}" aria-label="${esc(r.gp)} weekend times">
      ${nx?'<span class="flag">Next race</span>':""}
      <div class="fig">${r.sprint?'<span class="spb">Sprint weekend</span>':""}${plan(r.track,{label:r.circuit})}</div>
      <div class="cap"><h3${r.short.replace(" (Sepang)","").length>=10?' class="long"':""}>${plateName(r)}</h3><span class="rn">R${String(r.r).padStart(2,"0")}<br>${esc(r.days)}</span>
      ${st?`<span class="when"><span class="lbl">Race · your time</span><b>${tfmt(st,null)}</b></span><span class="when"><span class="lbl">Race · track time</span><b>${tfmt(st,tz)}</b></span>`:""}</div>
      <div class="acts"><button data-quick="${r.r}">Weekend times</button><a href="${H("detail-"+r.r)}" data-detail="${r.r}">Detailed view</a></div>
    </article>`;
}
/* Keep the latest result through the first Tuesday 03:00 UTC after its race start.
   UTC arithmetic also covers Saturday-local races such as Las Vegas. */
function weekendCutoff(r){const d=new Date(raceStart(r)||r.date+"T12:00:00Z");
  const days=(2-d.getUTCDay()+7)%7||7;d.setUTCDate(d.getUTCDate()+days);d.setUTCHours(3,0,0,0);return d.getTime();}
function homeWeekend(now=Date.now()){
  const latest=[...RACES].reverse().find(r=>r.res),next=RACES.find(r=>!r.res);
  if(latest&&now<weekendCutoff(latest))return {race:latest,next,mode:"result"};
  if(!next&&latest)return {race:latest,next:null,mode:"complete"};
  return {race:next||RACES[0],next,mode:"next"};}
const homeWeekendKey=w=>w.mode+":"+w.race.r;
function weekendResult(r,next){const x=r.res;
  return `<div class="weekend-result"><span class="lbl">Race weekend done${next?"":" · Season complete"}</span>
    <ol class="weekend-podium">${x.pod.slice(0,3).map((p,i)=>`<li><b>P${i+1}</b><i style="background:${tcol(teamAt(p[0],r.r)||teamOf(p[0]))}"></i><strong>${esc(p[0])}</strong></li>`).join("")}</ol>
    <dl class="weekend-facts"><div><dt>Winner’s time</dt><dd>${esc(x.time||SEASON[r.r]?.race?.[0]?.[4]||"—")}</dd></div><div><dt>Pole</dt><dd>${esc(x.pole||"—")}</dd></div><div><dt>Fastest lap</dt><dd>${x.fl?`${esc(x.fl[0])} · ${esc(x.fl[1])}`:"—"}</dd></div></dl>
    <a class="navbtn" href="${H("detail-"+r.r)}" data-detail="${r.r}">Full results →</a>
    ${next?`<a class="navbtn weekend-next" href="${H("detail-"+next.r)}" data-detail="${next.r}">Next race: ${esc(next.gp.replace(" (Sepang)",""))} →<small>First session: ${tfmt(SCHED[next.r]?.[1]?.[0]?.[1]||next.date+"T12:00:00Z",null)}</small></a>`:`<p class="weekend-complete"><b>Season complete</b><br><a href="/review/2026/">2026 season review →</a> · <a href="${H("championship")}" data-go="championship">Final championship standings →</a> · <a href="${H("game-lb")}" data-go="game-lb">Final Predictor leaderboard →</a></p>`}</div>`;}
function weekendSession(n,k){if(k!=="race"&&k!=="sprint")return top3(n,k);
  const rows=sesRows(n,k);if(!rows)return top3(n,k);
  return rows.filter(x=>/^\d+$/.test(String(x[0]))&&+x[0]>=1&&+x[0]<=10).map(x=>`<span class="t3"><b>P${esc(x[0])}</b><i style="background:${tcol(teamAt(x[2],n))}"></i><strong>${esc(fullName(x[2]))}</strong><em>${esc(x[5])} pts</em></span>`).join("");}
function weekendNews(r){const N=((typeof NEWS!=="undefined"&&NEWS[r.r])||[]).slice().sort((a,b)=>Date.parse(b[0])-Date.parse(a[0])).slice(0,4);
  return N.length?`<aside class="weekend-news"><span class="lbl">Latest from ${esc(pName(r.r))}</span><ul class="pnews">${N.map((x,i)=>`<li${i?"":' class="top"'}><time datetime="${esc(x[0])}">${tfmt(x[0],null,{hour:"2-digit",minute:"2-digit"})}</time><span>${esc(x[1])}</span></li>`).join("")}</ul></aside>`:"";}
/* home page: what's next and what just happened; everything else is one tap away.
   Race week (first session within 5 days): the weekend schedule with live session status.
   Off-season (season complete, after the last Tuesday): a 2027 card instead of the race card. */
const HOME_PLATES=4;
function cal27Start(){const c=(typeof CAL2027!=="undefined"&&CAL2027[0])||null;if(!c)return null;
  const M={Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11},last=c[5].split("–").pop().trim().split(" ");
  const mon=last[1]||c[5].split(" ").pop();return {c,date:new Date(Date.UTC(2027,M[mon],+last[0],12))};}
function offSeasonCard(){const s=cal27Start(),T=typeof TEST2027!=="undefined"?TEST2027:null;
  const days=s?Math.max(0,Math.ceil((s.date.getTime()-Date.now())/864e5)):null;
  const td=T?`${+T[2].slice(8)}–${+T[3].slice(8)} ${fmt(T[3],{month:"short"})}`:"";
  return `<section class="sheet off" aria-labelledby="nr">
      <div class="l">
        <span class="lbl">Off-season · 2026 complete</span>
        <h2 class="h1" id="nr">2027 season</h2>
        ${s?`<p class="offlead">Starts with the ${esc(s.c[1])}, ${esc(s.c[5])}${T?`, after pre-season testing in ${esc(T[1])} on ${esc(td)}`:""}.</p>`:""}
        ${days!=null?`<div class="offcd"><b>${days}</b><span>day${days===1?"":"s"} to the first race</span></div>`:""}
        ${(()=>{const n=nextLaunch();if(!n)return "";const k=daysTo(n.d);return `<p class="offlaunch"><span class="lbl">Next car launch</span> <a href="/archive/2027/#launches"><b>${esc(n.team)}${n.car?` ${esc(n.car)}`:""}</b> · ${fmt(n.d,{day:"numeric",month:"short"})} · ${k===0?"today":k===1?"tomorrow":`in ${k} days`}</a></p>`;})()}
        <div class="offbtns"><a class="navbtn sig" href="/archive/2027/">2027 calendar and line-ups →</a><a class="navbtn" href="/downloads/track-almanac-2027-calendar-track-maps-${THEME==="light"?"light":"dark"}.pdf" download>Calendar PDF</a></div>
        <div class="pcm">${pcard()}</div>
      </div>
      <div class="r offr">
        <span class="lbl">2026 champions</span>
        <div class="champ"><i style="background:${tcol(DRIVERS[0][2])}"></i><div><b>${esc(DRIVERS[0][0])}</b><small>Drivers' champion · ${esc(DRIVERS[0][2])} · ${DRIVERS[0][3]} pts</small></div></div>
        <div class="champ"><i style="background:${tcol(CONSTRUCTORS[0][0])}"></i><div><b>${esc(CONSTRUCTORS[0][0])}</b><small>Constructors' champions · ${CONSTRUCTORS[0][1]} pts</small></div></div>
        <a class="navbtn" href="/review/2026/">2026 season review →</a>
        <div class="pcd">${pcard()}</div>
      </div>
    </section>`;}
function exploreStrip(){const X=[["/season/2026/","2026 season overview","Every race plate, results, standings and the calendar"],
    ["/review/2026/","2026 season review","Champions, every race, firsts and team-mate battles"],
    ["/history/","Drivers and circuits","Every F1 driver and circuit since 1950"],
    ["/archive/2027/","2027 calendar","24 races, line-ups and a printable PDF"]];
  return `<section class="explore" aria-label="Explore"><div class="sec"><h2>Explore</h2></div><div class="exg">${X.map(([u,t,d])=>`<a class="exc" href="${u}"><b>${t}</b><span>${d}</span><i aria-hidden="true">→</i></a>`).join("")}</div></section>`;}
function plateBlock(title,lbl,list,id,extra){if(!list.length)return "";const more=list.length>HOME_PLATES;
  return `<div class="sec" style="margin-top:4px"><h2>${title}</h2><div class="secbar"><span class="lbl">${lbl}</span>${extra||""}</div></div>
      <div class="plates${more?" short":""}" id="${id}">${list.map(plateHTML).join("")}</div>
      ${more?`<button class="navbtn platesall" data-platesall="${id}" aria-controls="${id}">Show all ${list.length} →</button>`:""}`;}
/* NEWS: HEADLINES rows [date, tag, title, summary, [[source, url], …]], newest first; a Rumour is labelled and credited to who reported it */
const HLTAG={Announcement:"ann",Rumour:"rum",Gossip:"gos","Fan theory":"fan",Awards:"awd",Result:"res",News:"nws"};
const HLNOTE={rum:"Not confirmed. We report it as the outlets below do.",gos:"Paddock gossip, not confirmed. Take it with a pinch of salt.",fan:"A fan theory, not a fact. Shared for fun."};
const HLFILT=[["all","All"],["fact","News"],["rum","Rumours & gossip"],["fan","Fan theories"]];
const hlGroup=k=>k==="rum"||k==="gos"?"rum":k==="fan"?"fan":"fact";
let NEWSF="all";
const HL=()=>(typeof HEADLINES!=="undefined"?HEADLINES:[]).slice().sort((a,b)=>b[0].localeCompare(a[0]));
function hlItem([d,tag,t,sum,src]){const k=HLTAG[tag]||"nws";
  return `<article class="hl hl-${k}"><div class="hlm"><span class="hltag">${esc(tag)}</span><time datetime="${d}">${fmt(d,{day:"numeric",month:"short",year:"numeric"})}</time></div>
    <h3>${esc(t)}</h3><p>${esc(sum)}</p>${HLNOTE[k]?`<p class="hlnote">${HLNOTE[k]}</p>`:""}
    ${src&&src.length?`<div class="hls">${k==="fan"?"Seen on":HLNOTE[k]?"Reported by":"Sources"}: ${src.map(([n,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(" · ")}</div>`:""}</article>`;}
function newsBlock(n){const L=HL();if(!L.length)return "";
  return `<section class="news" aria-labelledby="hlh"><div class="sec"><h2 id="hlh">Latest news</h2><div class="secbar"><span class="lbl">Announcements, results and paddock talk</span><a class="navbtn" href="/stories/">Stories</a><a class="navbtn" href="${H("news")}" data-go="news">All news →</a></div></div>
    <div class="hlg">${L.slice(0,n).map(hlItem).join("")}</div></section>`;}
function viewNews(){const A=HL(),L=NEWSF==="all"?A:A.filter(h=>hlGroup(HLTAG[h[1]]||"nws")===NEWSF),by={};L.forEach(h=>{const m=fmt(h[0],{month:"long",year:"numeric"});(by[m]=by[m]||[]).push(h);});
  return `<article class="doc newsdoc"><span class="lbl">Off the track</span><h1>Formula 1 news</h1>
    <p class="lead">Team announcements, results changed after the race, awards, paddock gossip and fan theories. Each story links to where it was reported or posted. Rumours, gossip and fan theories are always labelled and are never presented as fact.</p>
    <div class="dsort newsf" role="group" aria-label="Show">${HLFILT.map(([k,n])=>`<button data-newsf="${k}" aria-pressed="${NEWSF===k}">${n}<small>${k==="all"?A.length:A.filter(h=>hlGroup(HLTAG[h[1]]||"nws")===k).length}</small></button>`).join("")}</div>
    ${Object.entries(by).map(([m,a])=>`<h2 class="newsm">${esc(m)}</h2><div class="hlg all">${a.map(hlItem).join("")}</div>`).join("")||`<p class="note2">${NEWSF==="fan"?"No fan theories yet.":NEWSF==="rum"?"No rumours or gossip right now.":"No stories yet."}</p>`}</article>`;}
function viewOverview(){
  const weekend=homeWeekend(),nr=weekend.race,finished=weekend.mode!=="next", n=RACES.length, st=raceStart(nr), tz=SCHED[nr.r]?.[0];
  const list=plateOrder==="asc"?done:[...done].reverse();
  const upcoming=RACES.filter(r=>!r.res);
  return `
  ${ribbon()}
  <div class="home ov">
    ${weekend.mode==="complete"?"":`    <section class="sheet${finished?" weekend-done":""}" data-home-weekend="${homeWeekendKey(weekend)}" aria-labelledby="nr">
      <div class="l">
        <span class="lbl">${finished?`Round ${nr.r} / ${n} · ${esc(nr.gp.replace(" (Sepang)",""))} · Result`:`Next · Round ${nr.r} / ${n}`}</span>
        <h2 class="h1" id="nr">${esc(nr.short)}</h2>
        <div style="color:var(--ink-2)">${esc(nr.circuit)}, ${esc(nr.city)}</div>
        <div><span class="tag sig">${esc(nr.days)}</span>${nr.sprint?'<span class="tag">Sprint</span>':""}${["marina","vegas","lusail","yas"].includes(nr.track)?'<span class="tag">Night</span>':""}</div>
        ${finished?weekendResult(nr,weekend.next):'<div class="cdx" id="cdx" aria-live="off"></div>'}
        <div class="pcm">${pcard()}</div>
        <div class="spec"><div><span class="lbl">Lap</span><b>${dist(nr.len,3)}</b></div><div><span class="lbl">Laps</span><b>${nr.laps}</b></div><div><span class="lbl">Distance</span><b>${dist(nr.len*nr.laps,1)}</b></div></div>
        <button class="navbtn" data-quick="${nr.r}" style="align-self:flex-start">Weekend schedule →</button>
      </div>
      <div class="r">
        <span class="corner" style="top:8px;left:12px">FIG. ${String(nr.r).padStart(2,"0")}</span>
        ${plan(nr.track,{big:true,label:nr.circuit,len:nr.len,sectors:true})}
        ${mapLegend(nr.track)}
        <div class="rtyre">${tyreBlock(nr.r)}</div>
        <div class="pcd">${pcard()}</div>
      </div>
    <div class="pcw">${pcard()}</div>
    ${weekend.mode==="result"?weekendNews(nr):""}
    <div class="wk">
        <div class="wkh"><span class="lbl">Weekend schedule</span><span class="lbl">Select a session for full results</span></div>
        <div class="nxs" aria-label="Weekend schedule">
          <div class="nr h"><span>Session</span><span>Your time (${esc(tzName(st,null))})</span><span>Track time (${esc(tzName(st,tz))})</span><span>${finished?"Session results":"Top three"}</span></div>
          ${(SCHED[nr.r]?.[1]||[]).map(([nm,t,du])=>`<a href="${H("detail-"+nr.r+"-"+(SESKEY[nm]||"race"))}" class="nr go${nm==="Grand Prix"?" gp":""}" data-t="${Date.parse(t)}" data-d="${du||120}" data-sess="${nr.r}:${SESKEY[nm]||"race"}"><span>${esc(nm==="Grand Prix"?"Race":nm)}</span><span>${tfmt(t,null)}</span><span>${tfmt(t,tz)}</span><div class="sres">${finished?weekendSession(nr.r,SESKEY[nm]):top3(nr.r,SESKEY[nm])}</div></a>`).join("")}
        </div>
    </div>
    </section>
`}

    <aside class="tower" aria-label="Championship standings">
      <header><span class="lbl">Classification · after R${done.length}</span><h2>Standings</h2>
        <div class="tg" role="group" aria-label="Championship"><button id="t-d" aria-pressed="true">Drivers</button><button id="t-c" aria-pressed="false">Teams</button></div></header>
      <div class="tscroll" tabindex="0" aria-label="Standings list, scrolls independently"><ol id="tower"></ol></div>
      <div class="gapline"><span id="gapline"></span> <button data-go="championship">Full breakdown</button></div>
    </aside>

    <div class="plates-wrap">
      <div class="sec" style="margin-top:4px"><h2>Race plates</h2>
        <div class="secbar"><span class="lbl">${done.length} completed</span>
          <div class="sort" role="group" aria-label="Order"><button data-order="asc" aria-pressed="${plateOrder==="asc"}">Round 1 first</button><button data-order="desc" aria-pressed="${plateOrder==="desc"}">Latest first</button></div></div></div>
      <div class="plates">${list.map(plateHTML).join("")}</div>
      ${upcoming.length?`<div class="sec"><h2>Upcoming races</h2><span class="lbl">${upcoming.length} to go · times shown for the track and for you</span></div>
      <div class="plates">${upcoming.map(plateHTML).join("")}</div>`:""}
    </div>
  </div>`;
}

function viewSeason(){
  const weekend=homeWeekend(),nr=weekend.race,mode=weekend.mode,finished=mode!=="next", n=RACES.length, st=raceStart(nr), tz=SCHED[nr.r]?.[0];
  const list=plateOrder==="asc"?done:[...done].reverse();
  const upcoming=RACES.filter(r=>!r.res);
  const first=SCHED[nr.r]?.[1]?.[0]?.[1];
  const raceWeek=mode==="next"&&first&&Date.parse(first)-Date.now()<5*864e5;
  const sorter=`<div class="sort" role="group" aria-label="Order"><button data-order="asc" aria-pressed="${plateOrder==="asc"}">Round 1 first</button><button data-order="desc" aria-pressed="${plateOrder==="desc"}">Latest first</button></div>`;
  const hero=mode==="complete"?offSeasonCard():`
    <section class="sheet slim${finished?" weekend-done":""}" data-home-weekend="${homeWeekendKey(weekend)}" aria-labelledby="nr">
      <div class="l">
        <span class="lbl">${finished?`Round ${nr.r} / ${n} · ${esc(nr.gp.replace(" (Sepang)",""))} · Result`:`Next · Round ${nr.r} / ${n}`}</span>
        <h2 class="h1" id="nr">${esc(nr.short)}</h2>
        <div style="color:var(--ink-2)">${esc(nr.circuit)}, ${esc(nr.city)}</div>
        <div><span class="tag sig">${esc(nr.days)}</span>${nr.sprint?'<span class="tag">Sprint</span>':""}${["marina","vegas","lusail","yas"].includes(nr.track)?'<span class="tag">Night</span>':""}</div>
        ${finished?weekendResult(nr,weekend.next):'<div class="cdx" id="cdx" aria-live="off"></div>'}
        <div class="pcm">${pcard()}</div>
        ${finished?"":`<div class="hbtns"><button class="navbtn" data-quick="${nr.r}">Weekend schedule →</button><a class="navbtn" href="${H("detail-"+nr.r)}" data-detail="${nr.r}">Race page: circuit, tyres, history →</a></div>`}
      </div>
      <div class="r">
        <div class="hplan">${plan(nr.track,{label:nr.circuit})}</div>
        <div class="pcd">${pcard()}</div>
      </div>
    <div class="pcw">${pcard()}</div>
    ${mode==="result"?weekendNews(nr):""}
    ${raceWeek?`<div class="wk">
        <div class="wkh"><span class="lbl">Weekend schedule</span><span class="lbl">Select a session for full results</span></div>
        <div class="nxs" aria-label="Weekend schedule">
          <div class="nr h"><span>Session</span><span>Your time (${esc(tzName(st,null))})</span><span>Track time (${esc(tzName(st,tz))})</span><span>Top three</span></div>
          ${(SCHED[nr.r]?.[1]||[]).map(([nm,t,du])=>`<a href="${H("detail-"+nr.r+"-"+(SESKEY[nm]||"race"))}" class="nr go${nm==="Grand Prix"?" gp":""}" data-t="${Date.parse(t)}" data-d="${du||120}" data-sess="${nr.r}:${SESKEY[nm]||"race"}"><span>${esc(nm==="Grand Prix"?"Race":nm)}</span><span>${tfmt(t,null)}</span><span>${tfmt(t,tz)}</span><div class="sres">${top3(nr.r,SESKEY[nm])}</div></a>`).join("")}
        </div>
    </div>`:""}
    </section>`;
  return `
  ${mode==="complete"?ribbon27():ribbon()}
  <div class="home latest">
    ${hero}
    ${newsBlock(4)}
    <aside class="tower short" aria-label="Championship standings">
      <header><span class="lbl">Classification · after R${done.length}</span><h2>Standings</h2>
        <div class="tg" role="group" aria-label="Championship"><button id="t-d" aria-pressed="true">Drivers</button><button id="t-c" aria-pressed="false">Teams</button></div></header>
      <div class="tscroll" tabindex="0" aria-label="Standings list"><ol id="tower"></ol></div>
      <button class="tmore" data-towerall aria-expanded="false">Show all</button>
      <div class="gapline"><span id="gapline"></span> <button data-go="championship">Full breakdown</button></div>
    </aside>
    <div class="plates-wrap">
      ${exploreStrip()}
    </div>
  </div>`;
}
/* is a 2026 title already decided? Drivers: 25 a race and 8 a sprint still to come; a tie goes to the driver with more
   wins (only counted as safe when the rival can't reach the leader's win count). Teams: 43 a race (1st + 2nd), 15 a sprint. */
function titleDecided(kind){const left=RACES.filter(r=>!r.res),sp=left.filter(r=>r.sprint===true).length;
  if(!left.length)return true;
  if(kind==="c"){const C=CONSTRUCTORS;return C.length>1&&C[0][1]-C[1][1]>left.length*43+sp*15;}
  const L=DRIVERS,max=left.length*25+sp*8,w={};RACES.forEach(r=>{if(r.res){const n=r.res.pod[0][0];w[n]=(w[n]||0)+1;}});
  return L.slice(1).every(d=>L[0][3]-d[3]>max||(L[0][3]-d[3]===max&&(w[d[0]]||0)+left.length<(w[L[0][0]]||0)));}
function tower(kind){
  const ol=$("#tower"); if(!ol) return;
  if(kind==="d"){ const top=DRIVERS[0][3];
    ol.innerHTML=DRIVERS.map((d,i)=>{const b=bioOf(d[0]),[fn,ln]=nameParts(d[0]);return `<li${b?` data-driver="${b.code}" tabindex="0" role="button"`:""}><span class="p">${i+1}</span><span class="c" style="background:${tcol(d[2])}"></span><span class="nm" title="${esc(d[0])} · ${esc(d[2])}">${esc(fn)}<b>${esc(ln)}</b></span><span class="pt">${d[3]}<small>${i?"−"+(top-d[3]):"PTS"}</small></span></li>`;}).join("");
    $("#gapline").textContent=titleDecided("d")?`${DRIVERS[0][0]} is the 2026 World Champion.`:`${DRIVERS[0][0]} leads by ${top-DRIVERS[1][3]}.`;
  }else{ const top=CONSTRUCTORS[0][1];
    ol.innerHTML=CONSTRUCTORS.map((c,i)=>`<li class="cons" data-team="${esc(c[0])}" tabindex="0" role="button"><span class="p">${i+1}</span><span class="c" style="background:${tcol(c[0])}"></span><span class="code">${esc(c[0])}</span><span class="pt">${c[1]}<small>${i?"−"+(top-c[1]):"PTS"}</small></span></li>`).join("");
    $("#gapline").textContent=titleDecided("c")?`${CONSTRUCTORS[0][0]} are the 2026 Constructors' Champions.`:`${CONSTRUCTORS[0][0]} lead by ${top-CONSTRUCTORS[1][1]}.`;
  }
  $("#t-d").setAttribute("aria-pressed",kind==="d"); $("#t-c").setAttribute("aria-pressed",kind==="c");
}

/* ---------- QUICK INFO DRAWER ---------- */
const shortName=r=>esc(r.short.replace(" (Sepang)",""));
function navPair(i,attr){const p=i>0?done[i-1]:null,n=i<done.length-1?done[i+1]:null;
  return [`<button class="navbtn" ${p?`${attr}="${p.r}"`:"disabled"}>← ${p?shortName(p):"Season start"}</button>`,
          `<button class="navbtn" ${n?`${attr}="${n.r}"`:"disabled"}>${n?shortName(n):"Latest race"} →</button>`];}
function navAll(r){const i=RACES.indexOf(r),p=RACES[i-1],n=RACES[i+1];
  return [`<button class="navbtn" ${p?`data-quick="${p.r}"`:"disabled"}>← ${p?`R${p.r} ${shortName(p)}`:"Season start"}</button>`,
          `<button class="navbtn" ${n?`data-quick="${n.r}"`:"disabled"}>${n?`R${n.r} ${shortName(n)}`:"Season end"} →</button>`];}
function sessionTable(r){const sc=SCHED[r.r];if(!sc)return "";const tz=sc[0];
  return `<div class="sess"><div class="row h"><span>Session</span><span>Your time</span><span>Track time (${esc(tzName(sc[1][0][1],tz))})</span></div>
    ${sc[1].map(([nm,st,dur])=>{const en=dur?new Date(Date.parse(st)+dur*60000).toISOString():null;
      const k=SESKEY[nm],ss=sesState(r.r,k);
      return `<div class="row go${nm==="Grand Prix"?" gp":""}" ${sesAttr(r.r,nm)}><strong>${esc(nm)}<small>${ss==="done"?"Results ›":ss==="live"?"Live now":ss==="wait"?"Yet to update":"Coming soon"}</small></strong>
        <span class="t">${tfmt(st,null,{weekday:"short",day:"numeric",month:"short"})}<small>${tfmt(st,null,{hour:"2-digit",minute:"2-digit"})}${en?"–"+tfmt(en,null,{hour:"2-digit",minute:"2-digit"}):""} ${esc(tzName(st,null))}</small></span>
        <span class="t">${tfmt(st,tz,{weekday:"short",day:"numeric",month:"short"})}<small>${tfmt(st,tz,{hour:"2-digit",minute:"2-digit"})}${en?"–"+tfmt(en,tz,{hour:"2-digit",minute:"2-digit"}):""}</small></span><div class="sres">${top3(r.r,k)}</div></div>`;}).join("")}</div>`;}
function openUpcoming(r){
  const [pv,nx]=navAll(r);
  $("#drawer-root").innerHTML=`<div class="scrim" data-close></div>
  <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="dt">
    <div class="dtop">${pv}<button class="navbtn" data-close id="dclose">Close ✕</button>${nx}</div>
    <div class="lbl" style="margin-top:16px">Round ${r.r} · ${esc(r.days)} 2026${r===nextRace?" · next race":""}</div>
    <div class="dhead"><h2 class="h1" id="dt">${esc(r.short)}</h2><button class="navbtn sig" data-detail="${r.r}">Detailed view →</button></div>
    <div style="color:var(--ink-2)">${esc(r.gp)} · ${esc(r.circuit)}, ${esc(r.city)}</div>
    <div class="fig">${plan(r.track,{big:true,label:r.circuit,len:r.len,sectors:true})}</div>
    <div class="dl">
      <div><span class="lbl">Format</span><b>${r.sprint?"Sprint weekend":"Standard"}</b><span class="s">${r.sprint?"1 practice, sprint quali, sprint":"3 practice sessions"}</span></div>
      <div><span class="lbl">Race distance</span><b>${r.laps} laps</b><span class="s">${dist(r.len*r.laps,1)} · ${dist(r.len,3)} lap</span></div>
    </div>
    ${tyreBlock(r.r)}
    ${sessionTable(r)}
    <p class="dnote">Session times are from the official 2026 schedule. "Your time" uses this device's time zone. Each session's top three appears once it finishes; select a session for the full results.</p>
    <div class="dnav">${pv}<button class="navbtn sig" data-detail="${r.r}">Detailed view →</button>${nx}</div>
  </aside>`;
  $("#dclose").focus();
}
function openRace(n){
  const r=RACES.find(x=>x.r===n); if(!r) return;
  if(!r.res) return openUpcoming(r);
  const x=r.res, S=SEASON[n];
  const row=(nm,gap,k,time)=>{const t=teamAt(nm,n)||teamOf(nm);return `<div class="row p${k+1}"><span class="pos">P${k+1}</span><span class="c" style="background:${tcol(t)}"></span><span><strong>${esc(nm)}</strong><small>${esc(t)}</small></span><span class="t">${k?esc(gap):esc(time)}</span></div>`;};
  const na=(k,w)=>`<div><span class="lbl">${k}</span><b class="na">Not available</b><span class="s">${w}</span></div>`;
  const [pv,nx]=navAll(r);
  const spPod=S&&S.sprint?`<div class="res"><div class="hd lbl">Sprint podium · ${S.sprint[0][3]} laps</div>${S.sprint.slice(0,3).map((y,k)=>row(fullName(y[2]),y[4],k,y[4])).join("")}</div>`:"";
  $("#drawer-root").innerHTML=`<div class="scrim" data-close></div>
  <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="dt">
    <div class="dtop">${pv}<button class="navbtn" data-close id="dclose">Close ✕</button>${nx}</div>
    <div class="lbl" style="margin-top:16px">Round ${r.r} · ${fmt(r.date,{day:"numeric",month:"long",year:"numeric"})}</div>
    <div class="dhead"><h2 class="h1" id="dt">${esc(r.short)}</h2><button class="navbtn sig" data-detail="${r.r}">Detailed view →</button></div>
    <div style="color:var(--ink-2)">${esc(r.gp)} · ${esc(r.circuit)}</div>
    <div class="fig">${plan(r.track,{big:true,label:r.circuit,len:r.len,sectors:true})}</div>
    <div class="res"><div class="hd lbl">Grand Prix podium · ${r.laps} laps</div>${x.pod.map((p,k)=>row(p[0],p[1],k,x.time)).join("")}</div>
    ${spPod}
    <div class="dl">
      <div><span class="lbl">Fastest lap</span><b class="fl">${x.fl[1]}</b><span class="s">${esc(x.fl[0])} · lap ${x.fl[2]}</span></div>
      <div><span class="lbl">Pole</span><b>${esc(code(x.pole))}</b><span class="s">${esc(x.pole)}</span></div>
      <div><span class="lbl">FL avg speed</span><b>${spd(x.fl[3],1)}</b><span class="s">Best lap average</span></div>
      ${x.pit?`<div><span class="lbl">Fastest pit stop</span><b>${x.pit[2]}</b><span class="s">${esc(x.pit[0])}</span></div>`:na("Fastest pit stop","Not in published results")}
      <div><span class="lbl">Tyres</span><b>C${S.tyres[0]} · C${S.tyres[1]} · C${S.tyres[2]}</b><span class="s">Hard · Medium · Soft</span></div>
      <div><span class="lbl">${r.sprint?"Sprint winner":"Distance"}</span><b>${r.sprint?esc(code(r.sprint)):dist(r.len*r.laps,1)}</b><span class="s">${r.sprint?esc(r.sprint):r.laps+" laps"}</span></div>
    </div>
    <p class="dnote">${esc(x.cls)}</p>
    <div class="dnav">${pv}<button class="navbtn sig" data-detail="${r.r}">Detailed info →</button>${nx}</div>
  </aside>`;
  $("#dclose").focus();
}
const closeDrawer=()=>{$("#drawer-root").innerHTML="";};

/* ---------- LIVE WEEKEND: per-session results ---------- */
const SESKEY={"Practice 1":"fp1","Practice 2":"fp2","Practice 3":"fp3","Sprint Qualifying":"sq","Sprint":"sprint","Qualifying":"quali","Grand Prix":"race"};
const SESLAB={fp1:"Practice 1",fp2:"Practice 2",fp3:"Practice 3",sq:"Sprint Qualifying",sprint:"Sprint",quali:"Qualifying",race:"Race"};
const sesRows=(n,k)=>{const S=SEASON[n]||{};return S[k]&&S[k].length?S[k]:null;};
function sesState(n,k){if(sesRows(n,k))return "done";const sc=SCHED[n];if(!sc)return "soon";
  const it=sc[1].find(x=>SESKEY[x[0]]===k);if(!it)return "soon";
  const a=Date.parse(it[1]),e=a+(it[2]||120)*60000,now=Date.now();return now<a?"soon":now<e?"live":"wait";}
const sesTime=(k,x)=>k==="sq"||k==="quali"?([x[5],x[4],x[3]].find(v=>v&&/\d:\d/.test(v))||""):k.startsWith("fp")?(x[3]||""):(x[4]||"");
const STATE_TXT={live:"Session in progress · results soon",wait:"Finished · yet to update",soon:"Coming soon"};
function top3(n,k){const rows=sesRows(n,k);const st=sesState(n,k);
  if(!rows)return `<em class="st st-${st}">${STATE_TXT[st]}</em>`;
  return rows.slice(0,3).map((x,i)=>`<span class="t3"><b>P${i+1}</b><i style="background:${tcol(teamAt(x[2],n))}"></i><strong>${esc(code(x[2]))}</strong><em>${esc(sesTime(k,x))}</em></span>`).join("");}
const sesAttr=(n,nm)=>`data-sess="${n}:${SESKEY[nm]||"race"}" tabindex="0" role="button" title="Open ${esc(nm==="Grand Prix"?"Race":nm)} details"`;
function soonBox(n,k){const st=sesState(n,k)==="done"?"soon":sesState(n,k);const sc=SCHED[n];const it=sc?sc[1].find(x=>SESKEY[x[0]]===k):null;
  const msg=st==="live"?["Session in progress","Results will be added here once the session ends."]:st==="wait"?["Yet to update","This session has finished. Results are being added."]:["Coming soon","This session hasn't taken place yet."];
  return `<div class="soon ${st}"><span class="lbl">${esc(SESLAB[k])}</span><b>${msg[0]}</b><span>${msg[1]}</span>${it?`<span class="mono">${tfmt(it[1],null)} your time · ${tfmt(it[1],sc[0])} track time</span>`:""}</div>`;}
function fpOut(n,k){const rows=sesRows(n,k);return rows?practiceTable(rows,n):soonBox(n,k);}
function jumpTo(k){if(!k)return;if(/^fp\d$/.test(k)){const b=document.querySelector(`[data-fp="${k}"]`);if(b)b.click();k="practice";}
  const el=$("#s-"+k);if(el)setTimeout(()=>el.scrollIntoView({block:"start"}),30);}
function viewLive(n){
  const r=RACES.find(x=>x.r===n);if(!r)return viewSeason();
  const S=SEASON[n]||{},sc=SCHED[n],tz=sc?sc[0]:null,i=RACES.indexOf(r),p=RACES[i-1],nx=RACES[i+1];
  const pv=`<button class="navbtn" ${p?`data-detail="${p.r}"`:"disabled"}>← ${p?`R${p.r}<span class="nl"> ${shortName(p)}</span>`:"Season start"}</button>`;
  const nb=`<button class="navbtn" ${nx?`data-detail="${nx.r}"`:"disabled"}>${nx?`R${nx.r}<span class="nl"> ${shortName(nx)}</span>`:"Season end"} →</button>`;
  const sessions=sc?sc[1]:[];const keys=sessions.map(x=>SESKEY[x[0]]);
  const doneN=keys.filter(k=>sesRows(n,k)).length;
  const fps=keys.filter(k=>/^fp/.test(k));
  const pole=sesRows(n,"quali"),spw=sesRows(n,"sprint");
  const jumps=[["weekend","Weekend"],["practice","Practice"],...(r.sprint?[["sq","Sprint quali"],["sprint","Sprint"]]:[]),["quali","Qualifying"],["grid","Grid"],["race","Race"],["after","Standings"]];
  const tbl=(k,f)=>sesRows(n,k)?f(sesRows(n,k)):soonBox(n,k);
  return `
  <div class="dnav pin">${pv}<span class="dmid"></span>${nb}</div>
  <section class="dhero">
    <div class="info">
      <span class="lbl">Round ${r.r} of ${RACES.length} · ${esc(r.days)} 2026${r===nextRace?" · race weekend":""}</span>
      <h2 class="h1">${esc(r.short)}</h2>
      <div style="color:var(--ink-2)">${esc(r.gp)} · ${esc(r.circuit)}, ${esc(r.city)}</div>
      <div>${r.sprint?'<span class="tag sig">Sprint weekend</span>':""}<span class="tag">${r.laps} laps</span><span class="tag">${dist(r.len,3)} lap</span><span class="tag">${dist(r.len*r.laps,1)}</span></div>
      <div class="spec"><div><span class="lbl">Sessions done</span><b>${doneN} / ${keys.length||"—"}</b></div><div><span class="lbl">Pole</span><b>${pole?esc(code(pole[0][2])):"—"}</b></div><div><span class="lbl">${r.sprint?"Sprint winner":"Race winner"}</span><b>${r.sprint?(spw?esc(code(spw[0][2])):"—"):"—"}</b></div></div>
      <p class="note2" style="margin:0">Results are added after each session finishes. Sessions still to run show as coming soon.</p>
    </div>
    <div class="map">
      <span class="corner" style="top:8px;left:12px">FIG. ${String(r.r).padStart(2,"0")} · SECTORS</span>
      ${plan(r.track,{big:true,label:r.circuit,len:r.len,sectors:true})}
      ${mapLegend(r.track)}
    </div>
  </section>
  <nav class="jump" aria-label="Jump to section">${jumps.map(j=>`<a href="#detail-${n}" data-jump="${j[0]}">${j[1]}</a>`).join("")}</nav>
  <section class="dsec" id="s-weekend">
    <div class="sec"><h2>Weekend</h2><span class="lbl">Select a session for its results</span></div>
    ${sc?`<div class="sess" style="margin-top:0"><div class="row h"><span>Session</span><span>Your time</span><span>Track time</span></div>
      ${sessions.map(([nm,st])=>{const k=SESKEY[nm];const s=sesState(n,k);return `<div class="row go${nm==="Grand Prix"?" gp":""}" ${sesAttr(n,nm)}><strong>${esc(nm)} <span class="wstat ${s}">${s==="done"?"Results":s==="live"?"Live":s==="wait"?"Updating":"Soon"}</span></strong><span class="t">${tfmt(st,null)}</span><span class="t">${tfmt(st,tz)}</span><div class="sres">${top3(n,k)}</div></div>`;}).join("")}</div>`:`<p class="note2">Schedule not published yet.</p>`}
    <div style="margin-top:14px">${tyreBlock(n)}</div>
  </section>
  <section class="dsec" id="s-practice">
    <div class="sec"><h2>Practice</h2><span class="lbl">Best lap per driver</span></div>
    ${fps.length?`<div class="subtabs" role="group" aria-label="Practice session">${fps.map((k,j)=>`<button data-fp="${k}" aria-pressed="${j===0}">${k.toUpperCase()}</button>`).join("")}</div><div id="fp-out">${fpOut(n,fps[0])}</div>`:soonBox(n,"fp1")}
    ${r.sprint?'<p class="note2">Sprint weekends have a single practice session.</p>':""}
  </section>
  ${r.sprint?`<section class="dsec" id="s-sq"><div class="sec"><h2>Sprint qualifying</h2><span class="lbl">SQ1 · SQ2 · SQ3</span></div>${tbl("sq",rows=>qualiTable(rows,n,["SQ1","SQ2","SQ3"]))}</section>
  <section class="dsec" id="s-sprint"><div class="sec"><h2>Sprint</h2><span class="lbl">${spw?`${spw[0][3]} laps · winner ${esc(fullName(spw[0][2]))}`:"Sprint race"}</span></div>${tbl("sprint",rows=>classTable(rows,n,false))}</section>`:""}
  <section class="dsec" id="s-quali"><div class="sec"><h2>Qualifying</h2><span class="lbl">Q1 · Q2 · Q3</span></div>${tbl("quali",rows=>qualiTable(rows,n,["Q1","Q2","Q3"])+`<p class="note2">Dashed lines mark the Q1 and Q2 cut-offs. Purple marks the fastest time in each part.</p>`)}</section>
  <section class="dsec" id="s-grid"><div class="sec"><h2>Starting grid</h2><span class="lbl">After penalties${S.grid?" · official":""}</span></div>
    ${S.grid?gridSection(n):`<div class="soon ${pole?"wait":"soon"}"><span class="lbl">Starting grid</span><b>${pole?"Yet to update":"Coming soon"}</b><span>${pole?"The official grid, including any penalties, is added with the race result. Until then the qualifying order above is the provisional grid.":"The grid is set by qualifying."}</span></div>`}</section>
  <section class="dsec" id="s-race"><div class="sec"><h2>Race</h2><span class="lbl">${r.laps} laps</span></div>${soonBox(n,"race")}</section>
  <section class="dsec" id="s-after"><div class="sec"><h2>Championship now</h2><span class="lbl">Includes points scored so far this weekend</span></div>
    <div class="two">
      <div class="tw"><table class="t" style="min-width:0"><thead><tr><th class="n">Pos</th><th>Driver</th><th class="n">Pts</th></tr></thead><tbody>${DRIVERS.slice(0,10).map((d,k)=>`<tr><td class="n">${k+1}</td><td><span class="sw" style="background:${tcol(d[2])}"></span>${esc(d[0])}</td><td class="n">${d[3]}</td></tr>`).join("")}</tbody></table></div>
      <div class="tw"><table class="t" style="min-width:0"><thead><tr><th class="n">Pos</th><th>Constructor</th><th class="n">Pts</th></tr></thead><tbody>${CONSTRUCTORS.map((c,k)=>`<tr><td class="n">${k+1}</td><td><span class="sw" style="background:${tcol(c[0])}"></span>${esc(c[0])}</td><td class="n">${c[1]}</td></tr>`).join("")}</tbody></table></div>
    </div>${waCard("race")}</section>
  <div class="dnav" style="margin-top:28px">${pv}<span class="dmid"></span>${nb}</div>`;}
function scrollHome(sel){const go2=()=>{const el=$(sel);if(el)el.scrollIntoView({behavior:"smooth",block:"start"});};if($(".home")&&$(sel))go2();else{go("overview");setTimeout(go2,120);}}

/* ---------- DETAIL PAGE ---------- */
function tyreBlock(n){const S=SEASON[n]||{};const nm=["Hard","Medium","Soft"],col=["var(--tH)","var(--tM)","var(--tS)"];
  if(!S.tyres)return `<div class="tyrebox"><span class="lbl">Tyre compounds</span><span class="tyna">Not announced yet. Pirelli names the hard, medium and soft before race week.</span></div>`;
  return `<div class="tyrebox"><span class="lbl">Tyre compounds · Pirelli</span><div class="tyrow">${[0,1,2].map(k=>`<span class="tychip"><i style="border-color:${col[k]}"></i><b>C${S.tyres[k]}</b><small>${nm[k]}</small></span>`).join("")}</div></div>`;}
function tyreSVG(c,on){const col=["","var(--tH)","var(--tM)","var(--tS)"][on]||"var(--ink-3)";
  return `<svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="20" fill="#111" stroke="#2a2f38" stroke-width="3"/><circle cx="23" cy="23" r="15" fill="none" stroke="${col}" stroke-width="3.5"/><circle cx="23" cy="23" r="7" fill="#1a1f27"/></svg>`;}
function nmSpan(full){return `<span class="fn">${esc(full)}</span><span class="c3">${esc(code(full))}</span>`;}
function drvCell(s,r){const t=teamAt(s,r),sb=subAt(s,r);return `<td class="stk1"><span class="sw" style="background:${tcol(t)}"></span>${nmSpan(fullName(s))}</td><td style="color:var(--ink-2)">${t?esc(t)+(sb&&sb[2]?` <span style="color:var(--ink-3)">(${esc(sb[2])})</span>`:""):"Reserve driver"}</td>`;}
function qualiTable(rows,r,labels){
  /* gap = time in the driver's last part of qualifying (Q3, Q2 or Q1) minus the fastest time in that same part.
     Comparing best laps across Q1-Q3 breaks when the track changes (Brazil 2026: wet Q3 slower than Q2). */
  const colBest=[3,4,5].map(c=>Math.min(...rows.map(x=>secs(x[c])).filter(v=>v)));
  // a part's times only give a fair gap if everyone who went further also has a time there (missing splits → no gap)
  const colOk=[3,4,5].map(c=>rows.every(x=>!(c<5&&[c+1,5].some(k=>k>c&&x[k]&&x[k]!=="")&&!x[c])));
  const gap=rows.map(x=>{for(const c of [5,4,3]){const v=secs(x[c]);if(v)return colOk[c-3]?v-colBest[c-3]:null;}return null;});
  const worst=Math.max(0.001,...gap.filter(v=>v!=null));
  return `<div class="tw"><table class="t"><thead><tr><th class="n stk0">Pos</th><th class="n">No</th><th class="stk1">Driver</th><th>Team</th>${labels.map(l=>`<th class="n">${l}</th>`).join("")}<th class="n" title="To the fastest lap in the driver's last part of qualifying">Gap</th><th>To pole</th><th class="n">Laps</th></tr></thead><tbody>
  ${rows.map((x,i)=>{const d=gap[i],g=d==null?"":i===0?"—":"+"+d.toFixed(3);const w=d!=null?Math.max(2,d/worst*100):0;
    const cut=(i===9||i===15)&&rows.length>16?' class="cut"':"";
    return `<tr${cut}><td class="n stk0">${esc(x[0])}</td><td class="n">${x[1]}</td>${drvCell(x[2],r)}${[3,4,5].map(c=>`<td class="n${colOk[c-3]&&secs(x[c])===colBest[c-3]?" best":""}">${esc(x[c])}</td>`).join("")}<td class="n">${g}</td><td>${d!=null?`<span class="gapbar"><i style="width:${w}%"></i></span>`:""}</td><td class="n">${esc(x[6])}</td></tr>`;}).join("")}
  </tbody></table></div>`;}
function practiceTable(rows,r){return `<div class="tw"><table class="t"><thead><tr><th class="n stk0">Pos</th><th class="n">No</th><th class="stk1">Driver</th><th>Team</th><th class="n">Time / gap</th><th class="n">Laps</th></tr></thead><tbody>
  ${rows.map((x,i)=>`<tr><td class="n stk0">${esc(x[0])}</td><td class="n">${x[1]}</td>${drvCell(x[2],r)}<td class="n${i===0?" best":""}">${esc(x[3])||"No time"}</td><td class="n">${esc(x[4])}</td></tr>`).join("")}</tbody></table></div>`;}
function classTable(rows,r,withGrid,flName){return `<div class="tw"><table class="t"><thead><tr><th class="n stk0">Pos</th><th class="n">No</th><th class="stk1">Driver</th><th>Team</th><th class="n">Laps</th><th class="n">Time / retired</th>${withGrid?'<th class="n">Grid</th><th class="n">+/−</th>':""}<th class="n">Pts</th></tr></thead><tbody>
  ${rows.map(x=>{const g=x[6];let dl="";if(withGrid&&g!==""&&/^\d+$/.test(x[0])){const gn=g==="PL"?22:+g;const d=gn-(+x[0]);dl=d>0?`<span class="up">▲${d}</span>`:d<0?`<span class="dn">▼${-d}</span>`:"–";}
    const isFl=flName&&norm(x[2])===norm(sur(flName));
    return `<tr><td class="n stk0">${esc(x[0]==="NC"?(stat(x[4])||"NC"):x[0])}</td><td class="n">${x[1]}</td>${drvCell(x[2],r)}<td class="n">${x[3]}</td><td class="n">${esc(x[4])}${isFl?' <span style="color:var(--purple)" title="Fastest lap">◆</span>':""}</td>${withGrid?`<td class="n">${g===""?"–":g==="PL"?"Pit lane":g}</td><td class="n">${dl}</td>`:""}<td class="n">${x[5]||""}</td></tr>`;}).join("")}
  </tbody></table></div>`;}
function gridSection(n){
  const S=SEASON[n], g=GRIDNOTES[n];
  const qpos={},qdq={};S.quali.forEach((q,i)=>{if(/^\d+$/.test(q[0]))qpos[norm(q[2])]=+q[0];else if(q[0]==="DQ")qdq[norm(q[2])]=1;});
  const rows=S.race?S.race.filter(y=>y[6]!==""):(S.grid||[]).map(g=>["",g[1],g[2],"","","",g[0]]);
  const slots=rows.filter(y=>y[6]!=="PL").sort((a,b)=>a[6]-b[6]), pl=rows.filter(y=>y[6]==="PL");
  const slot=(y)=>{const t=teamAt(y[2],n),q=qpos[norm(y[2])],gp=y[6]==="PL"?null:+y[6];
    const d=q&&gp?q-gp:null;const mark=y[6]==="PL"?'<em style="color:var(--ink-3)">PIT</em>':d?`<em class="${d>0?"up":"dn"}" title="Qualified P${q}">${d>0?"▲"+d:"▼"+(-d)}</em>`:q?"":`<em style="color:var(--ink-3)">${qdq[norm(y[2])]?"DSQ":"NO TIME"}</em>`;
    return `<div class="slot${y[6]==="PL"?" pl":""}" style="border-top-color:${tcol(t)}"><b>${y[6]==="PL"?"PL":y[6]}</b><span>${esc(fullName(y[2]))}</span>${mark}</div>`;};
  const changed=rows.filter(y=>{const q=qpos[norm(y[2])];return y[6]==="PL"||q!==+y[6];});
  return `<div class="gridwrap">
    <div><div class="gridviz">${(()=>{const by={};slots.forEach(y=>by[+y[6]]=y);const mx=slots.length?Math.max(...slots.map(y=>+y[6])):0;
        const cell=k=>by[k]?slot(by[k]):`<div class="slot" style="opacity:.45;border-top-style:dashed"><b>${k}</b><span style="color:var(--ink-3)">Empty</span></div>`;
        const col=p=>Array.from({length:mx},(_,i)=>i+1).filter(k=>k%2===p).map(cell).join("");
        return `<div class="gcol l">${col(1)}</div><div class="gcol r">${col(0)}</div>`;})()}</div>
      ${pl.length?`<div class="pitlane"><span class="lbl">Pit lane start</span>${pl.map(slot).join("")}</div>`:""}</div>
    <div class="gnotes"><h3>${g?"Why the grid differs from qualifying":"Grid matches qualifying"}</h3>
      ${g?`<ul>${g.split(/(?<=\.)\s+/).map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:'<p class="note2" style="margin:0">Every driver started where they qualified.</p>'}
      ${changed.length?`<table><tbody>${changed.map(y=>{const q=qpos[norm(y[2])];return `<tr><td>${esc(fullName(y[2]))}</td><td class="n">${q?"Qualified P"+q:qdq[norm(y[2])]?"Disqualified from qualifying":"No time"}</td><td class="n">${y[6]==="PL"?"Pit lane":(S.race?"Started P":"Starts P")+y[6]}</td></tr>`;}).join("")}</tbody></table>`:""}
      <p class="note2">▲ / ▼ on a grid slot shows places gained or lost against qualifying, often because someone ahead took a penalty.</p>
    </div></div>`;
}
let lapSel=new Set();
/* ---------- safety cars and tyre stints ---------- */
const NEUTRAL={SC:"Safety car",VSC:"Virtual safety car",RF:"Red flag",PIT:"Field through the pit lane"};
const TYRE={S:["Soft","var(--tS)"],M:["Medium","var(--tM)"],H:["Hard","var(--tH)"],I:["Intermediate","var(--tI)"],W:["Wet","var(--tW)"],"?":["Unknown","var(--ink-3)"]};
const lapsTxt=(a,b)=>a===b?`lap ${a}`:`laps ${a}–${b}`;
function neutralAt(S,L){const z=S.neutral||[];return z.find(([k,a,b])=>k!=="PIT"&&L>=a&&L<=b)||z.find(([k,a,b])=>L>=a&&L<=b);}
function neutralBands(S,X,y1,y2){const at={};return (S.neutral||[]).map(([k,a,b])=>{const x1=X(a-1),x2=X(b),w=Math.max(2,x2-x1),dy=10*((at[a]=(at[a]||0)+1)-1);
  if(k==="PIT")return `<g class="nb"><line x1="${x2}" x2="${x2}" y1="${y1}" y2="${y2}" stroke="var(--ink-2)" stroke-width="1.4" stroke-dasharray="2 3"><title>${NEUTRAL[k]} · end of lap ${a} (no tyre change)</title></line><text x="${x2}" y="${y1+9+dy}" text-anchor="middle" class="lbl2" font-weight="700" fill="var(--ink-2)">PIT</text></g>`;
  const fill=k==="RF"?"rgba(255,45,45,.20)":k==="SC"?"rgba(255,210,63,.16)":"rgba(255,210,63,.07)";
  return `<g class="nb"><rect x="${x1}" y="${y1}" width="${w}" height="${y2-y1}" fill="${fill}"${k==="VSC"?' stroke="rgba(255,210,63,.55)" stroke-dasharray="3 3"':""}><title>${NEUTRAL[k]} · ${lapsTxt(a,b)}</title></rect>`+
    `<text x="${x1+w/2}" y="${y1+9+dy}" text-anchor="middle" class="lbl2" font-weight="700" fill="${k==="RF"?"var(--signal)":"var(--tM)"}">${k}</text></g>`;}).join("");}
function neutralChips(S){if(!S.neutral)return "";
  if(!S.neutral.length)return `<div class="racebands"><span class="rb none">No safety car, virtual safety car or red flag</span></div>`;
  return `<div class="racebands" role="list" aria-label="Safety cars and red flags">${S.neutral.map(([k,a,b])=>`<span class="rb ${k.toLowerCase()}" role="listitem"><i></i>${NEUTRAL[k]}<small>${lapsTxt(a,b)}</small></span>`).join("")}</div>`;}
function tyreChart(n){const S=SEASON[n],ST=S.stints;
  if(!ST)return `<div class="soon wait"><span class="lbl">Tyre strategy</span><b>Yet to update</b><span>Each driver's tyre stints are added from the official timing data after the race.</span></div>`;
  const rows=S.race.filter(y=>ST[String(y[1])]);const r=RACES.find(x=>x.r===n);
  const nL=Math.max(r.laps||0,...rows.map(y=>ST[String(y[1])].slice(-1)[0][2]));
  const W=980,ml=118,mr=14,mt=16,rowH=19,H=mt+rows.length*rowH+26,X=i=>ml+(W-ml-mr)*i/nL;
  let g=neutralBands(S,X,mt-4,H-22);
  const step=nL>60?10:5;for(let i=0;i<=nL;i+=step)g+=`<line x1="${X(i)}" x2="${X(i)}" y1="${mt-4}" y2="${H-22}" stroke="var(--rule)"/><text x="${X(i)}" y="${H-8}" text-anchor="middle" class="lbl2" fill="var(--ink-3)">${i===0?"Start":"L"+i}</text>`;
  const used=new Set();
  rows.forEach((y,k)=>{const top=mt+k*rowH,t=teamAt(y[2],n),code=(LAPS[n]&&LAPS[n].c[S.race.indexOf(y)])||y[2].slice(0,3).toUpperCase();
    g+=`<text x="8" y="${top+12.5}" class="lbl2" fill="var(--ink-3)">${esc(y[0])}</text><rect x="30" y="${top+4}" width="3" height="11" fill="${tcol(t)}"/><text x="38" y="${top+12.5}" class="lbl2" font-weight="600" fill="var(--ink)">${esc(y[2])}</text>`;
    const ss=ST[String(y[1])];
    ss.forEach(([c,a,b,age],j)=>{used.add(c);const x1=X(a-1)+1,w=Math.max(2,X(b)-X(a-1)-2),T=TYRE[c]||TYRE["?"];
      const lab=w>34?`${c}${age?" ·"+age:""}`:w>12?c:"";
      g+=`<g class="st"><rect x="${x1}" y="${top+3}" width="${w}" height="${rowH-6}" rx="2" fill="${T[1]}"/>${lab?`<text x="${x1+w/2}" y="${top+12.5}" text-anchor="middle" class="lbl2" font-weight="700" fill="#000">${lab}</text>`:""}<title>${esc(code)} · ${T[0]} · ${lapsTxt(a,b)} (${b-a+1} lap${b===a?"":"s"})${age?` · set ${age} laps old at fit`:" · new set"}</title></g>`;});
    const last=ss.slice(-1)[0][2],ret=!/^\d+$/.test(y[0])||/DNF|DNS|DSQ/.test(y[4]);
    if(ret&&last<nL)g+=`<text x="${X(last)+7}" y="${top+13}" text-anchor="middle" font-size="11" fill="var(--ink-3)">✕</text>`;});
  const legend=["S","M","H","I","W","?"].filter(c=>used.has(c)).map(c=>`<span><i style="background:${TYRE[c][1]}"></i>${TYRE[c][0]}</span>`).join("")+
    ((S.neutral||[]).some(x=>x[0]==="SC"||x[0]==="VSC")?`<span><i style="background:rgba(255,210,63,.35)"></i>SC / VSC laps</span>`:"")+((S.neutral||[]).some(x=>x[0]==="RF")?`<span><i style="background:rgba(255,45,45,.5)"></i>Red flag</span>`:"")+((S.neutral||[]).some(x=>x[0]==="PIT")?`<span><i style="width:2px;background:var(--ink-2)"></i>PIT = field sent through the pit lane, tyres not changed</span>`:"");
  const outl=(S.neutral||[]).filter(x=>x[0]!=="PIT").map(([k,a,b])=>{const x1=X(a-1),w=Math.max(2,X(b)-x1);return `<rect x="${x1}" y="${mt-4}" width="${w}" height="${H-22-mt+4}" fill="none" stroke="${k==="RF"?"var(--signal)":"var(--tM)"}" stroke-width="1.2"${k==="VSC"?' stroke-dasharray="4 3"':""} pointer-events="none"/>`;}).join("");
  return `<div class="tyrechart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tyre strategy for every driver, lap by lap">${g}${outl}</svg></div><div class="tylegend">${legend}<span>Number = laps already on the set when fitted</span></div>`;}
function drawLapChart(){
  const el=$("#lapchart"); if(!el) return; cancelAnimationFrame(el._raf);el._playing=false;
  const n=+el.dataset.round, L=LAPS[n], S=SEASON[n];
  if(!L?.c?.length||!L?.l?.length){el.textContent="Lap chart data is not available yet.";return;}
  const codes=L.c, laps=L.l, nL=laps.length, maxP=Math.max(...laps.map(x=>x.length),codes.length);
  const W=980,ml=46,mr=50,mt=14,rowH=17,H=mt+maxP*rowH+30;
  const X=i=>ml+(W-ml-mr)*i/nL, Y=p=>mt+(p-0.5)*rowH;
  const gridPos={};S.race.forEach((y,i)=>{if(y[6]!=="")gridPos[i]=y[6]==="PL"?maxP:+y[6];});
  const seen={};let g="";
  for(let p=1;p<=maxP;p++)g+=`<text x="${ml-24}" y="${Y(p)+3.5}" text-anchor="end" class="lbl2" fill="var(--ink-3)">${p}</text>`;
  const step=nL>60?10:5;for(let i=0;i<=nL;i+=step)g+=`<line x1="${X(i)}" x2="${X(i)}" y1="${mt}" y2="${H-24}" stroke="var(--rule)"/><text x="${X(i)}" y="${H-10}" text-anchor="middle" class="lbl2" fill="var(--ink-3)">${i===0?"Grid":"L"+i}</text>`;
  const cid="lapclip", ser=[];
  const lines=codes.map((c,di)=>{const row=S.race[di];const t=teamAt(row[2],n);const dash=seen[t];seen[t]=1;
    const pts=[];if(gridPos[di]!==undefined)pts.push([0,Math.min(gridPos[di],maxP)]);
    laps.forEach((lp,li)=>{const k=lp.indexOf(di);if(k>=0)pts.push([li+1,k+1]);});
    if(!pts.length)return "";const ret=!/^\d+$/.test(row[0])||/DNF|DNS|DSQ/.test(row[4]);
    ser.push({di,pts,ret});
    const ptsS=pts.map(q=>X(q[0]).toFixed(1)+","+Y(q[1]).toFixed(1)).join(" ");
    return `<g class="ln" data-d="${di}"><g clip-path="url(#${cid})"><polyline points="${ptsS}" fill="none" stroke="transparent" stroke-width="9" style="cursor:pointer"/><polyline points="${ptsS}" fill="none" stroke="${tcol(t)}" stroke-width="1.8" ${dash?'stroke-dasharray="5 3"':""} stroke-linejoin="round"/></g>
      <text class="rx" x="${X(pts[pts.length-1][0])}" y="${Y(pts[pts.length-1][1])+4}" text-anchor="middle" font-size="12" fill="${tcol(t)}" style="display:none">✕</text>
      <text x="${X(pts[0][0])-6}" y="${Y(pts[0][1])+3.5}" text-anchor="end" class="lbl2" fill="${tcol(t)}" ${pts[0][0]>0?'opacity="0"':""}>${c}</text>
      <circle class="hd" r="3" fill="${tcol(t)}"/><text class="hl lbl2" font-weight="600" fill="${tcol(t)}">${c}</text></g>`;}).join("");
  const cw=Math.max(4,(W-ml-mr)/nL);
  const strip=Array.from({length:nL+1},(_,i)=>`<rect class="lapcell" data-l="${i}" x="${X(i)-cw/2}" y="${mt}" width="${cw}" height="${H-mt-24}" fill="transparent"/>`).join("");
  el.innerHTML=animBar("lapchart","race")+`<div class="lapstep" role="group" aria-label="Inspect a lap"><button class="navbtn" id="lp-prev" aria-label="Previous lap">‹</button><span id="lp-lab" class="lbl">Hover or tap a lap to see the order</span><button class="navbtn" id="lp-next" aria-label="Next lap">›</button><button class="navbtn" id="lp-clr" hidden>Clear</button></div>`+
    `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Lap-by-lap positions"><defs><clipPath id="${cid}"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>${neutralBands(S,X,mt,H-24)}${g}<g class="cells">${strip}</g>${lines}<g id="lapinsp" style="display:none"></g></svg>`;
  const insp=el.querySelector("#lapinsp"), lab=el.querySelector("#lp-lab"), clr=el.querySelector("#lp-clr"), svgEl=el.querySelector("svg");
  const orderAt=L=>L===0?Object.keys(gridPos).map(Number).sort((a,b)=>gridPos[a]-gridPos[b]):laps[L-1];
  function showLap(L){L=Math.max(0,Math.min(nL,L));const ord=orderAt(L);const x=X(L);const left=L>nL*0.72;
    let h=`<line x1="${x}" x2="${x}" y1="${mt-4}" y2="${H-24}" stroke="var(--ink)" stroke-width="1" stroke-dasharray="3 3"/>`;
    ord.forEach((di,k)=>{const t=teamAt(S.race[di][2],n),y=Y(k+1),bx=left?x-62:x+6;
      h+=`<rect x="${bx}" y="${y-7.5}" width="56" height="15" fill="var(--sheet)" stroke="${tcol(t)}" stroke-width="1"/><text x="${bx+5}" y="${y+3.5}" class="lbl2" fill="var(--ink-3)">${k+1}</text><text x="${bx+22}" y="${y+3.5}" class="lbl2" font-weight="600" fill="${tcol(t)}">${codes[di]}</text>`;});
    insp.innerHTML=h;insp.style.display="";el._lap=L;
    const nz=L?neutralAt(S,L):null;
    lab.textContent=L===0?`Grid · pole ${codes[ord[0]]}`:`Lap ${L}/${nL} · leader ${codes[ord[0]]} · ${ord.length} running${nz?" · "+NEUTRAL[nz[0]]:""}`;}
  function hideLap(){if(el._pin!=null){showLap(el._pin);return;}insp.style.display="none";el._lap=null;lab.textContent="Hover or tap a lap to see the order";}
  const lapFromEvt=e=>{const b=svgEl.getBoundingClientRect();const x=(e.clientX-b.left)/b.width*W;return Math.round((x-ml)/(W-ml-mr)*nL);};
  svgEl.addEventListener("pointermove",e=>{if(el._playing||el._pin!=null)return;const L=lapFromEvt(e);if(L<0||L>nL){hideLap();return;}showLap(L);});
  svgEl.addEventListener("pointerleave",()=>{if(!el._playing)hideLap();});
  el.querySelectorAll(".lapcell").forEach(c=>c.addEventListener("click",()=>{const L=+c.dataset.l;el._pin=el._pin===L?null:L;clr.hidden=el._pin==null;el._pin==null?hideLap():showLap(L);}));
  const stepTo=d=>{const cur=el._pin!=null?el._pin:(el._lap!=null?el._lap:(d>0?-1:nL+1));el._pin=Math.max(0,Math.min(nL,cur+d));clr.hidden=false;showLap(el._pin);};
  el.querySelector("#lp-prev").onclick=()=>stepTo(-1);el.querySelector("#lp-next").onclick=()=>stepTo(1);
  clr.onclick=()=>{el._pin=null;clr.hidden=true;hideLap();};
  el._hideInsp=()=>{el._pin=null;clr.hidden=true;insp.style.display="none";};
  const gs=[...el.querySelectorAll(".ln")];
  attachProgress(el,{n:nL,X,Y,clipId:cid,dur:Math.max(6000,nL*160),series:ser.map((s,k)=>({...s,g:gs[k]})),
    caption:p=>p<0.5?"Grid":(Math.ceil(p)>=nL?`Lap ${nL}/${nL} · Finish`:`Lap ${Math.ceil(p)}/${nL}`)});
  el.classList.toggle("focus",lapSel.size>0);
  gs.forEach(x=>x.classList.toggle("on",lapSel.has(+x.dataset.d)));
  $("#lapkey").innerHTML=codes.map((c,di)=>{const t=teamAt(S.race[di][2],n);return `<button data-lap="${di}" aria-pressed="${lapSel.has(di)}"><i style="background:${tcol(t)}"></i>${c}</button>`;}).join("")+`<button data-lap="clear">Show all</button>`;
  gs.forEach(x=>{x.addEventListener("pointerenter",()=>{if(!lapSel.size){el.classList.add("focus");x.classList.add("on");}});
    x.addEventListener("pointerleave",()=>{if(!lapSel.size){el.classList.remove("focus");x.classList.remove("on");}});
    x.addEventListener("click",()=>{const d=+x.dataset.d;lapSel.has(d)?lapSel.delete(d):lapSel.add(d);applyLapSel();});});
}
function applyLapSel(){const el=$("#lapchart");if(!el)return;el.classList.toggle("focus",lapSel.size>0);
  el.querySelectorAll(".ln").forEach(x=>x.classList.toggle("on",lapSel.has(+x.dataset.d)));
  document.querySelectorAll("#lapkey [data-lap]").forEach(b=>{if(b.dataset.lap!=="clear")b.setAttribute("aria-pressed",lapSel.has(+b.dataset.lap));});}
function viewDetail(n){
  const r=RACES.find(x=>x.r===n); if(!r) return viewSeason(); if(!r.res) return viewLive(n);
  const S=SEASON[n], x=r.res, i=done.indexOf(r);
  const [pv,nx]=navPair(i,"data-detail");
  const days=n===15?["Thu","Fri","Sat"]:["Fri","Sat","Sun"];
  const ses=r.sprint?[["Practice 1","Sprint Qualifying"],["Sprint","Qualifying"],["Grand Prix"]]:[["Practice 1","Practice 2"],["Practice 3","Qualifying"],["Grand Prix"]];
  const wx=S.wx;
  const tyreNames=["Hard","Medium","Soft"];
  const jumps=[["weekend","Weekend"],["practice","Practice"],...(r.sprint?[["sq","Sprint quali"],["sprint","Sprint"]]:[]),["quali","Qualifying"],["grid","Grid"],["race","Race"],["after","Standings"],["chart","Race chart"],["tyres","Tyres"]];
  const g=SEASON[n].race.filter(y=>y[6]!=="").slice().sort((a,b)=>(a[6]==="PL"?99:a[6])-(b[6]==="PL"?99:b[6]));
  const fps=["fp1","fp2","fp3"].filter(k=>S[k]);
  const ds=standingsAfter(n), dsPrev=i>0?standingsAfter(done[i-1].r):[];
  const ts=teamStandingsAfter(n), tsPrev=i>0?teamStandingsAfter(done[i-1].r):[];
  const gain=(prev,z)=>{const p=prev.find(y=>y[0]===z[0]);const g=z[1]-(p?p[1]:0);return g>0?`<span class="gain">+${g}</span>`:'<span style="color:var(--ink-3)">–</span>';};
  const mv=(list,prev,name,k)=>{if(!prev.length)return"–";const j=prev.findIndex(z=>z[0]===name);if(j<0)return"–";const d=j-k;return d>0?`<span class="up">▲${d}</span>`:d<0?`<span class="dn">▼${-d}</span>`:"–";};
  return `
  <div class="dnav pin">${pv}<span class="dmid"></span>${nx}</div>
  <section class="dhero">
    <div class="info">
      <span class="lbl">Round ${r.r} of ${RACES.length} · ${fmt(r.date,{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</span>
      <h2 class="h1">${esc(r.short)}</h2>
      <div style="color:var(--ink-2)">${esc(r.gp)} · ${esc(r.circuit)}, ${esc(r.city)}</div>
      <div>${r.sprint?'<span class="tag sig">Sprint weekend</span>':""}<span class="tag">${r.laps} laps</span><span class="tag">${dist(r.len,3)} lap</span><span class="tag">${dist(r.len*r.laps,1)}</span></div>
      <div class="spec"><div><span class="lbl">Winner</span><b>${esc(code(x.pod[0][0]))}</b></div><div><span class="lbl">Pole</span><b>${esc(code(x.pole))}</b></div><div><span class="lbl">Fastest lap</span><b style="color:var(--purple)">${x.fl[1]}</b></div></div>
      <p class="note2" style="margin:0">${esc(x.cls)}</p>
    </div>
    <div class="map">
      <span class="corner" style="top:8px;left:12px">FIG. ${String(r.r).padStart(2,"0")} · SECTORS</span>
      ${plan(r.track,{big:true,label:r.circuit,len:r.len,sectors:true})}
      ${mapLegend(r.track)}
    </div>
  </section>

  <nav class="jump" aria-label="Jump to section">${jumps.map(j=>`<a href="#detail-${n}" data-jump="${j[0]}">${j[1]}</a>`).join("")}</nav>

  <section class="dsec" id="s-weekend">
    <div class="sec"><h2>Weekend</h2><span class="lbl">Sessions · weather · tyres</span></div>
    <div class="week">${days.map((d,k)=>{const w=wx?wx[k]:null,m=S.wxm?S.wxm[k]:null;return `<div class="day"><span class="lbl">${d==="Thu"?"Thursday":d==="Fri"?"Friday":d==="Sat"?"Saturday":"Sunday"}</span><h3 class="sesn">${ses[k].map(x=>`<span>${x}</span>`).join("")}</h3>
      ${m?`<div class="wx"><b>${Math.round(m[1])}°C</b><span>${m[3]!=null?`Track up to ${Math.round(m[3])}°C · `:""}${m[4]>=50?"Wet":m[4]>0?"Some rain":"Dry"}${m[5]!=null?` · wind up to ${spd(m[5]*3.6,0)}`:""}</span></div>${w?`<div class="wxf">Forecast: ${w[2]?w[2]+"°C, ":""}${esc(w[1])}${w[3]?` · rain ${esc(w[3])}`:""}</div>`:""}`
        :`<div class="wx">${w?`<b>${w[2]?w[2]+"°C":"—"}</b><span>${esc(w[1])}${w[3]?` · rain ${esc(w[3])}`:""}</span>`:`<span>Weather not available</span>`}</div>`}</div>`;}).join("")}</div>
    <p class="note2">${S.wxm?"Weather measured at the track during the sessions: highest air temperature, highest track temperature, rain and strongest wind (official F1 timing feed via TracingInsights). The forecast published before the event is shown underneath.":"Weather is the weekend forecast published before the event (high temperature, conditions, chance of rain)."}${S.wxnote?" On the day: "+esc(S.wxnote):""}</p>
    <div class="tyres">${[1,2,3,4,5].map(c=>{const k=S.tyres.indexOf(String(c));const on=k>=0?k+1:0;return `<div class="ty ${on?"on":""}">${tyreSVG(c,on)}<b>C${c}</b><span>${on?tyreNames[k]:"Not used"}</span></div>`;}).join("")}</div>
    <p class="note2">Pirelli nominated C${S.tyres[0]}, C${S.tyres[1]} and C${S.tyres[2]}. C1 is the hardest compound in the range and C5 the softest.</p>
  </section>

  <section class="dsec" id="s-practice">
    <div class="sec"><h2>Practice</h2><span class="lbl">Best lap per driver</span></div>
    <div class="subtabs" role="group" aria-label="Practice session">${fps.map((k,j)=>`<button data-fp="${k}" aria-pressed="${j===0}">${k.toUpperCase()}</button>`).join("")}</div>
    <div id="fp-out">${practiceTable(S[fps[0]],n)}</div>
    ${r.sprint?'<p class="note2">Sprint weekends have a single practice session.</p>':""}
  </section>

  ${r.sprint?`<section class="dsec" id="s-sq"><div class="sec"><h2>Sprint qualifying</h2><span class="lbl">SQ1 · SQ2 · SQ3</span></div>${qualiTable(S.sq,n,["SQ1","SQ2","SQ3"])}<p class="note2">Dashed lines mark the SQ1 and SQ2 cut-offs. Purple marks the fastest time in each part.</p></section>
  <section class="dsec" id="s-sprint"><div class="sec"><h2>Sprint</h2><span class="lbl">${S.sprint[0][3]} laps · winner ${esc(fullName(S.sprint[0][2]))}</span></div>${classTable(S.sprint,n,false)}</section>`:""}

  <section class="dsec" id="s-quali">
    <div class="sec"><h2>Qualifying</h2><span class="lbl">Q1 · Q2 · Q3</span></div>
    ${qualiTable(S.quali,n,["Q1","Q2","Q3"])}
    <p class="note2">Dashed lines mark the Q1 and Q2 cut-offs. Purple marks the fastest time in each part. Per-sector qualifying times are not in the published results used here, so they are not shown yet.${n===13?" Antonelli qualified seventh but started from the back after taking extra power unit elements.":""}</p>
  </section>

  <section class="dsec" id="s-grid">
    <div class="sec"><h2>Starting grid</h2><span class="lbl">After penalties</span></div>
    ${gridSection(n)}
  </section>

  <section class="dsec" id="s-race">
    <div class="sec"><h2>Race classification</h2><span class="lbl">${r.laps} laps · ${esc(x.time)}</span></div>
    ${classTable(S.race,n,true,x.fl[0])}
    <p class="note2"><span style="color:var(--purple)">◆</span> Fastest lap: ${esc(x.fl[0])}, ${x.fl[1]} on lap ${x.fl[2]} (${spd(x.fl[3],3)} average). ${x.pit?`Fastest pit stop: ${esc(x.pit[1])}, ${esc(x.pit[0])}, ${x.pit[2]}.`:""} No point is awarded for fastest lap in 2026.</p>
  </section>

  <section class="dsec" id="s-after">
    <div class="sec"><h2>Standings after round ${n}</h2><span class="lbl">Places and points gained vs round ${i>0?done[i-1].r:"–"}</span></div>
    <div class="two stand">
      <div><div class="tw"><table class="t" style="min-width:0"><thead><tr><th class="n">Pos</th><th class="n">±</th><th>Driver</th><th class="n">Pts</th><th class="n" title="Points scored this round">+Pts</th></tr></thead><tbody>${ds.map((z,k)=>`<tr${k>=10?' class="xr"':""}><td class="n">${k+1}</td><td class="n">${mv(ds,dsPrev,z[0],k)}</td><td><span class="sw" style="background:${tcol(teamOf(z[0])||teamAt(z[0],n))}"></span>${esc(z[0])}</td><td class="n">${z[1]}</td><td class="n">${gain(dsPrev,z)}</td></tr>`).join("")}</tbody></table></div>
        ${ds.length>10?`<button class="navbtn standall" data-standall aria-expanded="false">Show all ${ds.length} drivers</button>`:""}</div>
      <div class="tw"><table class="t" style="min-width:0"><thead><tr><th class="n">Pos</th><th class="n">±</th><th>Constructor</th><th class="n">Pts</th><th class="n" title="Points scored this round">+Pts</th></tr></thead><tbody>${ts.map((z,k)=>`<tr><td class="n">${k+1}</td><td class="n">${mv(ts,tsPrev,z[0],k)}</td><td><span class="sw" style="background:${tcol(z[0])}"></span>${esc(z[0])}</td><td class="n">${z[1]}</td><td class="n">${gain(tsPrev,z)}</td></tr>`).join("")}</tbody></table></div>
    </div>
    ${waCard("race")}
  </section>

  <section class="dsec" id="s-chart">
    <div class="sec"><h2>How the race went</h2><span class="lbl">Position on every lap · start = grid</span></div>
    ${neutralChips(S)}
    ${fsbox("fs-lap",`${esc(r.short)} · lap chart`,`<div class="lapchart" id="lapchart" data-round="${n}"></div><div class="lapkey" id="lapkey" role="group" aria-label="Highlight drivers"></div>`)}
    <p class="note2">Lines show running order at the end of each lap from the official lap timing. A cross marks a retirement. ${(S.neutral||[]).length?"Shaded laps were run under the safety car (SC), virtual safety car (VSC) or red flag (RF)"+((S.neutral||[]).some(x=>x[0]==="PIT")?"; PIT marks the field being sent through the pit lane":"")+". ":""}Post-race time penalties can change the final classification, so the last lap may differ from the result table.</p>
  </section>

  <section class="dsec" id="s-tyres">
    <div class="sec"><h2>Tyre strategy</h2><span class="lbl">Every stint, lap by lap · finishing order</span></div>
    ${tyreChart(n)}
    <p class="note2">Bars show which compound each driver ran on every lap, from the official F1 timing feed (via TracingInsights), checked against the official pit stop laps. Hover or tap a bar for the laps and the age of the set.</p>
  </section>


  <div class="dnav" style="margin-top:28px">${pv}<span class="dmid"></span>${nx}</div>`;
}

/* ---------- full-screen chart boxes ---------- */
function fsbox(id,title,inner){return `<div class="fsbox" id="${id}"><div class="fsbar"><span class="lbl">${esc(title)}</span><button class="navbtn fsbtn" data-fs="${id}" aria-expanded="false">⤢ Full screen</button></div><div class="fsbody">${inner}</div></div>`;}
function toggleFS(id,force){const b=document.getElementById(id);if(!b)return;const on=force!==undefined?force:!b.classList.contains("full");
  document.querySelectorAll(".fsbox.full").forEach(x=>{if(x!==b){x.classList.remove("full");const k=x.querySelector(".fsbtn");k.textContent="⤢ Full screen";k.setAttribute("aria-expanded","false");}});
  b.classList.toggle("full",on);document.body.classList.toggle("fs-lock",on);const k=b.querySelector(".fsbtn");k.textContent=on?"✕ Close":"⤢ Full screen";k.setAttribute("aria-expanded",String(on));if(on)k.focus();}
/* ---------- CHAMPIONSHIP ---------- */
let chartSel=null;
function viewChampionship(){
  const flags=RACES.map(r=>`<th title="${esc(r.gp)}">${code(r.short.replace("(Sepang)","").trim()).slice(0,3)}<br>${r.r}</th>`).join("");
  const drvRows=DRIVERS.map((d,i)=>{const s=sur(d[0]);
    const cells=RACES.map(r=>{if(!r.res)return `<td class="cell c-none"></td>`;const {row,sp}=resultCell(r.r,s);const c=cellInfo(row);
      const pole=norm(poleOf(r.r))===norm(s), fl=norm(sur(flOf(r.r)))===norm(s);
      const spx=sp?spTag(/^\d+$/.test(sp[0])?sp[0]:(stat(sp[4])||sp[0]),2026):"";
      return `<td class="cell ${c.cls}${pole?" pole":""}${fl?" flap":""}" title="${esc(r.short)}: ${esc(row?row[4]:"Did not take part")}${sp?` · Sprint P${sp[0]}`:""}">${c.txt}${spx}</td>`;}).join("");
    return `<tr><td class="ps">${i+1}</td><td class="nm"><span class="sw" style="background:${tcol(d[2])}"></span>${nmSpan(d[0])}</td>${cells}<td class="tot">${d[3]}</td></tr>`;}).join("");
  const teamRows=CONSTRUCTORS.map((c,i)=>{const drivers=[...new Set(RN.flatMap(r=>SEASON[r].race.filter(x=>teamAt(x[2],r)===c[0]).map(x=>fullName(x[2]))))];
    return drivers.map((dn,k)=>`<tr>${k===0?`<td class="ps" rowspan="${drivers.length}">${i+1}</td><td class="nm" rowspan="${drivers.length}"><span class="sw" style="background:${tcol(c[0])}"></span>${esc(c[0])}</td>`:""}
      <td class="nm" style="position:static;min-width:110px;color:var(--ink-2)">${esc(sur(dn))}</td>
      ${RACES.map(r=>{if(!r.res)return `<td class="cell c-none"></td>`;const {row,sp}=resultCell(r.r,sur(dn));if(!row||teamAt(row[2],r.r)!==c[0])return `<td class="cell c-none"></td>`;const ci=cellInfo(row);const spx=sp?spTag(/^\d+$/.test(sp[0])?sp[0]:(stat(sp[4])||sp[0]),2026):"";return `<td class="cell ${ci.cls}">${ci.txt}${spx}</td>`;}).join("")}
      ${k===0?`<td class="tot" rowspan="${drivers.length}">${c[1]}</td>`:""}</tr>`).join("");}).join("");
  // stats
  const st=DRIVERS.map(d=>{const s=sur(d[0]);let w=0,pod=0,pol=0,fl=0,dnf=0,sw=0,best=99;RN.forEach(r=>{const {row,sp}=resultCell(r,s);
    if(row){const p=+row[0];if(p===1)w++;if(p>=1&&p<=3)pod++;if(p)best=Math.min(best,p);if(stat(row[4])==="Ret")dnf++;}
    if(sp&&sp[0]==="1")sw++;if(norm(poleOf(r))===norm(s))pol++;if(norm(sur(flOf(r)))===norm(s))fl++;});
    return [d,w,pod,pol,fl,sw,dnf,best===99?"–":best];});
  const teamBars=CONSTRUCTORS.map(c=>{const ds=DRIVERS.filter(d=>d[2]===c[0]);return {t:c[0],tot:c[1],ds};});
  const maxT=CONSTRUCTORS[0][1];
  return `${champTop(st)}${waCard("championship")}
  <div class="sec" style="margin-top:24px"><h2>Grands Prix</h2><span class="lbl">${RACES.length} rounds · ${RACES.filter(r=>r.sprint).length} sprints · select a race for details</span></div>
  ${gpTableHTML(gpRows2026(),true)}
  <div class="sec"><h2>Points progression</h2><span class="lbl">Cumulative points after each round</span></div>
  ${fsbox("fs-prog","Points progression · drivers",`<div class="chips" id="chips"></div><div class="chart" id="chart"></div>`)}

  <div class="sec"><h2>Drivers' championship</h2><span class="lbl">Finishing position by round</span></div>
  ${fsbox("fs-dmx","Drivers' championship",`<div class="mx"><table class="mxt"><thead><tr><th class="ps">Pos</th><th class="nm" style="text-align:left;padding-left:10px">Driver</th>${flags}<th>Pts</th></tr></thead><tbody>${drvRows}</tbody></table></div>`)}
  <div class="keyrow"><span><i class="c-p1"></i>Winner</span><span><i class="c-p2"></i>2nd</span><span><i class="c-p3"></i>3rd</span><span><i class="c-pts"></i>Points</span><span><i class="c-fin"></i>Finished, no points</span><span><i class="c-ret"></i>Retired / not classified</span><span><i class="c-dns" style="border:1px solid var(--rule-2)"></i>Did not start / disqualified</span><span><b style="text-decoration:underline">Underline</b> pole</span><span><i style="box-shadow:inset 0 -3px 0 var(--purple);background:var(--panel-2)"></i>Fastest lap</span><span><small class="spx pts" style="position:static">S3</small> Sprint result (purple = scored points)</span></div>

  <div class="sec"><h2>Constructors' championship</h2><span class="lbl">Each driver's result for the team</span></div>
  ${fsbox("fs-cmx","Constructors' championship",`<div class="mx"><table class="mxt"><thead><tr><th class="ps">Pos</th><th class="nm" style="text-align:left;padding-left:10px">Constructor</th><th>Driver</th>${flags}<th>Pts</th></tr></thead><tbody>${teamRows}</tbody></table></div>`)}

  <div class="two" style="margin-top:28px">
    <div><div class="sec" style="margin-top:0"><h2>Team points split</h2><span class="lbl">Per driver</span></div>
      <div class="box" style="padding:14px"><div class="bars">${teamBars.map(b=>`<div class="bar"><span>${esc(b.t)}</span><span class="tr">${b.ds.map(d=>`<i style="width:${d[3]/maxT*100}%;background:${tcol(b.t)}" title="${esc(d[0])}: ${d[3]}"></i>`).join("")}</span><b>${b.tot}</b></div>`).join("")}</div>
      <p class="note2">Darker segment is the higher-placed driver. Constructor totals include points scored by stand-in drivers.</p></div></div>
    <div><div class="sec" style="margin-top:0"><h2>Team progression</h2><span class="lbl">Cumulative</span></div>${fsbox("fs-team","Team progression",`<div class="chart" id="tchart"></div>`)}</div>
  </div>

  <div class="sec"><h2>Season statistics</h2><span class="lbl">Grand Prix and sprint</span></div>
  <div class="tw"><table class="t"><thead><tr><th class="n stk0">Pos</th><th class="stk1 nonum">Driver</th><th>Team</th><th class="n">Pts</th><th class="n">Wins</th><th class="n">Podiums</th><th class="n">Poles</th><th class="n">Fastest laps</th><th class="n">Sprint wins</th><th class="n">Retirements</th><th class="n">Best finish</th></tr></thead><tbody>
  ${st.map((z,i)=>`<tr><td class="n stk0">${i+1}</td><td class="stk1 nonum"><span class="sw" style="background:${tcol(z[0][2])}"></span>${nmSpan(z[0][0])}</td><td style="color:var(--ink-2)">${esc(z[0][2])}</td><td class="n">${z[0][3]}</td>${z.slice(1).map(v=>`<td class="n">${v||"–"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
/* top of the championship page: standings (top ten, scroll for the rest) beside an update panel.
   The panel shows the title race worked out from the results, so it updates itself after every round. */
const GPPTS=[25,18,15,12,10,8,6,4,2,1];
const ordinal=n=>n+(n%100>=11&&n%100<=13?"th":["th","st","nd","rd"][n%10]||"th");
function champTop(st){const L=DRIVERS,lead=L[0],wins=Object.fromEntries(st.map(z=>[z[0][0],z[1]]));
  const rows=L.map((d,i)=>`<li${i<3?` class="p${i+1}"`:""}><span class="ps">${i+1}</span><span class="sw" style="background:${tcol(d[2])}"></span><span class="who"><b>${esc(d[0])}</b><small>${esc(d[2])}</small></span><span class="pt">${d[3]}</span><span class="gp">${i?"−"+(lead[3]-d[3]):(titleDecided("d")?"Champion":"Leader")}</span></li>`).join("");
  const done=RACES.filter(r=>r.res).length;
  return `<div class="ctop"><section class="cst"><div class="sec" style="margin-top:0"><h2>Drivers' standings</h2><span class="lbl">After round ${done} of ${RACES.length}</span></div>
    <div class="cstw"><ol class="cstl" id="cstl">${rows}</ol><div class="cstmore" aria-hidden="true">Scroll for the rest ↓</div></div></section>
    <section class="cup"><div class="sec" style="margin-top:0"><h2>${titleDecided("d")?"World champion":"Title watch"}</h2><span class="lbl">${titleDecided("d")?`${esc(lead[0])} · 2026`:`How ${esc(lead[0].split(" ")[0])} can win it`}</span></div>${titleWatch(wins)}<a class="wi-link" href="/what-if/without-antonelli/" data-go="without-antonelli"><span class="lbl">What if…?</span><b>The 2026 standings without Antonelli</b><i aria-hidden="true">→</i></a></section></div>`;}
function titleWatch(wins){const L=DRIVERS,lead=L[0],first=lead[0].split(" ")[0];
  const left=RACES.filter(r=>!r.res),sprintLeft=left.filter(r=>r.sprint===true).length;
  const maxLeft=left.length*25+sprintLeft*8;
  const lw0=wins[lead[0]]||0,tieOk=d=>(wins[d[0]]||0)+left.length<lw0;
  const rivals=L.slice(1).filter(d=>lead[3]-d[3]<maxLeft||(lead[3]-d[3]===maxLeft&&!tieOk(d)));
  const nm=d=>esc(sur(d[0]));
  if(!left.length||!rivals.length){return `<div class="tw2"><p class="tbig">${esc(lead[0])} is the ${2026} world champion.</p><p>${left.length?`With ${maxLeft} points left, nobody can catch him.`:"The season is over."}</p></div>`;}
  const after=k=>left.slice(k+1).reduce((a,r)=>a+25+(r.sprint===true?8:0),0);
  /* a rival allowed at most `pts` points: where he must finish */
  const posTxt=pts=>pts<1?"outside the points":`${ordinal(GPPTS.findIndex(v=>v<=pts)+1)} or lower`;
  /* a tie on points goes to the driver with more wins: if a rival can't reach the leader's win count, a tie is enough */
  const lw=lw0,slack=d=>tieOk(d)?0:1;
  /* rival allowed at most `a` points in the next race: how to say it */
  const cond=cs=>{if(!cs.length)return "";const join=a=>a.length<3?a.join(" and "):a.slice(0,-1).join(", ")+" and "+a[a.length-1];
    const winOnly=cs.filter(([d,a])=>a>=GPPTS[1]).map(([d])=>nm(d)),by={};
    cs.filter(([d,a])=>a<GPPTS[1]).forEach(([d,a])=>{(by[posTxt(a)]=by[posTxt(a)]||[]).push(nm(d));});
    const parts=[];if(winOnly.length)parts.push(`unless ${winOnly.length<3?winOnly.join(" or "):winOnly.slice(0,-1).join(", ")+" or "+winOnly[winOnly.length-1]} wins`);
    const lim=Object.entries(by).map(([t,ns])=>`${join(ns)} ${ns.length>1?"finish":"finishes"} ${t}`);
    if(lim.length)parts.push(`as long as ${join(lim)}`);return parts.join(", and ");};
  /* next race: one row per group of finishing positions with the same conditions */
  const r0=left[0],need0=after(0),rows0=[];
  for(let k=0;k<=GPPTS.length;k++){const P=GPPTS[k]??0;const conds=rivals.map(d=>[d,P+lead[3]-d[3]-need0-slack(d)]);
    if(conds.some(([d,a])=>a<0))continue;const best=k===0?GPPTS[1]:GPPTS[0];const txt=cond(conds.filter(([d,a])=>a<best));
    const last=rows0[rows0.length-1];if(last&&last.txt===txt&&last.to===k-1)last.to=k;else rows0.push({from:k,to:k,txt});}
  const finTxt=({from,to})=>to===GPPTS.length?(from===0?"Anywhere, even if he doesn't finish":from===to?"Finishes outside the points or retires":`Finishes ${ordinal(from+1)} or lower, or retires`)
    :"Finishes "+(from===0?(to===0?"1st":`${ordinal(to+1)} or higher`):from===to?ordinal(from+1):`${ordinal(from+1)} to ${ordinal(to+1)}`);
  const nextBlock=rows0.length?`<p><b>What ${esc(first)} needs at the ${esc(r0.gp)}</b> (${esc(r0.days||"")}):</p><ul class="tws">${rows0.map(r=>`<li><b>${finTxt(r)}</b> → champion${r.txt?` ${r.txt}`:""}</li>`).join("")}</ul>`
    :`<p>He can't clinch it at the ${esc(r0.gp)}: even a win leaves ${nm(rivals.find(d=>25+lead[3]-d[3]-need0-slack(d)<0)||rivals[0])} with a chance.</p>`;
  /* the races after: lead he needs to hold */
  const allTie=rivals.every(tieOk);
  const later=left.slice(1).map((r,j)=>{const k=j+1,need=after(k),span=left.slice(0,k+1).map(x=>esc(x.short));
    const cs=rivals.map(d=>[d,lead[3]-d[3]-need-slack(d)]).filter(([d,a])=>a<25*(k+1)).sort((x,y)=>x[1]-y[1]).slice(0,2);
    const over=span.length>2?`${span[0]} to ${span[span.length-1]}`:span.join(" and ");
    return `<li><b>${esc(r.short)}</b><span>${need?`A lead of ${allTie?"at least":"more than"} ${need} points after this race`:(allTie?"Level or ahead on points at the finale":"Ahead on points at the finale")}${cs.length?`. From ${over}, ${cs.map(([d,a])=>a>=0?`he can afford to lose up to ${a} point${a===1?"":"s"} to ${nm(d)}`:`he must outscore ${nm(d)} by at least ${-a} point${a===-1?"":"s"}`).join("; ")}`:""}.</span><small>${esc(r.days||"")}</small></li>`;}).join("");
  return `<div class="tw2"><div class="tnums"><div><b>${lead[3]-L[1][3]}</b><span>point lead over ${nm(L[1])}</span></div><div><b>${maxLeft}</b><span>points left · ${left.length} race${left.length>1?"s":""}${sprintLeft?` · ${sprintLeft} sprint${sprintLeft>1?"s":""}`:""}</span></div><div><b>${rivals.length}</b><span>rival${rivals.length>1?"s":""} still in it</span></div></div>
    ${nextBlock}
    <p style="margin-top:12px"><b>If not, at a later race.</b> To be sure of the title after each race, ${esc(first)} needs:</p><ul class="twl">${later}</ul>
    <p class="note2">Counted from today's standings: ${GPPTS[0]} points for a win, ${left.some(r=>r.sprint===true)?"8 for a sprint win, ":""}no fastest-lap point. Still in it: ${rivals.map(d=>`${nm(d)} (−${lead[3]-d[3]})`).join(", ")}. If drivers end level on points, the title goes to the one with more wins: ${esc(sur(lead[0]))} has ${lw}, so ${rivals.filter(tieOk).length===rivals.length?"a tie would go to him":"a tie could go either way"}.</p></div>`;}
/* shared: interpolate a series [[x,y]...] at fractional x */
function interpAt(pts,p){if(p<=pts[0][0])return pts[0][1];for(let i=1;i<pts.length;i++){if(p<=pts[i][0]){const a=pts[i-1],b=pts[i],f=(p-a[0])/((b[0]-a[0])||1);return a[1]+(b[1]-a[1])*f;}}return pts[pts.length-1][1];}
let ANIM_SPEED=1;
function animBar(id,label){return `<div class="animbar"><button class="navbtn" id="${id}-play" aria-label="Animate ${esc(label)}">▶ Animate</button>
  <span class="spd" role="group" aria-label="Animation speed">${[[0.5,"½× slower"],[1,"1×"],[2,"2× faster"]].map(([v,t])=>`<button data-spd="${v}" aria-pressed="${ANIM_SPEED===v}">${t}</button>`).join("")}</span>
  <span class="animcap" id="${id}-cap" aria-live="off"></span></div>`;}
/* attaches progress + animation to a chart whose groups are already drawn */
function attachProgress(el,{n,X,Y,series,caption,spread=0,dur=0,clipId,headLabelsAtEnd=true}){
  const clip=el.querySelector(`#${clipId} rect`), cap=el.querySelector(`#${el.id}-cap`), btn=el.querySelector(`#${el.id}-play`);
  function set(p){
    clip.setAttribute("width",Math.max(0,X(p)+1));
    const heads=series.map(s=>{const last=s.pts[s.pts.length-1][0], first=s.pts[0][0];const pp=Math.min(p,last);const y=Y(interpAt(s.pts,pp));
      return {s,y,ly:y,vis:p>=first,fin:p>=last,x:X(pp)};});
    if(spread){const v=heads.filter(h=>h.vis).sort((a,b)=>a.y-b.y);for(let i=1;i<v.length;i++)if(v[i].ly-v[i-1].ly<spread)v[i].ly=v[i-1].ly+spread;}
    heads.forEach(h=>{const g=h.s.g;const c=g.querySelector(".hd"),t=g.querySelector(".hl"),x=g.querySelector(".rx");
      c.setAttribute("cx",h.x);c.setAttribute("cy",h.y);c.style.display=h.vis?"":"none";
      const showL=h.vis&&(!h.fin||!h.s.ret||!headLabelsAtEnd)&&!(h.fin&&h.s.ret);
      t.setAttribute("x",h.x+7);t.setAttribute("y",h.ly+3.5);t.style.display=showL?"":"none";
      if(x){x.style.display=h.fin&&h.s.ret?"":"none";if(h.fin&&h.s.ret)c.style.display="none";}});
    if(cap)cap.textContent=caption(p);
  }
  set(n);
  if(btn)btn.onclick=()=>{cancelAnimationFrame(el._raf);if(el._playing){el._playing=false;btn.textContent="▶ Animate";set(n);return;}
    el._playing=true;btn.textContent="■ Stop";if(el._hideInsp)el._hideInsp();const D=(dur||Math.max(4000,n*420))*2;let last=null,p=0;
    const step=ts=>{if(!el.isConnected)return;if(last===null)last=ts;p=Math.min(n,p+(ts-last)/D*n*ANIM_SPEED);last=ts;set(p);
      if(p<n&&el._playing)el._raf=requestAnimationFrame(step);else{el._playing=false;btn.textContent="↺ Replay";}};
    set(0);el._raf=requestAnimationFrame(step);};
}
function lineChart(el,series,{h=320,label="pts",rn=null,names=null}={}){
  cancelAnimationFrame(el._raf);el._playing=false;
  if(!series.length){el.innerHTML='<p class="note2" style="margin:0">Pick drivers above to compare.</p>';return;}
  const W=760,H=h,ml=40,mr=84,mt=12,mb=30;const RNx=rn||RN,NM=names||RNx.map(r=>RACES[r-1].short.replace(" (Sepang)",""));const n=RNx.length;
  const max=Math.ceil(Math.max(...series.flatMap(s=>s.vals))/50)*50||50;
  const X=i=>ml+(W-ml-mr)*i/n, Y=v=>mt+(H-mt-mb)*(1-v/max);
  let g="";for(let v=0;v<=max;v+=max>300?100:50)g+=`<line x1="${ml}" x2="${W-mr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--rule)" stroke-width="1"/><text x="${ml-6}" y="${Y(v)+4}" text-anchor="end" font-size="10" fill="var(--ink-3)" font-family="IBM Plex Mono,monospace">${v}</text>`;
  RNx.forEach((r,i)=>{g+=`<text x="${X(i+1)}" y="${H-10}" text-anchor="middle" font-size="10" fill="var(--ink-3)" font-family="IBM Plex Mono,monospace">${r}</text>`;});
  const cid=`${el.id}-clip`;
  const lines=series.map((s,k)=>`<g class="sr" data-k="${k}"><polyline clip-path="url(#${cid})" points="${s.vals.map((v,i)=>X(i)+","+Y(v)).join(" ")}" fill="none" stroke="${s.col}" stroke-width="2" ${s.dash?'stroke-dasharray="5 3"':""} stroke-linejoin="round"/>
    <circle class="hd" r="3.5" fill="${s.col}"/><text class="hl" font-size="10.5" font-weight="600" fill="${s.col}" font-family="IBM Plex Mono,monospace">${esc(s.lab||s.name)}</text></g>`).join("");
  el.innerHTML=animBar(el.id,"points progression")+`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative points by round"><defs><clipPath id="${cid}"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>${g}${lines}<line id="${el.id}-g" x1="0" x2="0" y1="${mt}" y2="${H-mb}" stroke="var(--ink-3)" stroke-dasharray="2 3" opacity="0"/><rect x="${ml}" y="${mt}" width="${W-ml-mr}" height="${H-mt-mb}" fill="transparent" id="${el.id}-hit"/></svg><div class="tip" hidden></div>`;
  const svg=el.querySelector("svg"),tip=el.querySelector(".tip"),gl=el.querySelector(`#${el.id}-g`);
  const groups=[...el.querySelectorAll(".sr")];
  attachProgress(el,{n,X,Y,clipId:cid,spread:11,series:series.map((s,k)=>({g:groups[k],ret:false,pts:s.vals.map((v,i)=>[i,v])})),
    caption:p=>{const i=Math.min(n,Math.max(0,Math.ceil(p-1e-6)));return i===0?"Before round 1":`After R${RNx[i-1]} · ${NM[i-1]}`;}});
  const move=e=>{if(el._playing)return;const b=svg.getBoundingClientRect();const x=(e.clientX-b.left)/b.width*W;let i=Math.round((x-ml)/(W-ml-mr)*n);i=Math.max(1,Math.min(n,i));
    gl.setAttribute("x1",X(i));gl.setAttribute("x2",X(i));gl.setAttribute("opacity","1");
    const rows=series.map(s=>[s.name,s.vals[i],s.col]).sort((a,b)=>b[1]-a[1]);
    tip.innerHTML=`<b>R${RNx[i-1]} ${esc(NM[i-1])}</b>${rows.map(z=>`<div><span style="color:${z[2]}">${esc(z[0])}</span><span>${z[1]}</span></div>`).join("")}`;
    tip.hidden=false;const px=X(i)/W*b.width;tip.style.left=Math.min(px+14,b.width-170)+"px";tip.style.top="44px";};
  svg.addEventListener("pointermove",move);svg.addEventListener("pointerleave",()=>{tip.hidden=true;gl.setAttribute("opacity","0");});
}
function drawCharts(){
  const el=$("#chart"); if(!el) return;
  if(!chartSel) chartSel=new Set(DRIVERS.map(d=>d[0]));
  const seen={};const series=DRIVERS.filter(d=>chartSel.has(d[0])).map(d=>{const dash=seen[d[2]];seen[d[2]]=1;return {name:sur(d[0]),lab:code(d[0]),col:tcol(d[2]),dash,vals:cumulative([d[0]])[0]};});
  $("#chips").innerHTML=`<button data-chipset="all" aria-pressed="false">All drivers</button><button data-chipset="top" aria-pressed="false">Top 6</button><button data-chipset="none" aria-pressed="false">Clear</button>`+DRIVERS.map(d=>`<button data-chip="${esc(d[0])}" aria-pressed="${chartSel.has(d[0])}"><i style="background:${tcol(d[2])}"></i>${code(d[0])}</button>`).join("");
  lineChart(el,series,{h:420});
  const tser=CONSTRUCTORS.slice(0,6).map(c=>{let s=0;return {name:c[0],lab:({"Red Bull Racing":"Red Bull","Racing Bulls":"RB","Haas F1 Team":"Haas","Aston Martin":"Aston"})[c[0]]||c[0],col:tcol(c[0]),vals:[0,...RN.map(r=>s+=teamPtsAt(r,c[0]))]};});
  lineChart($("#tchart"),tser,{h:300});
}

/* ---------- SEASON ARCHIVE: full championship pages 1950–2025 ---------- */
const HCOL={"audi":"#bb0a30","cadillac":"#c8c8c8","red-bull":"#3671c6","mercedes":"#00a19c","ferrari":"#dc0000","mclaren":"#ff8000","williams":"#1868db","renault":"#ffd800","lotus-f1":"#c9a227","force-india":"#f596c8","racing-point":"#f596c8","aston-martin":"#229971","alpine":"#ff5fa2","sauber":"#9b9fa6","alfa-romeo":"#a6192e","kick-sauber":"#52e252","toro-rosso":"#469bff","alphatauri":"#7d9bb8","rb":"#6c98ff","racing-bulls":"#6c98ff","haas":"#b6babd","caterham":"#1f9e57","lotus-racing":"#1f9e57","virgin":"#d62d3a","marussia":"#e2231a","manor":"#e8434b","hrt":"#b5a26a","benetton":"#5fb0e8","jordan":"#c6d300","arrows":"#ff8c1a","bar":"#f0f0f0","jaguar":"#1a8a55","prost":"#2f49c4","minardi":"#b07cc6","toyota":"#ff6f61","honda":"#4caf50","bmw-sauber":"#bcd4f6","super-aguri":"#d94f8b","midland":"#b23a48","spyker":"#ff7f00","brawn":"#c8f000","alfa-romeo-1":"#a6192e","maserati":"#2f5fd0","vanwall":"#1f7a5c","cooper":"#3aa0a0","lotus":"#2f9e5f","brm":"#5b6b2e","brabham":"#2e9bd6","march":"#ff9f40","matra":"#4a7bd8","tyrrell":"#2d5fc0","ligier":"#4f9be8","shadow":"#5a5f6a","surtees":"#c94040","hesketh":"#d9d9d9","wolf":"#c8a048","lola":"#e06666","porsche":"#bfbfbf","gordini":"#3d6fb5","simca-gordini":"#3d6fb5","talbot-lago":"#4766b3","connaught":"#3c8f3c","era":"#6b8e23","alta":"#8a9a5b","hwm":"#4f7f4f","kurtis-kraft":"#c79a3a","toleman":"#5a8fd6","leyton-house":"#3fb7b0","footwork":"#d9d9d9","dallara":"#e05050","larrousse":"#e66aa8","stewart":"#f2f2f2","prost":"#2f49c4","eagle":"#3f62c8","honda":"#4caf50","bugatti":"#2f6fd6","delage":"#3a7fc1","delahaye":"#4c6fa8","cisitalia":"#c9503c"};
const hcol=(id,y)=>id&&id.includes("@")?hcol(id.split("@")[0],y):id==="mclaren"&&y<2017?"#a8b0b8":id==="force-india"&&y<2017?"#ff8f1f":id==="williams"&&y<2014?"#5b8ad6":HCOL[id]||"var(--ink-3)";
const gpShort=n=>n.replace(/ Grand Prix$/,"").replace(/^Grand Prix of /,"");
const RACECC={albert:"AU",shanghai:"CN",suzuka:"JP",miami:"US",montreal:"CA",monaco:"MC",catalunya:"ES",rbring:"AT",silverstone:"GB",spa:"BE",hungaro:"HU",zandvoort:"NL",monza:"IT",madring:"ES",baku:"AZ",sepang:"MY",marina:"SG",cota:"US",mexico:"MX",interlagos:"BR",vegas:"US",lusail:"QA",yas:"AE"};
function seasonModel(y){const A=ARCHDATA[y];if(!A)return null;
  const split=a=>a?a.map(s=>s.split("|")):null;const res=split(A.res),sp=split(A.sp),tm=split(A.tm),gr=split(A.gr);
  return {y,n:A.R.length,R:A.R.map(r=>({r:r[0],gp:r[1],cc:r[2],date:r[3],circuit:r[4],pole:r[5],fl:r[6],win:r[7],wc:r[8],sw:r[9]})),
    D:A.D.map((d,i)=>({name:d[0],abbr:d[1],team:d[2],pts:d[3],pos:d[4],cc:d[5],i})),C:A.C.map(c=>({id:c[0],name:c[1],pts:c[2],pos:c[3],cc:c[4]})),
    res,sp,gr,team:(i,k)=>(tm[i][k]||A.D[i][2]),cum:A.cum,ccum:A.ccum,
    tname:id=>((A.C.find(c=>c[0]===id)||[])[1])||((A.cn||{})[id]||[])[0]||id,tcc:id=>((A.C.find(c=>c[0]===id)||[])[4])||((A.cn||{})[id]||[])[1]};}
const ptsCut=y=>y<1960?5:y<2003?6:y<2010?8:10, spCut=y=>y===2021?3:8;   /* points went to the top 5 until 1959, top 6 1960-2002, top 8 2003-2009 */
function aCell(t,y){if(!t)return {cls:"c-none",txt:""};if(/^\d+$/.test(t)){const p=+t;return {txt:t,cls:p===1?"c-p1":p===2?"c-p2":p===3?"c-p3":p<=ptsCut(y)?"c-pts":"c-fin"};}
  if(t==="Ret"||t==="NC")return {txt:t,cls:"c-ret"};return {txt:t,cls:"c-dns"};}
const spTag=(t,y)=>t?`<small class="spx${/^\d+$/.test(t)&&+t<=spCut(y)?" pts":""}">S${t.replace("Ret","R")}</small>`:"";
const pflag=(cc)=>flagOf(cc);
function gpTableHTML(rows,hasSprint){
  return `<div class="tw"><table class="t gpt"><thead><tr><th class="n">Rd</th><th>Grand Prix</th><th>Date</th><th>Pole position</th><th>Fastest lap</th><th>Winning driver</th><th>Winning constructor</th>${hasSprint?"<th>Sprint winner</th>":""}</tr></thead><tbody>
  ${rows.map(r=>{const who=p=>p&&p.n?`${pflag(p.cc)} ${esc(p.n)}`:'<span style="color:var(--ink-3)">—</span>';
    return `<tr${r.go?` data-go="${r.go}" class="go"`:""}><td class="n">${r.r}</td><td>${pflag(r.cc)} <b>${esc(r.gp)}</b></td><td class="m">${r.date?new Date(r.date+"T12:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"short",timeZone:"UTC"}):""}</td><td>${who(r.pole)}</td><td>${who(r.fl)}</td><td>${r.win&&r.win.n?`<b>${who(r.win)}</b>`:who(r.win)}</td><td>${r.wc&&r.wc.n?`<span class="sw" style="background:${r.wc.col}"></span>${pflag(r.wc.cc)} ${esc(r.wc.n)}`:who(null)}</td>${hasSprint?`<td>${r.sprint?(r.sw&&r.sw.n?`<span class="tag" style="margin:0 6px 0 0;padding:1px 5px;font-size:9.5px">Sprint</span>${who(r.sw)}`:'<span class="tag" style="margin:0;padding:1px 5px;font-size:9.5px">Sprint</span>'):'<span style="color:var(--ink-3)">—</span>'}</td>`:""}</tr>`;}).join("")}
  </tbody></table></div>`;}
function archGpRows(S){const D=S.D,cn={};S.C.forEach(c=>cn[c.id]=c);
  const p=i=>i!=null&&i>=0?{n:D[i].name,cc:D[i].cc}:null;
  return S.R.map(r=>({r:r.r,go:S.y===2026?"detail-"+r.r:null,gp:r.gp,cc:r.cc,date:r.date,pole:p(r.pole),fl:p(r.fl),win:p(r.win),wc:r.wc?{n:S.tname(r.wc),cc:S.tcc(r.wc),col:hcol(r.wc,S.y)}:null,sprint:r.sw!=null,sw:p(r.sw)}));}
function gpRows2026(){return RACES.map(r=>{const S=SEASON[r.r]||{};const nat=n=>{const b=n&&bioOf(n);return b?b.iso2:null;};
  const pq=S.quali&&S.quali[0]?fullName(S.quali[0][2]):null;
  const sw=S.sprint&&S.sprint[0]?fullName(S.sprint[0][2]):(typeof r.sprint==="string"?r.sprint:null);
  const win=r.res?r.res.pod[0][0]:null,team=win?(teamAt(win,r.r)||teamOf(win)):null;
  return {r:r.r,gp:r.gp.replace(" (Sepang)",""),cc:RACECC[r.track],date:r.date,go:r.res?`detail-${r.r}`:(S.quali||S.sprint||S.fp1?`detail-${r.r}`:null),
    pole:pq?{n:pq,cc:nat(pq)}:null,fl:r.res?{n:r.res.fl[0],cc:nat(r.res.fl[0])}:null,win:win?{n:win,cc:nat(win)}:null,
    wc:team?{n:team,cc:(TEAMNAT[team]||[])[0],col:tcol(team)}:null,sprint:!!r.sprint,sw:sw?{n:sw,cc:nat(sw)}:null};});}
const startedAny=(S,d)=>S.R.some((r,k)=>{const t=S.res[d.i][k];return t&&!/^(DNQ|DNPQ|DNS|DNP)$/.test(t);});
function archDriverMatrix(S){const fl=S.R.map(r=>r.fl),po=S.R.map(r=>r.pole);const shown=S.D.filter(d=>startedAny(S,d)),hidden=S.D.length-shown.length;
  const head=S.R.map(r=>`<th title="${esc(r.gp)}">${pflag(r.cc)}<br>${r.r}</th>`).join("");
  const rows=shown.map(d=>`<tr><td class="ps">${esc(d.pos)}</td><td class="nm"><span class="sw" style="background:${hcol(d.team,S.y)}"></span><span class="fn">${esc(d.name)}</span><span class="c3">${esc(d.abbr)}</span></td>${S.R.map((r,k)=>{const c=aCell(S.res[d.i][k],S.y);const s=S.sp?S.sp[d.i][k]:"";
    return `<td class="cell ${c.cls}${po[k]===d.i?" pole":""}${fl[k]===d.i?" flap":""}" title="${esc(gpShort(r.gp))}: ${esc(S.res[d.i][k]||"—")}${s?" · Sprint "+esc(s):""}">${c.txt}${spTag(s,S.y)}</td>`;}).join("")}<td class="tot">${d.pts}</td></tr>`).join("");
  return `<div class="mx"><table class="mxt"><thead><tr><th class="ps">Pos</th><th class="nm" style="text-align:left;padding-left:10px">Driver</th>${head}<th>Pts</th></tr></thead><tbody>${rows}</tbody></table></div>${hidden?`<p class="note2">${hidden} entrant${hidden===1?"":"s"} who did not start a race ${hidden===1?"is":"are"} not shown.</p>`:""}`;}
function archConsMatrix(S){const head=S.R.map(r=>`<th title="${esc(r.gp)}">${pflag(r.cc)}<br>${r.r}</th>`).join("");
  const rows=S.C.map(c=>{const ds=S.D.filter(d=>S.R.some((r,k)=>S.res[d.i][k]&&S.team(d.i,k)===c.id));
    return ds.map((d,j)=>`<tr>${j===0?`<td class="ps" rowspan="${ds.length}">${esc(c.pos)}</td><td class="nm" rowspan="${ds.length}"><span class="sw" style="background:${hcol(c.id,S.y)}"></span>${esc(c.name)}</td>`:""}<td class="nm" style="position:static;min-width:110px;color:var(--ink-2)">${esc(d.name.split(" ").slice(-1)[0])}</td>
      ${S.R.map((r,k)=>{if(S.team(d.i,k)!==c.id||!S.res[d.i][k])return `<td class="cell c-none"></td>`;const x=aCell(S.res[d.i][k],S.y);return `<td class="cell ${x.cls}">${x.txt}${spTag(S.sp?S.sp[d.i][k]:"",S.y)}</td>`;}).join("")}
      ${j===0?`<td class="tot" rowspan="${ds.length}">${c.pts}</td>`:""}</tr>`).join("");}).join("");
  return `<div class="mx"><table class="mxt"><thead><tr><th class="ps">Pos</th><th class="nm" style="text-align:left;padding-left:10px">Constructor</th><th>Driver</th>${head}<th>Pts</th></tr></thead><tbody>${rows}</tbody></table></div>`;}
function archStats(S){const st=S.D.map(d=>{let w=0,pod=0,pol=0,fl=0,sw=0,dnf=0,best=99;S.R.forEach((r,k)=>{const t=S.res[d.i][k];if(/^\d+$/.test(t)){const p=+t;if(p===1)w++;if(p<=3)pod++;best=Math.min(best,p);}else if(t==="Ret")dnf++;
    if(r.pole===d.i)pol++;if(r.fl===d.i)fl++;if(r.sw===d.i)sw++;});return [d,w,pod,pol,fl,sw,dnf,best===99?"–":best];}).filter(z=>z[0].pts>0||z[1]||z[3]);
  const hasS=S.R.some(r=>r.sw!=null);
  return `<div class="tw"><table class="t"><thead><tr><th class="n stk0">Pos</th><th class="stk1">Driver</th><th>Team</th><th class="n">Pts</th><th class="n">Wins</th><th class="n">Podiums</th><th class="n">Poles</th><th class="n">Fastest laps</th>${hasS?'<th class="n">Sprint wins</th>':""}<th class="n">Retirements</th><th class="n">Best finish</th></tr></thead><tbody>
  ${st.map(z=>`<tr><td class="n stk0">${esc(z[0].pos)}</td><td class="stk1"><span class="sw" style="background:${hcol(z[0].team,S.y)}"></span><span class="fn">${esc(z[0].name)}</span><span class="c3">${esc(z[0].abbr)}</span></td><td style="color:var(--ink-2)">${esc(S.tname(z[0].team)||"")}</td><td class="n">${z[0].pts}</td>${[z[1],z[2],z[3],z[4]].concat(hasS?[z[5]]:[]).concat([z[6],z[7]]).map(v=>`<td class="n">${v||"–"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;}
const MATKEY=`<div class="keyrow"><span><i class="c-p1"></i>Winner</span><span><i class="c-p2"></i>2nd</span><span><i class="c-p3"></i>3rd</span><span><i class="c-pts"></i>Points</span><span><i class="c-fin"></i>Finished, no points</span><span><i class="c-ret"></i>Retired / not classified</span><span><i class="c-dns" style="border:1px solid var(--rule-2)"></i>Did not start / disqualified</span><span><b style="text-decoration:underline">Underline</b> pole</span><span><i style="box-shadow:inset 0 -3px 0 var(--purple);background:var(--panel-2)"></i>Fastest lap</span><span><small class="spx pts" style="position:static">S3</small> Sprint result (purple = scored points)</span></div>`;
/* section heading with arrows to the same section of the previous and next season */
const AYEARS=()=>Object.keys(ARCHIVE).map(Number).filter(y=>ARCHV[y]).sort((a,b)=>a-b);
function asec(S,key,title,lbl){const Y=AYEARS(),i=Y.indexOf(S.y),pv=Y[i-1],nx=Y[i+1];
  const a=(y,t,cls)=>y?`<a class="${cls}" href="/archive/${y}/#${key}" data-ajump="${y}:${key}" aria-label="${esc(title)}, ${y}">${t}</a>`:`<span class="${cls} off" aria-hidden="true">${t}</span>`;
  return `<div class="sec" id="as-${key}"><h2>${title}</h2><div class="secbar">${lbl?`<span class="lbl">${lbl}</span>`:""}<span class="ajump" role="group" aria-label="Same table in other seasons">${a(pv,`‹ ${pv||""}`,"pv")}${a(nx,`${nx||""} ›`,"nx")}</span></div></div>`;}
let AJUMP=null;
function ajumpDo(){const k=AJUMP||decodeURIComponent(location.hash.slice(1));if(!k||!/^[a-z]+$/.test(k))return;const el=document.getElementById("as-"+k)||(AJUMP&&document.getElementById("as-gp"));
  if(!el)return;AJUMP=null;requestAnimationFrame(()=>el.scrollIntoView({block:"start"}));if(location.hash!=="#"+k)history.replaceState(null,"",location.pathname+location.search+"#"+k);}
/* team-mate battles: the two drivers with most starts for each team, head to head in the races both started */
function tmCard(o){const bar=(a,b,lo)=>{const A=lo?b:a,B=lo?a:b,t=(A+B)||1;return `<span class="tmbar"><i style="flex:${A/t||0.0001}"></i><i style="flex:${B/t||0.0001}"></i></span>`;};
  const row=(lab,a,b,n,lo)=>`<div class="tmr"><span class="tml">${lab}${n!=null?`<small>${n} counted</small>`:""}</span><b class="${a>b?"win":""}">${fmtN(a)}</b>${bar(a,b)}<b class="${b>a?"win":""}">${fmtN(b)}</b></div>`;
  const pl=o.pa===o.pb?"":o.pa>o.pb?o.a:o.b;
  return `<div class="tmb" style="--tc:${o.col}"><div class="tmh"><b>${esc(o.team)}</b><span>${o.together} race${o.together===1?"":"s"} together</span></div>
    <div class="tmn"><span class="${pl===o.a?"lead":""}">${esc(o.a)}</span><em>vs</em><span class="${pl===o.b?"lead":""}">${esc(o.b)}</span></div>
    ${row(o.ql,o.q[0],o.q[1],o.qn)}${row("Races",o.r[0],o.r[1],o.rn)}${row("Points",o.pa,o.pb)}
    <p class="tmf">${pl?`<b>${esc(pl)}</b> led on points`:"Level on points"}${o.pnote?` · ${o.pnote}`:""}</p>${alsoLine(o.also)}</div>`;}
const alsoLine=a=>{if(!a||!a.length)return "";const L=a.slice(0,3).map(([n,c])=>`${esc(n)} (${c} race${c===1?"":"s"})`),more=a.length-3;
  return `<p class="tmalso"><span>Also drove</span> ${L.join(", ")}${more>0?` + ${more} other${more===1?"":"s"}`:""}</p>`;};
const fmtN=v=>Number.isInteger(v)?String(v):String(+v.toFixed(1));
function archBattles(S){if(!S.gr)return "";const T={};
  S.D.forEach(d=>S.R.forEach((r,k)=>{const t=S.res[d.i][k];if(!t||/^(DNQ|DNPQ|DNP|DNS|EX)$/.test(t))return;const id=S.team(d.i,k);((T[id]=T[id]||{})[d.i]=T[id][d.i]||[]).push(k);}));
  const order=[...S.C.map(c=>c.id),...Object.keys(T).filter(id=>!S.C.some(c=>c.id===id))];
  const cards=[];order.forEach(id=>{const m=T[id];if(!m)return;const all=Object.entries(m).sort((a,b)=>(b[1].length-a[1].length)||(S.D[b[0]].pts-S.D[a[0]].pts)),ds=all.slice(0,2);if(ds.length<2)return;
    const also=all.slice(2).map(([i,k])=>[S.D[+i].name,k.length]);
    const [[ia,ka],[ib,kb]]=ds.map(([i,k])=>[+i,k]),both=ka.filter(k=>kb.includes(k));if(both.length<3)return;
    const g=v=>v==="PL"?99:/^\d+$/.test(v||"")?+v:null;let q=[0,0],qn=0,rr=[0,0],rn=0;
    both.forEach(k=>{const ga=g(S.gr[ia][k]),gb=g(S.gr[ib][k]);if(ga!=null&&gb!=null&&ga!==gb){qn++;q[ga<gb?0:1]++;}
      const fa=S.res[ia][k],fb=S.res[ib][k];if(/^\d+$/.test(fa)&&/^\d+$/.test(fb)){rn++;rr[+fa<+fb?0:1]++;}});
    const A=S.D[ia],B=S.D[ib],moved=[A,B].some(d=>S.R.some((r,k)=>S.res[d.i][k]&&S.team(d.i,k)!==id));
    cards.push({team:S.tname(id)||id,col:hcol(id,S.y),a:A.name,b:B.name,together:both.length,ql:"Grid",q,qn,r:rr,rn,pa:A.pts,pb:B.pts,pnote:moved?"season points, including other teams":"",also});});
  if(!cards.length)return "";
  return asec(S,"battles","Team-mate battles","Who started ahead and finished ahead, in the races both started")+`<div class="tmg">${cards.map(tmCard).join("")}</div>
    <p class="note2">Grid: starting position (a pit-lane start counts as behind). Races: only races both drivers finished. Points: each driver's season total.</p>`;}
function archSections(S){const hasS=S.R.some(r=>r.sw!=null);
  return `${asec(S,"gp","Grands Prix",`${S.n} rounds${hasS?` · ${S.R.filter(r=>r.sw!=null).length} sprints`:""}`)}
  ${gpTableHTML(archGpRows(S),hasS)}
  ${asec(S,"progress","Points progression","Cumulative points after each round · top 10")}
  ${fsbox("fs-aprog",`${S.y} points progression`,`<div class="chart" id="achart"></div>`)}
  ${asec(S,"drivers","Drivers' championship",`Finishing position by round${hasS?" · with sprint":""}`)}
  ${fsbox("fs-admx",`${S.y} drivers' championship`,archDriverMatrix(S))}${MATKEY}
  ${S.C.length?`${asec(S,"constructors","Constructors' championship","Each driver's result for the team")}
  ${fsbox("fs-acmx",`${S.y} constructors' championship`,archConsMatrix(S))}
  ${asec(S,"teams","Team progression","Cumulative constructors' points")}
  ${fsbox("fs-ateam",`${S.y} team progression`,`<div class="chart" id="atchart"></div>`)}`:`<p class="note2">There was no constructors' championship until 1958.</p>`}
  ${archBattles(S)}
  ${asec(S,"stats","Season statistics","Drivers who scored or won")}${archStats(S)}
  <p class="note2">Results data: F1DB (CC BY 4.0)${S.y===2026?" and the 2026 timing data":""}. Pole is the driver who started first on merit; in 2021 sprint weekends that was the sprint winner.</p>`;}
function drawArchCharts(y){const S=seasonModel(y);if(!S)return;const rn=S.R.map(r=>r.r),names=S.R.map(r=>gpShort(r.gp));const seen={};
  const ser=S.D.slice(0,10).map(d=>{const dash=seen[d.team];seen[d.team]=1;return {name:d.name.split(" ").slice(-1)[0],lab:d.abbr,col:hcol(d.team,y),dash,vals:[0,...S.cum[d.i]]};});
  const el=$("#achart");if(el)lineChart(el,ser,{h:420,rn,names});
  const tser=S.C.slice(0,6).map((c,i)=>({name:c.name,lab:c.name.split(" ")[0],col:hcol(c.id,y),vals:[0,...S.ccum[i]]}));
  const te=$("#atchart");if(te&&tser.length)lineChart(te,tser,{h:300,rn,names});}
/* ---------- 2027 SEASON ROUTE: world map with every Grand Prix, animated like a flight route ---------- */
/* Natural Earth projection, same scale and centre as the map in /data/world.json (scale 190, centre 500,280) */
const NE1=(lat,lon)=>{const l=lon*Math.PI/180,p=lat*Math.PI/180,p2=p*p,p4=p2*p2;
  return [500+190*l*(0.8707-0.131979*p2+p4*(-0.013791+p4*(0.003971*p2-0.001529*p4))),280-190*p*(1.007226+p2*(0.015085+p4*(-0.044475+0.028874*p2-0.005916*p4)))];};
const hav=(a,b)=>{const r=Math.PI/180,dl=(b[0]-a[0])*r,dn=(b[1]-a[1])*r,q=Math.sin(dl/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dn/2)**2;return 12742*Math.asin(Math.sqrt(q));};
const MONS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function raceDay(c,y=2027){const m=c[5].split("–").pop().trim().match(/^(\d+)\s*([A-Za-z]{3})?/),mo=MONS.indexOf(m[2]||c[5].trim().slice(-3));
  const d=new Date(Date.UTC(y,mo,+m[1]));return `${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][d.getUTCDay()]} ${d.getUTCDate()} ${MONS[mo]}`;}
/* 2026 race start at the same circuit, local time, as a guide until F1 publishes the 2027 times */
function ref26(g){return g&&g[4]?tfmt(g[4],g[2],{hour:"2-digit",minute:"2-digit"}):null;}
/* full view: on phones the map is taller, so there is room above and below the land for labels */
let RFULL=[-20,10,1040,465],RAR=RFULL[2]/RFULL[3];const RMINW=90;
const rFull=px=>{const f=px<600?[-20,-105,1040,700]:[-20,10,1040,465];const ch=f[3]!==RFULL[3];RFULL=f;RAR=f[2]/f[3];return ch;};
const RREG={world:RFULL,europe:[[35,-12],[57,32]],americas:[[-38,-125],[56,-35]],asia:[[-40,34],[46,150]]};
let WORLD=null,RT=null;
function loadWorld(){if(WORLD)return Promise.resolve(WORLD);return fetch(`/data/world.json?v=${WORLDV}`).then(r=>r.json()).then(j=>WORLD=j);}
function rPts(){return CALGEO2027.map(g=>NE1(g[0],g[1]));}
/* each leg is a quadratic curve bowed to the north, like a flight path on a flat map */
function rLeg(a,b){const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;let nx=-dy/L,ny=dx/L;if(ny>0){nx=-nx;ny=-ny;}const k=Math.min(.22*L,90);return [a,[mx+nx*k,my+ny*k],b,L];}
function routeMapHTML(){const C=CAL2027,G=CALGEO2027,P=rPts();let km=0;for(let i=1;i<G.length;i++)km+=hav(G[i-1],G[i]);
  const legs=P.slice(1).map((b,i)=>rLeg(P[i],b));
  return `<div class="sec"><h2>Season route</h2><span class="lbl">${C.length} races · about ${dist(km,0).replace(/\B(?=(\d{3})+(?!\d))/g,",")} of travel</span></div>
  <div class="rmap" id="rmap">
    <div class="rbar"><div class="rbtns"><button type="button" class="rplay" data-rplay aria-pressed="false">▶ Play route</button><button type="button" data-rreset hidden>■ Stop</button></div>
      <div class="rzoom" role="group" aria-label="Map area">${[["world","World"],["europe","Europe"],["americas","Americas"],["asia","Asia & Middle East"]].map(([k,n])=>`<button type="button" data-rzoom="${k}" aria-pressed="${k==="world"}">${n}</button>`).join("")}</div></div>
    <div class="rwrap"><svg id="rsvg" viewBox="${RFULL.join(" ")}" role="img" aria-label="World map of the ${C.length} Grands Prix of 2027 in calendar order">
      <g id="rland"></g>
      <g>${legs.map(l=>`<path class="rleg" d="M${l[0]}Q${l[1]} ${l[2]}"/>`).join("")}</g>
      <g id="rtrail">${legs.map(()=>`<path class="rtr" d=""/>`).join("")}</g>
      <g id="rleads"></g><g id="rlabels"></g>
      <g id="rpins">${P.map((p,i)=>`<g class="rpin" data-rpin="${i}" transform="translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})"><title>R${C[i][0]} ${esc(C[i][1])} · ${esc(C[i][5])}</title><circle r="7"/><text>${C[i][0]}</text></g>`).join("")}</g>
      <g id="rplane" style="display:none"><path d="M9 0 1-1.6-2.5-7.5H-4.6L-2.6-1.6H-6.4L-8.4-4.3H-9.6L-8.6 0-9.6 4.3H-8.4L-6.4 1.6H-2.6L-4.6 7.5H-2.5L1 1.6Z"/></g>
    </svg><div class="rzbtn" role="group" aria-label="Zoom"><button type="button" data-rz="in" aria-label="Zoom in">+</button><button type="button" data-rz="out" aria-label="Zoom out">−</button></div><div class="rcard hide" id="rcard" aria-live="polite"></div></div>
    <div class="rstops" id="rstops">${C.map((c,i)=>`<button type="button" data-rstop="${i}" aria-pressed="false"><b>${c[0]}</b>${flagOf(c[2])}<span>${esc(c[4])}</span><small>${esc(raceDay(c).replace(/^\w+ /,""))}</small></button>`).join("")}</div>
  </div>
  <p class="note2">Hover or tap a race for its details. Race start times for 2027 haven't been published yet. Where the circuit also raced in 2026, the card shows that year's start time as a guide. Distances are straight-line distances between circuits.</p>`;}
function rCard(i,next,close){const C=CAL2027,G=CALGEO2027,c=C[i],ref=ref26(G[i]);
  return `${close?`<button type="button" class="rx" data-rclose aria-label="Close">×</button>`:""}<span class="lbl">${next?"Next stop · ":""}Round ${c[0]}${c[6]?" · Sprint weekend":""}</span><b class="rgp">${flagOf(c[2])} ${esc(c[1])}</b><span class="rci">${esc(c[3])}, ${esc(c[4])}</span>
  <dl><dt>Weekend</dt><dd>${esc(c[5])} 2027</dd><dt>Race day</dt><dd>${raceDay(c)} 2027</dd><dt>Race start</dt><dd>TBC${ref?` <small>· 2026: ${ref} local</small>`:G[i][3]?"":` <small>· no 2026 race here</small>`}</dd>${i?`<dt>From ${esc(C[i-1][4])}</dt><dd>${dist(hav(G[i-1],G[i]),0).replace(/\B(?=(\d{3})+(?!\d))/g,",")}</dd>`:`<dt>Season</dt><dd>Opening round</dd>`}</dl>`;}
function rBox(pts,pad=70,minw=300){const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);let x0=Math.min(...xs)-pad,x1=Math.max(...xs)+pad,y0=Math.min(...ys)-pad,y1=Math.max(...ys)+pad;
  let w=Math.max(x1-x0,minw),h=Math.max(y1-y0,w/RAR);w=Math.max(w,h*RAR);const cx=(x0+x1)/2,cy=(y0+y1)/2;w=Math.min(w,RFULL[2]);h=w/RAR;
  const x=Math.max(RFULL[0],Math.min(RFULL[0]+RFULL[2]-w,cx-w/2)),y=Math.max(RFULL[1],Math.min(RFULL[1]+RFULL[3]-h,cy-h/2));return [x,y,w,h];}
/* label every race beside its pin; where there's no room, the label moves into free space with a dotted pointer back to the pin */
function rLayout(R){const svg=R.svg,gl=$("#rlabels"),gd=$("#rleads");gl.innerHTML="";gd.innerHTML="";if(R.phase!=="idle")return;
  const C=CAL2027,P=R.P,vb=R.vb,px=svg.getBoundingClientRect().width||1000,u=vb[2]/px,small=px<600,fs=(small?8.5:10.5)*u,h=fs*1.6,rr=(small?7:8.5)*u,gap=2*u,m=3*u;
  const inV=p=>p[0]>vb[0]+m&&p[0]<vb[0]+vb[2]-m&&p[1]>vb[1]+m&&p[1]<vb[1]+vb[3]-m;
  const it=P.map((p,i)=>({i,p})).filter(o=>inV(o.p));
  it.forEach(o=>{const g=document.createElementNS("http://www.w3.org/2000/svg","g");g.setAttribute("class","rlab");g.dataset.rpin=o.i;
    g.innerHTML=`<rect rx="${(2*u).toFixed(2)}"/><text font-size="${fs.toFixed(2)}"><tspan class="c">${esc(C[o.i][4])}</tspan>${small?"":`<tspan class="d" dx="${(4*u).toFixed(2)}">${esc(raceDay(C[o.i]).replace(/^\w+ /,""))}</tspan>`}</text>`;gl.appendChild(g);
    o.g=g;o.w=g.querySelector("text").getComputedTextLength()+8*u;});
  const pinB=P.filter(inV).map(p=>[p[0]-rr-gap,p[1]-rr-gap,p[0]+rr+gap,p[1]+rr+gap]),boxes=[],leads=[];
  /* keep labels out from under the zoom buttons */
  {const zb=$(".rzbtn"),sb=svg.getBoundingClientRect();if(zb&&!zb.hidden){const q=zb.getBoundingClientRect(),k=vb[2]/sb.width;pinB.push([vb[0]+(q.left-sb.left)*k-gap,vb[1]+(q.top-sb.top)*k-gap,vb[0]+(q.right-sb.left)*k+gap,vb[1]+(q.bottom-sb.top)*k+gap]);}}
  const ov=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
  const segBox=(a,b,x)=>{/* does segment a-b cross box x? (sampled, good enough at this scale) */for(let t=.08;t<.96;t+=.06){const q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];if(q[0]>x[0]&&q[0]<x[2]&&q[1]>x[1]&&q[1]<x[3])return true;}return false;};
  const near=o=>it.filter(q=>q!==o&&Math.hypot(q.p[0]-o.p[0],q.p[1]-o.p[1])<60*u);
  it.forEach(o=>{o.nb=near(o);});
  it.sort((a,b)=>b.nb.length-a.nb.length);
  for(const o of it){const [x,y]=o.p,w=o.w;let best=null;
    const ok=(bx,lead,loose)=>{if(bx[0]<vb[0]+m||bx[2]>vb[0]+vb[2]-m||bx[1]<vb[1]+m||bx[3]>vb[1]+vb[3]-m)return false;
      for(const q of boxes)if(ov(bx,[q[0]-gap,q[1]-gap,q[2]+gap,q[3]+gap]))return false;for(const q of pinB)if(ov(bx,q))return false;
      if(loose)return true;for(const l of leads)if(segBox(l[0],l[1],bx))return false;
      if(lead){for(const q of boxes)if(segBox(lead[0],lead[1],q))return false;for(const q of pinB){const c=[(q[0]+q[2])/2,(q[1]+q[3])/2];if(Math.hypot(c[0]-x,c[1]-y)>1&&segBox(lead[0],lead[1],q))return false;}}return true;};
    const adj=[[rr+3*u,-h/2],[-rr-3*u-w,-h/2],[-w/2,-rr-3*u-h],[-w/2,rr+3*u],[rr,-rr-h],[rr,rr],[-rr-w,-rr-h],[-rr-w,rr]];
    for(const [dx,dy] of adj){const bx=[x+dx,y+dy,x+dx+w,y+dy+h];if(ok(bx,null)){best={bx};break;}}
    if(!best){/* push away from the cluster */let ax=0,ay=0;o.nb.forEach(q=>{ax+=x-q.p[0];ay+=y-q.p[1];});const a0=(ax||ay)?Math.atan2(ay,ax):-Math.PI/2;
      const angs=[];for(let k=0;k<32;k++){const a=k*Math.PI/16;let d=Math.abs(((a-a0+3*Math.PI)%(2*Math.PI))-Math.PI);angs.push([d,a]);}angs.sort((p,q)=>p[0]-q[0]);
      /* first pass keeps pointer lines clear of other labels; if that finds nothing, any free spot will do */
      for(const loose of [false,true]){search:for(let R2=rr+16*u;R2<vb[2]*.6;R2+=6*u)for(const [,a] of angs){const cx=x+R2*Math.cos(a),cy=y+R2*Math.sin(a),bx=[cx-w/2,cy-h/2,cx+w/2,cy+h/2];
        const e=[Math.max(bx[0],Math.min(x,bx[2])),Math.max(bx[1],Math.min(y,bx[3]))],L=Math.hypot(e[0]-x,e[1]-y)||1,st=[x+(e[0]-x)/L*rr,y+(e[1]-y)/L*rr],lead=[st,e];
        if(ok(bx,lead,loose)){best={bx,lead};break search;}}if(best)break;}}
    if(!best){o.g.remove();continue;}
    const [x0,y0]=best.bx;o.g.setAttribute("transform",`translate(${x0.toFixed(2)} ${y0.toFixed(2)})`);const r=o.g.querySelector("rect");r.setAttribute("width",w.toFixed(2));r.setAttribute("height",h.toFixed(2));
    const t=o.g.querySelector("text");t.setAttribute("x",(4*u).toFixed(2));t.setAttribute("y",(h/2).toFixed(2));
    boxes.push(best.bx);if(best.lead){leads.push(best.lead);const l=document.createElementNS("http://www.w3.org/2000/svg","line");l.setAttribute("class","rlead");l.dataset.rlead=o.i;
      [["x1",best.lead[0][0]],["y1",best.lead[0][1]],["x2",best.lead[1][0]],["y2",best.lead[1][1]]].forEach(([k,v])=>l.setAttribute(k,v.toFixed(2)));gd.appendChild(l);}}
  R.hl();}
function initRoute(){const svg=$("#rsvg");if(!svg)return;const P=rPts(),N=P.length,legs=P.slice(1).map((b,i)=>rLeg(P[i],b));
  const calm=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(RT&&RT.raf)cancelAnimationFrame(RT.raf);
  rFull(svg.getBoundingClientRect().width||1000);svg.style.aspectRatio=`${RFULL[2]}/${RFULL[3]}`;svg.setAttribute("viewBox",RFULL.join(" "));
  const R=RT={svg,P,N,legs,i:-1,leg:-1,t:0,phase:"idle",playing:false,vb:RFULL.slice(),tg:RFULL.slice(),raf:0,last:0,wait:0,calm,laid:false,hov:null,pin:null};
  loadWorld().then(w=>{if(svg.isConnected)$("#rland").innerHTML=`<path class="rland" d="${w.land}"/><path class="rbord" d="${w.borders}"/>`;}).catch(()=>{});
  const trs=[...svg.querySelectorAll(".rtr")],pins=[...svg.querySelectorAll(".rpin")],plane=$("#rplane"),card=$("#rcard"),stops=[...document.querySelectorAll("#rstops button")];
  const ez=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2,lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const stripTo=i=>{const rs=$("#rstops"),b=stops[i];if(rs&&b)rs.scrollLeft=Math.max(0,b.offsetLeft-rs.offsetLeft-(rs.clientWidth-b.offsetWidth)/2);};
  /* highlight: the race being flown to, else the hovered or clicked one */
  R.hl=()=>{const on=R.phase==="idle"?(R.hov??R.pin):R.i;pins.forEach((p,k)=>p.classList.toggle("on",k===on));
    svg.querySelectorAll(".rlab").forEach(g=>g.classList.toggle("on",+g.dataset.rpin===on));svg.querySelectorAll(".rlead").forEach(l=>l.classList.toggle("on",+l.dataset.rlead===on));
    stops.forEach((b,k)=>b.setAttribute("aria-pressed",String(k===on)));};
  /* static map: the card shows while hovering a race, or stays after a click/tap */
  R.cardFor=()=>{if(R.phase!=="idle")return;const i=R.hov??R.pin;if(i==null){card.classList.add("hide");card.innerHTML="";}else{card.innerHTML=rCard(i,false,R.pin===i&&R.hov==null);card.classList.remove("hide");}R.hl();};
  R.hover=i=>{if(R.phase!=="idle"||R.hov===i)return;R.hov=i;R.cardFor();};
  R.unhover=()=>{if(R.hov==null)return;R.hov=null;R.cardFor();};
  R.pick=i=>{if(R.phase!=="idle")R.reset();R.pin=R.pin===i&&R.hov==null?null:i;R.hov=null;R.cardFor();if(R.pin!=null){stripTo(i);R.show(i);}};
  R.unpick=()=>{R.pin=null;R.hov=null;R.cardFor();};
  R.select=(i,next)=>{R.i=i;card.innerHTML=rCard(i,next);card.classList.remove("hide");R.hl();stripTo(i);svg.appendChild($("#rpins"));svg.appendChild(plane);};
  R.trails=()=>{trs.forEach((el,k)=>{const l=legs[k];if(R.phase==="idle"){el.setAttribute("d","");return;}if(k<R.leg||(R.phase!=="fly"&&k<R.i)){el.setAttribute("d",`M${l[0]}Q${l[1]} ${l[2]}`);}else if(k===R.leg&&R.phase==="fly"){const t=ez(R.t),a=lerp(l[0],l[1],t),b=lerp(l[1],l[2],t),c=lerp(a,b,t);el.setAttribute("d",`M${l[0]}Q${a} ${c}`);}else el.setAttribute("d","");});
    pins.forEach((p,k)=>p.classList.toggle("seen",R.phase!=="idle"&&k<R.i));};
  R.setBtn=()=>{const zb=$(".rzbtn");if(zb){zb.hidden=R.phase!=="idle";const w=R.tg[2];zb.querySelector('[data-rz="in"]').disabled=w<=RMINW+.5;zb.querySelector('[data-rz="out"]').disabled=w>=RFULL[2]-.5;}
    svg.classList.toggle("zoomed",R.phase==="idle"&&R.tg[2]<RFULL[2]-.5);const b=$("[data-rplay]"),st=$("[data-rreset]");if(b){b.textContent=R.playing?"❚❚ Pause":R.phase==="idle"?"▶ Play route":"▶ Resume";b.setAttribute("aria-pressed",String(R.playing));}if(st)st.hidden=R.phase==="idle";};
  R.zoom=k=>{const z=RREG[k];R.tg=k==="world"?RFULL.slice():rBox([NE1(z[0][0],z[0][1]),NE1(z[1][0],z[1][1])],10,150);R.laid=false;document.querySelectorAll("[data-rzoom]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.rzoom===k)));R.setBtn();R.kick();};
  /* free zoom (buttons, pinch, trackpad pinch) around a point in map units; keeps that point where it is on screen */
  const clampV=(x,y,w)=>{w=Math.max(RMINW,Math.min(RFULL[2],w));const h=w/RAR;return [Math.max(RFULL[0],Math.min(RFULL[0]+RFULL[2]-w,x)),Math.max(RFULL[1],Math.min(RFULL[1]+RFULL[3]-h,y)),w,h];};
  const toMap=(cx,cy,v=R.vb)=>{const b=svg.getBoundingClientRect();return [v[0]+(cx-b.left)/b.width*v[2],v[1]+(cy-b.top)/b.height*v[3],(cx-b.left)/b.width,(cy-b.top)/b.height];};
  const manual=()=>{document.querySelectorAll("[data-rzoom]").forEach(b=>b.setAttribute("aria-pressed","false"));R.laid=false;R.setBtn();};
  R.zoomBy=(f,cx,cy,now)=>{if(R.phase!=="idle")return;const v=R.tg,b=svg.getBoundingClientRect();if(cx==null){cx=b.left+b.width/2;cy=b.top+b.height/2;}
    const [mx,my,fx,fy]=toMap(cx,cy,v),w=Math.max(RMINW,Math.min(RFULL[2],v[2]*f));R.tg=clampV(mx-fx*w,my-fy*w/RAR,w);if(now)R.vb=R.tg.slice();manual();R.kick();};
  const startLeg=i=>{R.leg=i;R.t=0;R.phase="fly";R.dur=R.calm?1:Math.max(900,Math.min(2600,700+legs[i][3]*3.2));R.tg=rBox([P[i],P[i+1]]);card.innerHTML=rCard(i+1,true);plane.style.display="";};
  const arrive=j=>{R.phase="dwell";R.wait=R.calm?700:900;R.select(j);if(j<N-1)R.tg=rBox([P[j],P[j+1]]);};
  R.play=()=>{if(R.phase==="idle"){R.pin=null;R.hov=null;$("#rlabels").innerHTML="";$("#rleads").innerHTML="";R.leg=-1;R.phase="dwell";R.wait=700;R.select(0);R.tg=rBox([P[0],P[1]]);document.querySelectorAll("[data-rzoom]").forEach(b=>b.setAttribute("aria-pressed","false"));}R.playing=true;R.setBtn();R.kick();};
  /* bring a stop into view (keeps the zoom level) */
  R.show=i=>{const p=P[i],v=R.tg;if(p[0]>v[0]+v[2]*.08&&p[0]<v[0]+v[2]*.92&&p[1]>v[1]+v[3]*.08&&p[1]<v[1]+v[3]*.92)return;const w=v[2],h=v[3];
    R.tg=[Math.max(RFULL[0],Math.min(RFULL[0]+RFULL[2]-w,p[0]-w/2)),Math.max(RFULL[1],Math.min(RFULL[1]+RFULL[3]-h,p[1]-h/2)),w,h];R.laid=false;R.setBtn();document.querySelectorAll("[data-rzoom]").forEach(b=>b.setAttribute("aria-pressed","false"));R.kick();};
  R.pause=()=>{R.playing=false;R.setBtn();};
  /* back to the still map with every race labelled */
  R.reset=()=>{R.playing=false;R.phase="idle";R.leg=-1;R.i=-1;plane.style.display="none";R.trails();R.laid=false;R.setBtn();R.cardFor();R.zoom("world");};
  R.kick=()=>{if(!R.raf){R.last=performance.now();R.raf=requestAnimationFrame(tick);}};
  const tick=ts=>{R.raf=0;if(!svg.isConnected)return;const dt=Math.min(64,ts-R.last);R.last=ts;
    if(R.playing){if(R.phase==="fly"){R.t+=dt/R.dur;if(R.t>=1){R.t=1;R.leg=-1;arrive(R.i+1);plane.style.display="none";}}
      else if(R.phase==="dwell"){R.wait-=dt;if(R.wait<=0){if(R.i>=N-1){R.playing=false;R.phase="done";R.tg=RFULL.slice();R.setBtn();setTimeout(()=>{if(R.phase==="done"&&svg.isConnected)R.reset();},1800);}else startLeg(R.i);}}}
    if(R.phase==="fly"){const l=legs[R.leg],t=ez(R.t),a=lerp(l[0],l[1],t),b=lerp(l[1],l[2],t),c=lerp(a,b,t),ang=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
      plane.setAttribute("transform",`translate(${c[0].toFixed(2)} ${c[1].toFixed(2)}) rotate(${ang.toFixed(1)}) scale(${(R.vb[2]/Math.max(300,svg.getBoundingClientRect().width)*1.25).toFixed(3)})`);}
    R.trails();
    const f=R.calm?1:1-Math.exp(-dt/320);let moving=false;const eps=Math.max(.05,R.vb[2]*.002);R.vb=R.vb.map((v,k)=>{const d=R.tg[k]-v;if(Math.abs(d)>eps)moving=true;return Math.abs(d)>eps?v+d*f:R.tg[k];});
    svg.setAttribute("viewBox",R.vb.map(v=>v.toFixed(2)).join(" "));
    const px=svg.getBoundingClientRect().width||1000,u=R.vb[2]/px,rr=(px<600?7:8.5)*u;
    pins.forEach(p=>{const c=p.firstElementChild.nextElementSibling,t=c.nextElementSibling;c.setAttribute("r",rr.toFixed(2));t.setAttribute("font-size",(rr*1.15).toFixed(2));});
    if(R.phase==="idle"){if(moving){if(R.laid||$("#rlabels").firstChild){$("#rlabels").innerHTML="";$("#rleads").innerHTML="";}R.laid=false;}else if(!R.laid&&!R.gest){R.laid=true;rLayout(R);}}
    if(R.playing||moving)R.raf=requestAnimationFrame(tick);};
  /* hover a pin or label (mouse); taps go through the click handler */
  svg.addEventListener("pointerover",e=>{if(e.pointerType!=="mouse")return;const g=e.target.closest("[data-rpin]");if(g)R.hover(+g.dataset.rpin);else R.unhover();});
  svg.addEventListener("pointerleave",()=>R.unhover());
  /* touch: pinch to zoom; drag to move the map once zoomed in (mouse can drag too). Only on the still map. */
  const pts=new Map();let g0=null,drag=null,endT=0;
  const gestEnd=()=>{clearTimeout(endT);endT=setTimeout(()=>{R.gest=false;R.laid=false;R.kick();},120);};
  svg.addEventListener("pointerdown",e=>{if(R.phase!=="idle"||(e.pointerType==="mouse"&&e.button!==0))return;pts.set(e.pointerId,[e.clientX,e.clientY]);
    if(pts.size===2){const [a,b]=[...pts.values()];g0={d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,v:R.vb.slice(),m:toMap((a[0]+b[0])/2,(a[1]+b[1])/2)};drag=null;R.gest=true;svg.setPointerCapture&&[...pts.keys()].forEach(id=>{try{svg.setPointerCapture(id)}catch(err){}});}
    else if(pts.size===1&&(R.tg[2]<RFULL[2]-.5||e.pointerType==="mouse")){drag={x:e.clientX,y:e.clientY,v:R.vb.slice(),moved:false,id:e.pointerId};}});
  svg.addEventListener("pointermove",e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,[e.clientX,e.clientY]);
    if(g0&&pts.size>=2){const [a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1])||1,bx=svg.getBoundingClientRect(),w=Math.max(RMINW,Math.min(RFULL[2],g0.v[2]*g0.d/d)),
        mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;R.vb=R.tg=clampV(g0.m[0]-(mx-bx.left)/bx.width*w,g0.m[1]-(my-bx.top)/bx.height*w/RAR,w);
      if(!R.cleared){$("#rlabels").innerHTML="";$("#rleads").innerHTML="";R.cleared=true;}manual();R.kick();e.preventDefault();return;}
    if(drag&&drag.id===e.pointerId){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<5)return;
      if(!drag.moved){drag.moved=true;R.gest=true;try{svg.setPointerCapture(e.pointerId)}catch(err){}svg.classList.add("dragging");}
      const bx=svg.getBoundingClientRect(),u=drag.v[2]/bx.width;R.vb=R.tg=clampV(drag.v[0]-dx*u,drag.v[1]-dy*u,drag.v[2]);
      if(!R.cleared){$("#rlabels").innerHTML="";$("#rleads").innerHTML="";R.cleared=true;}manual();R.kick();e.preventDefault();}});
  const up=e=>{if(!pts.has(e.pointerId))return;pts.delete(e.pointerId);if(pts.size<2)g0=null;
    if(drag&&drag.id===e.pointerId){if(drag.moved){R.dragged=true;setTimeout(()=>R.dragged=false,0);}drag=null;svg.classList.remove("dragging");}
    if(!pts.size&&R.gest){R.cleared=false;gestEnd();}};
  ["pointerup","pointercancel"].forEach(t=>svg.addEventListener(t,up));
  /* a drag shouldn't also count as a click on a pin */
  svg.addEventListener("click",e=>{if(R.dragged){e.stopPropagation();e.preventDefault();R.dragged=false;}},true);
  /* trackpad pinch (ctrl + wheel); a plain mouse wheel still scrolls the page */
  svg.addEventListener("wheel",e=>{if(!e.ctrlKey||R.phase!=="idle")return;e.preventDefault();R.gest=true;R.zoomBy(Math.exp(e.deltaY*.01),e.clientX,e.clientY,true);gestEnd();},{passive:false});
  R.setBtn();R.cardFor();R.kick();
  let rz=0;window.addEventListener("resize",()=>{clearTimeout(rz);rz=setTimeout(()=>{if(svg.isConnected){if(rFull(svg.getBoundingClientRect().width||1000)){svg.style.aspectRatio=`${RFULL[2]}/${RFULL[3]}`;if(R.phase==="idle"){R.vb=RFULL.slice();R.tg=RFULL.slice();}}R.laid=false;R.kick();}},150);},{passive:true});}
/* 2027 launch season: team launches (LAUNCH2027.teams: [team, car, date, place, what, sources]), F1's own event and testing */
function launchItems(){const L=typeof LAUNCH2027!=="undefined"?LAUNCH2027:{teams:[],events:[]},T=typeof TEST2027!=="undefined"?TEST2027:null;
  const it=[...L.teams.filter(t=>t[2]).map(t=>({d:t[2],team:t[0],car:t[1],place:t[3],what:t[4],src:t[5]})),...(L.events||[]).map(e=>({d:e[0],ev:e[1],what:e[2],src:e[3]}))];
  if(T)it.push({d:T[2],d2:T[3],ev:"Pre-season testing",what:`Four days of running for all 11 teams in ${T[1]}`,src:[]});
  return it.sort((a,b)=>a.d.localeCompare(b.d));}
const daysTo=d=>Math.ceil((Date.parse(d+"T00:00:00Z")-Date.now())/864e5);
function nextLaunch(){return launchItems().find(i=>i.team&&daysTo(i.d)>=0);}
function launchSection(){const L=typeof LAUNCH2027!=="undefined"?LAUNCH2027:null;if(!L)return "";const it=launchItems(),done=new Set(L.teams.filter(t=>t[2]).map(t=>t[0]));
  const tbc=ENTRIES2027.map(e=>e[0]).filter(t=>!done.has(t));
  const when=i=>{const n=daysTo(i.d),n2=i.d2?daysTo(i.d2):n;return n>1?`in ${n} days`:n===1?"tomorrow":n===0||(n<0&&n2>=0)?"today":"done";};
  const row=i=>{const dt=new Date(i.d+"T12:00:00Z"),w=when(i);
    return `<li class="lch${i.team?"":" ev"}${w==="done"?" past":""}" style="--tc:${i.team?tcol(i.team):"var(--ink-3)"}">
      <div class="lchd"><b>${dt.getUTCDate()}${i.d2?`–${+i.d2.slice(8)}`:""}</b><span>${fmt(i.d,{month:"short"})} · ${fmt(i.d,{weekday:"short"})}</span></div>
      <div class="lchb"><div class="lcht">${i.team?`<b>${esc(i.team)}</b>${i.car?` <span class="car">${esc(i.car)}</span>`:""}`:`<b>${esc(i.ev)}</b>`}${i.place?` <span class="pl">· ${esc(i.place)}</span>`:""}</div>
        <p>${esc(i.what)}</p>${i.src&&i.src.length?`<div class="hls">Sources: ${i.src.map(([n,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(" · ")}</div>`:""}</div>
      <span class="lchw${w==="today"?" now":""}">${w}</span></li>`;};
  return `<div class="sec" id="as-launches"><h2>Launch season</h2><span class="lbl">${done.size} of ${ENTRIES2027.length} teams have announced a date</span></div>
  <ol class="lchs">${it.map(row).join("")}</ol>
  ${tbc.length?`<div class="lchtbc"><span class="lbl">Date to be announced</span>${tbc.map(t=>`<span class="tbc" style="--tc:${tcol(t)}">${esc(t)}</span>`).join("")}</div>`:""}
  <p class="note2">Only dates the teams or Formula 1 have announced. A team may show its livery and its car on different days.</p>`;}
function view2027(){const C=CAL2027;
  return `<div class="arch" style="grid-template-columns:minmax(0,1fr)"><div class="txt"><span class="lbl">Season 2027</span><h2 class="h1" style="font-size:clamp(56px,10vw,120px)">2027</h2>
    <p style="font-size:19px;color:var(--ink)"><b>Calendar.</b> The 2027 calendar is confirmed: ${C.length} Grands Prix, ${C.filter(c=>c[6]).length} with a sprint, starting in Bahrain on 14 March and ending in Abu Dhabi on 12 December. Portugal and Türkiye return to the calendar. Pre-season testing runs in Bahrain from 24 to 27 February. Race start times are confirmed, shown in track time and in yours.</p></div></div>
  ${launchSection()}
  ${routeMapHTML()}
  <div class="sec"><h2>2027 calendar</h2><div class="secbar"><span class="lbl">Provisional · subject to change</span>${(()=>{const f=(m,t)=>`/downloads/track-almanac-2027-calendar${m?"-track-maps":""}-${t}.pdf`,l=(m,t,n)=>`<a href="${f(m,t)}" download>${n}</a>`;
    return `<details class="dlmenu"><summary>Download PDF <i aria-hidden="true">▾</i></summary><div class="dlpop"><span class="lbl">Printable A4</span>
    <div class="dlopts"><div><b>With track maps</b><span>2 pages</span>${l(1,"dark","Dark")}${l(1,"light","Light")}</div>
    <div><b>Table only</b><span>1 page</span>${l(0,"dark","Dark")}${l(0,"light","Light")}</div></div></div></details>`;})()}</div></div>
  <div class="tw"><table class="t gpt"><thead><tr><th class="n">Rd</th><th>Grand Prix</th><th>Circuit</th><th>Location</th><th>Weekend</th><th>Race day</th><th>Race start</th><th>Format</th></tr></thead><tbody>
  ${C.map((c,i)=>`<tr><td class="n">${c[0]}</td><td>${flagOf(c[2])} <b>${esc(c[1])}</b></td><td>${esc(c[3])}</td><td style="color:var(--ink-2)">${esc(c[4])}</td><td class="m">${esc(c[5])}</td><td class="m">${raceDay(c)}</td><td class="m rst">${c[7]?(()=>{const tz=(typeof CALGEO2027!=="undefined"&&CALGEO2027[i]||[])[2],o={hour:"2-digit",minute:"2-digit"},tr=tfmt(c[7],tz,o),me=tfmt(c[7],null,o),dd=tfmt(c[7],null,{weekday:"short"})!==tfmt(c[7],tz,{weekday:"short"});return `${tr} <small>track</small><br><span title="Your time zone">${me}${dd?` ${tfmt(c[7],null,{weekday:"short"})}`:""} <small>you</small></span>`;})():"—"}</td><td>${c[6]?'<span class="tag sig" style="margin:0">Sprint</span>':'<span style="color:var(--ink-3)">Standard</span>'}</td></tr>`).join("")}</tbody></table></div>
  <div class="sec"><h2>Confirmed line-ups</h2><span class="lbl">${ENTRIES2027.every(e=>e[1].every(x=>x))?"All seats confirmed":"As announced so far"}</span></div>
  <div class="tw"><table class="t" style="min-width:0"><thead><tr><th>Team</th><th>Drivers</th></tr></thead><tbody>${ENTRIES2027.map(e=>`<tr><td><span class="sw" style="background:${tcol(e[0])}"></span>${esc(e[0])}</td><td>${e[1].map(x=>x?esc(x):'<span style="color:var(--ink-3)">TBC</span>').join(" · ")}</td></tr>`).join("")}</tbody></table></div>
  <p class="note2">Sources: Formula 1 calendar announcement (16 September 2026), RaceFans and Wikipedia. Full race weekends, results and standings will appear here once the season starts.</p>`;}

/* ---------- ARCHIVE ---------- */
/* year rail: keep the selected year in the middle; slides from where the rail was before the page re-rendered */
function centreDecs(){const d=$(".decs"),b=d&&d.querySelector('[aria-pressed="true"]');if(!b||d.scrollWidth<=d.clientWidth)return;
  d.scrollLeft=Math.max(0,d.scrollLeft+b.getBoundingClientRect().left-d.getBoundingClientRect().left-(d.clientWidth-b.offsetWidth)/2);}
function centreYrail(prevX){centreDecs();const rail=$(".yrail"),on=rail&&rail.querySelector('[aria-pressed="true"]');if(!on)return;
  const rb=rail.getBoundingClientRect(),ob=on.getBoundingClientRect();
  const x=Math.max(0,Math.min(rail.scrollWidth-rail.clientWidth,rail.scrollLeft+(ob.left-rb.left)-(rail.clientWidth-ob.width)/2-rail.clientLeft));
  const calm=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(prevX==null||calm){rail.scrollLeft=x;return;}rail.scrollLeft=prevX;requestAnimationFrame(()=>rail.scrollTo({left:x,behavior:"smooth"}));}
/* archive seasons are separate files (/data/archive/<year>.json), loaded when a season page opens */
const SEASONLOAD={};
function loadSeason(y){if(ARCHDATA[y])return Promise.resolve();if(!SEASONLOAD[y])SEASONLOAD[y]=fetch(`/data/archive/${y}.json?v=${ARCHV[y]}`).then(r=>{if(!r.ok)throw new Error(r.status);return r.json();}).then(j=>{ARCHDATA[y]=j;}).catch(e=>{delete SEASONLOAD[y];const n=$(".arch .note2");if(n)n.textContent="The results could not be loaded. Check your connection and reload the page.";});return SEASONLOAD[y];}
/* year rail with decade shortcuts above it; the decade buttons only scroll the rail */
const DECADES=(()=>{const top=Math.max(...Object.keys(ARCHIVE).map(Number)),d=[[top,2020]];for(let y=2019;y>=1950;y-=10)d.push([y,y-9]);d.push(["1946-1949","1949–1946"]);return d;})();
const decOf=y=>y==="1946-1949"?"1946-1949":String(y>=2020?DECADES[0][0]:y-y%10+9);
function yearRail(sel){const ys=Object.keys(ARCHIVE).map(Number).sort((a,b)=>b-a),on=decOf(sel);
  return `<div class="decs" role="group" aria-label="Jump to decade">${DECADES.map(([a,b])=>`<button type="button" data-dec="${a}" aria-pressed="${String(a)===on}">${typeof b==="string"?b:a+"–"+b}</button>`).join("")}</div>`+
  `<div class="yrail" role="group" aria-label="Season">${ys.map(y=>`<a href="${H("archive-"+y)}" data-year="${y}" aria-pressed="${y===sel}">${y}${y===2027?'<small>Calendar</small>':""}</a>`).join("")}<a href="${H("archive-1946-1949")}" data-year="1946-1949" class="pw" aria-pressed="${sel==="1946-1949"}">1946–49<small>Pre-1950</small></a></div>`;}
function scrollDecade(a){const rail=$(".yrail"),t=rail&&rail.querySelector(`[data-year="${a}"]`);if(!t)return;
  const x=Math.max(0,Math.min(rail.scrollWidth-rail.clientWidth,rail.scrollLeft+t.getBoundingClientRect().left-rail.getBoundingClientRect().left-rail.clientLeft));
  const calm=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;rail.scrollTo({left:x,behavior:calm?"auto":"smooth"});
  document.querySelectorAll(".decs [data-dec]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.dec===String(a))));centreDecs();}

/* 1946-1949: Grand Prix racing before the World Championship (no points, no champion) */
const MAKECOL={"Alfa Romeo":"alfa-romeo-1","Maserati":"maserati","Ferrari":"ferrari","Talbot-Lago":"talbot-lago","ERA":"era","Simca-Gordini":"simca-gordini","Bugatti":"bugatti","Delage":"delage","Delahaye":"delahaye","Cisitalia":"cisitalia"};
const makeCol=m=>hcol(MAKECOL[m]||"",1949);
function viewPrewar(){const P=PREWAR,yrs=Object.keys(P.years).sort();
  const all=yrs.flatMap(y=>P.years[y].races.map(r=>({y,d:r[0],gp:r[1],cc:r[2],circ:r[3],who:r[4].split(" / "),wcc:r[5],car:r[6],ge:!!r[7]})));
  const nat={};all.forEach(r=>r.who.forEach(w=>nat[w]=r.wcc));
  const tally=(key,list)=>{const t={};list.forEach(r=>key(r).forEach(k=>{t[k]=t[k]||{n:0,ge:0,y:{}};t[k].n++;if(r.ge)t[k].ge++;t[k].y[r.y]=(t[k].y[r.y]||0)+1;}));return Object.entries(t).sort((a,b)=>b[1].n-a[1].n||b[1].ge-a[1].ge||a[0].localeCompare(b[0]));};
  const drv=tally(r=>r.who,all),mk=tally(r=>[r.car],all),ges=all.filter(r=>r.ge);
  const dt=d=>new Date(d+"T12:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"short",timeZone:"UTC"});
  const who=r=>r.who.map(w=>`${flagOf(r.wcc)} ${esc(w)}`).join(" / ");
  const car=m=>`<span class="sw" style="background:${makeCol(m)}"></span>${esc(m)}`;
  const getag='<span class="tag" style="margin:0 0 0 6px;padding:1px 5px;font-size:9.5px">Grande Épreuve</span>';
  const row=(p,i)=>`<div class="row"><span class="pp">${i+1}</span><span class="c" style="background:${p[2]}"></span><span><strong>${p[0]}</strong></span><span class="mono">${p[1]}</span></div>`;
  const tbl=(rs,yr)=>`<div class="tw"><table class="t gpt" data-fz="${yr?3:2}"><thead><tr>${yr?"<th>Year</th>":""}<th>Date</th><th>Race</th><th>Circuit</th><th>Winner</th><th>Car</th></tr></thead><tbody>${rs.map(r=>`<tr>${yr?`<td class="n">${r.y}</td>`:""}<td class="m">${dt(r.d)}</td><td>${flagOf(r.cc)} ${r.ge?`<b>${esc(r.gp)}</b>${getag}`:esc(r.gp)}</td><td>${esc(r.circ)}</td><td>${r.ge?`<b>${who(r)}</b>`:who(r)}</td><td>${car(r.car)}</td></tr>`).join("")}</tbody></table></div>`;
  const yt=(t,name)=>`<div class="tw"><table class="t"><thead><tr><th class="n">#</th><th>${name}</th>${yrs.map(y=>`<th class="n">${y}</th>`).join("")}<th class="n">Grandes Épreuves</th><th class="n">Wins</th></tr></thead><tbody>${t.map(([k,v],i)=>`<tr><td class="n">${i+1}</td><td>${name==="Driver"?`${flagOf(nat[k])} <b>${esc(k)}</b>`:car(k)}</td>${yrs.map(y=>`<td class="n">${v.y[y]||'<span style="color:var(--ink-3)">–</span>'}</td>`).join("")}<td class="n">${v.ge||'<span style="color:var(--ink-3)">–</span>'}</td><td class="n"><b>${v.n}</b></td></tr>`).join("")}</tbody></table></div>`;
  const yearSec=y=>{const Y=P.years[y],rs=all.filter(r=>r.y===y),g=rs.filter(r=>r.ge).length,top=tally(r=>r.who,rs)[0],tm=tally(r=>[r.car],rs)[0];
    return `<section class="dsec" id="pw-${y}"><div class="sec"><h2>${y}</h2><span class="lbl">${rs.length} races · ${g?g+" Grande"+(g>1?"s":"")+" Épreuve"+(g>1?"s":""):"no Grandes Épreuves"}</span></div>
      <p class="pwsum">${esc(Y.sum)}</p><ul class="pwkeys">${(Y.keys||[]).map(k=>`<li>${esc(k)}</li>`).join("")}</ul>
      <p class="note2" style="margin:0 0 10px">Most wins: <b>${esc(top[0])}</b> (${top[1].n}) · Most successful car: <b>${esc(tm[0])}</b> (${tm[1].n})</p>${tbl(rs,false)}</section>`;};
  return yearRail("1946-1949")+`<div class="arch">
    <div class="txt"><span class="lbl">Before the World Championship</span><h2 class="h1">1946–49</h2><p>${esc(P.sum)}</p><ul>${P.keys.map(k=>`<li>${esc(k)}</li>`).join("")}</ul></div>
    <div class="side">
      <div class="box"><div class="bh lbl">Most race wins · 1946–1949</div>${drv.slice(0,3).map(([k,v])=>[`${flagOf(nat[k])} ${esc(k)}`,v.n,"var(--ink-3)"]).map(row).join("")}</div>
      <div class="box"><div class="bh lbl">Most wins by car</div>${mk.slice(0,3).map(([k,v])=>[esc(k),v.n,makeCol(k)]).map(row).join("")}</div>
      <div class="box"><div class="bh lbl">Four seasons</div><div class="row" style="grid-template-columns:1fr auto"><span>Races listed</span><span class="mono">${all.length}</span></div><div class="row" style="grid-template-columns:1fr auto"><span>Grandes Épreuves</span><span class="mono">${ges.length}</span></div><div class="row" style="grid-template-columns:1fr auto"><span>Different winners</span><span class="mono">${drv.length}</span></div><div class="row" style="grid-template-columns:1fr auto"><span>Championship</span><span class="mono">None</span></div></div>
    </div></div>
  <div class="pwjump" role="group" aria-label="Jump to section">${yrs.map(y=>`<button type="button" data-pwj="pw-${y}">${y}</button>`).join("")}<button type="button" data-pwj="pw-ge">Grandes Épreuves</button><button type="button" data-pwj="pw-drv">Most wins</button></div>
  <section class="dsec" id="pw-ge"><div class="sec"><h2>Grandes Épreuves</h2><span class="lbl">The ${ges.length} most prestigious races, 1947–1949</span></div><p class="note2" style="margin:0 0 10px">In motorsport history, <i>Grandes Épreuves</i> (French for &ldquo;great trials&rdquo; or &ldquo;major events&rdquo;) was a term used from 1906 to 1949 to designate the most prestigious and important international motor racing events. There were none in 1946. These races came closest to a championship, and most became World Championship rounds from 1950.</p>${tbl(ges,true)}</section>
  ${yrs.map(yearSec).join("")}
  <section class="dsec" id="pw-drv"><div class="sec"><h2>Most wins</h2><span class="lbl">Drivers with two or more wins, 1946–1949</span></div>${yt(drv.filter(([k,v])=>v.n>1),"Driver")}</section>
  <section class="dsec"><div class="sec"><h2>Wins by car</h2><span class="lbl">1946–1949</span></div>${yt(mk,"Car")}</section>
  <p class="note2">There were no points and no champion before 1950, so there are no standings for these years. Race lists: the 1946–1949 Grand Prix season pages on Wikipedia (CC BY-SA 4.0); smaller national and voiturette races are not included. A shared drive (Sommer and Louveau, Lille 1946) counts as a win for both drivers.</p>`;}

function viewArchive(yr){
  const ys=Object.keys(ARCHIVE).map(Number).sort((a,b)=>b-a); yr=yr||2025; const a=ARCHIVE[yr];
  const rail=yearRail(yr);
  if(a.next) return rail+view2027();
  if(a.live) return rail+`<div class="arch"><div class="txt"><h2 class="h1">${yr}</h2><p>In progress: ${done.length} of ${RACES.length} rounds run. ${esc(DRIVERS[0][0])} leads for Mercedes in the first year of the new power unit and active-aero rules.</p><button class="tag sig" data-go="championship" style="cursor:pointer">Open the 2026 championship →</button></div></div>`;
  if(ARCHV[yr]&&!ARCHDATA[yr])return rail+`<div class="arch"><div class="txt"><span class="lbl">Season report</span><h2 class="h1">${yr}</h2><p>${esc(a.sum||"")}</p><p class="note2">Loading the ${yr} results…</p></div></div>`;
  const S=seasonModel(yr), tn=id=>S?S.tname(id):id;
  const top=S?S.D.slice(0,3).map(d=>[d.name,tn(d.team),d.pts,hcol(d.team,yr)]):[a.champ,a.p2,a.p3].map(p=>[p[0],p[1],p[2],tcol(p[1])]);
  const cons=S?(S.C.length?[S.C[0].name,S.C[0].pts,hcol(S.C[0].id,yr)]:null):[a.cons[0],a.cons[1],tcol(a.cons[0])];
  const races=S?S.n:a.races, wins=S?S.R.filter(r=>r.win===0).length:+(a.wins||"").split(" ")[0];
  const row=(p,i)=>`<div class="row"><span class="pp">${i+1}</span><span class="c" style="background:${p[3]}"></span><span><strong>${esc(p[0])}</strong><small style="display:block;color:var(--ink-3);font-size:12px">${esc(p[1])}</small></span><span class="mono">${p[2]}</span></div>`;
  return rail+`<div class="arch">
    <div class="txt"><span class="lbl">Season report</span><h2 class="h1">${yr}</h2><p>${esc(a.sum)}</p><ul>${(a.keys||[]).map(k=>`<li>${esc(k)}</li>`).join("")}</ul>${yr===2026?`<div class="offbtns"><a class="navbtn sig" href="/review/2026/">2026 season review →</a><a class="navbtn" href="/season/2026/" data-go="overview">Season overview: every race →</a></div>`:""}</div>
    <div class="side">
      <div class="box"><div class="bh lbl">Drivers' championship · top 3</div>${top.map(row).join("")}</div>
      <div class="box"><div class="bh lbl">Constructors' champion</div>${cons?`<div class="row"><span class="pp">1</span><span class="c" style="background:${cons[2]}"></span><strong>${esc(cons[0])}</strong><span class="mono">${cons[1]}</span></div>`:`<div class="row" style="grid-template-columns:1fr"><span style="color:var(--ink-2)">No constructors' championship until 1958</span></div>`}</div>
      <div class="box"><div class="bh lbl">Season data</div><div class="row" style="grid-template-columns:1fr auto"><span>Races</span><span class="mono">${races}</span></div><div class="row" style="grid-template-columns:1fr auto"><span>Champion's wins</span><span class="mono">${wins}</span></div>${S&&S.R.some(r=>r.sw!=null)?`<div class="row" style="grid-template-columns:1fr auto"><span>Sprints</span><span class="mono">${S.R.filter(r=>r.sw!=null).length}</span></div>`:""}</div>
    </div></div>${S?archSections(S):""}`;
}

/* ---------- SITE PAGES (about, legal, contact) ---------- */
/* ---------- DRIVERS & TEAMS ---------- */
const BIOBY={};Object.values(BIO).forEach(b=>{BIOBY[norm(b.last)]=b;});
const bioOf=name=>BIOBY[norm(sur(name))]||null;
const grid26=DRIVERS.filter(d=>{const b=bioOf(d[0]);return b&&!b.standin;});
/* stand-ins and reserves with a profile (BIO standin:true): their standings row once they have raced, else name + team from the profile */
const subs26=Object.values(BIO).filter(b=>b.standin).map(b=>DRIVERS.find(d=>bioOf(d[0])===b)||[b.name,"",b.team||"",0]);
const extras26=DRIVERS.filter(d=>!bioOf(d[0]));
const nameParts=n=>{const p=n.split(" ");return [p.slice(0,-1).join(" "),p[p.length-1]];};
const fullName26=d=>{const b=bioOf(d[0]);return b?b.name:d[0];};
const ageOf=dob=>{const b=new Date(dob+"T00:00:00Z"),n=new Date();let a=n.getUTCFullYear()-b.getUTCFullYear();if(n.getUTCMonth()<b.getUTCMonth()||(n.getUTCMonth()===b.getUTCMonth()&&n.getUTCDate()<b.getUTCDate()))a--;return a;};
const longDate=iso=>new Date(iso+"T12:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
const flagOf=(iso,cls="")=>iso&&FLAGS[iso.toUpperCase()]?`<img class="flg ${cls}" src="${FLAGS[iso.toUpperCase()]}" alt="" width="20" height="15">`:"";
const TEAMNAT={"McLaren":["GB","United Kingdom"],"Mercedes":["DE","Germany"],"Red Bull Racing":["AT","Austria"],"Ferrari":["IT","Italy"],"Williams":["GB","United Kingdom"],"Racing Bulls":["IT","Italy"],"Aston Martin":["GB","United Kingdom"],"Haas F1 Team":["US","United States"],"Audi":["DE","Germany"],"Alpine":["FR","France"],"Cadillac":["US","United States"]};
const ord=n=>n+(["th","st","nd","rd"][(n%100-20)%10]||["th","st","nd","rd"][n%100]||"th");
const lastRound=done.length;
function stats26(name){const k=norm(sur(name));const o={starts:0,wins:0,pod:0,poles:0,fl:0,dnf:0,best:null,swins:0,res:[]};
  RACES.filter(r=>r.res).forEach(r=>{const S=SEASON[r.r]||{};const row=(S.race||[]).find(x=>norm(x[2])===k);
    const q=(S.quali||[]).find(x=>norm(x[2])===k);if(q&&q[0]==="1")o.poles++;
    const sp=(S.sprint||[]).find(x=>norm(x[2])===k);if(sp&&sp[0]==="1")o.swins++;
    if(r.res.fl&&norm(sur(r.res.fl[0]))===k)o.fl++;
    if(!row){o.res.push({r:r.r,t:"—",c:"dn",tip:"Did not take part"});return;}
    const st=row[4];if(st!=="DNS")o.starts++;
    const p=+row[0];let c="",t;
    if(p){t="P"+p;if(p===1)o.wins++;if(p<=3)o.pod++;o.best=o.best?Math.min(o.best,p):p;c=p<=3?"p"+p:row[5]>0?"pt":"";}
    else{t=st==="DNS"?"DNS":st==="DSQ"?"DSQ":"Ret";c=st==="DNS"?"dn":"rt";if(st==="DNF")o.dnf++;}
    o.res.push({r:r.r,t,c,tip:`R${r.r} ${r.short}: ${t}${row[5]?` · ${row[5]} pts`:""}`});});
  return o;}
function teamStats26(team){const o={wins:0,pod:0,poles:0,onetwo:0,best:null};
  RACES.filter(r=>r.res).forEach(r=>{const S=SEASON[r.r]||{};const mine=(S.race||[]).filter(x=>teamAt(x[2],r.r)===team);
    const ps=mine.map(x=>+x[0]).filter(Boolean);ps.forEach(p=>{if(p===1)o.wins++;if(p<=3)o.pod++;o.best=o.best?Math.min(o.best,p):p;});
    if(ps.includes(1)&&ps.includes(2))o.onetwo++;
    const q=(S.quali||[])[0];if(q&&teamAt(q[2],r.r)===team)o.poles++;});
  return o;}
/* car number: the profile's, or (for a stand-in whose number isn't announced) the latest one in the timing data */
const numOf=b=>{if(b.num!=null)return b.num;const k=norm(b.last);let n=null;
  Object.keys(SEASON).sort((a,c)=>a-c).forEach(r=>Object.values(SEASON[r]).forEach(rows=>Array.isArray(rows)&&rows.forEach(x=>{if(Array.isArray(x)&&norm(String(x[2]||""))===k&&+x[1])n=+x[1];})));return n;};
const carSrc=team=>{const k=(TEAMBIO[team]||{}).key;return k&&typeof CARS!=="undefined"&&CARS[k]||"";};
const pimg=(code3,alt)=>PORTRAIT[code3]?`<img src="${PORTRAIT[code3]}" alt="${esc(alt)}" loading="lazy">`:"";
let driverSort="team";try{driverSort=localStorage.getItem("ta-dsort")||"team";}catch(e){}
function driverCard(d){const b=bioOf(d[0]),i=DRIVERS.indexOf(d),[fn,ln]=nameParts(d[0]);
  return `<a class="dcard" href="${H("driver-"+b.code)}" data-driver="${b.code}" style="--tc:${tcol(d[2])}" aria-label="${esc(d[0])}, ${esc(d[2])}">
    <div class="ph">${pimg(b.code,d[0])}${b.standin?`<span class="role">${esc(b.role)}</span>`:""}</div>${numOf(b)!=null?`<span class="num">${numOf(b)}</span>`:""}${i>=0?`<span class="pos">P${i+1}</span>`:""}
    <div class="bd"><span class="toprow"><span class="fn">${esc(fn)}</span><span class="ctry" title="${esc(b.country)}"><span class="cn">${esc(b.country)}</span>${flagOf(b.iso2,"big")}</span></span><span class="ln">${esc(ln)}</span>
    <span class="tmn"><span>${esc(d[2].replace(" F1 Team",""))}</span><b>${d[3]} pts</b></span></div></a>`;}
function viewDrivers(){
  let list=[...grid26];
  if(driverSort==="team"){const ord=CONSTRUCTORS.map(c=>c[0]);list.sort((a,b)=>ord.indexOf(a[2])-ord.indexOf(b[2])||DRIVERS.indexOf(a)-DRIVERS.indexOf(b));}
  else if(driverSort==="num")list.sort((a,b)=>bioOf(a[0]).num-bioOf(b[0]).num);
  return `<div class="pagehead"><div><span class="lbl">2026 Formula 1 World Championship</span><h2 class="h1">Drivers</h2>
    <p>The ${grid26.length} drivers on the 2026 grid. Select a driver for their profile, 2026 season and career record.</p></div>
    <div class="dsort" role="group" aria-label="Sort drivers"><button data-dsort="team" aria-pressed="${driverSort==="team"}">By team</button><button data-dsort="pos" aria-pressed="${driverSort==="pos"}">By standings</button><button data-dsort="num" aria-pressed="${driverSort==="num"}">By number</button></div></div>
  <div class="dcards">${list.map(driverCard).join("")}</div>
  ${subs26.length?`<div class="dsubh"><h3>Stand-ins &amp; reserves</h3><p>Drivers who have taken a regular driver's place at a 2026 Grand Prix weekend.</p></div><div class="dcards">${subs26.map(driverCard).join("")}</div>`:""}
  ${extras26.length?`<p class="mnote" style="margin-top:14px">Also raced in 2026: ${extras26.map(d=>`${esc(d[0])} (${esc(d[2])}, ${d[3]} pt${d[3]===1?"":"s"})`).join(", ")}.</p>`:""}`;}
function teamCard(c,i){const [team,pts]=c,tb=TEAMBIO[team]||{},ds=grid26.filter(d=>d[2]===team);
  return `<a class="tcard" href="${H("team-"+(tb.key||""))}" data-team="${esc(team)}" style="--tc:${tcol(team)}"><div class="tbar"></div>
   <div class="th"><div><span class="lbl">P${i+1} · Constructors</span><h3>${esc(tb.name||team)}</h3></div><div class="ps">${pts}<small>PTS</small></div></div>
   <div class="ent"><span>${esc(tb.entry||"")}</span>${TEAMNAT[team]?`<span class="ctry">${TEAMNAT[team][1]}${flagOf(TEAMNAT[team][0],"big")}</span>`:""}</div>
   ${carSrc(team)?`<div class="tcar"><img src="${carSrc(team)}" alt="" loading="lazy" decoding="async" width="600" height="128"></div>`:""}
   <div class="duo">${ds.map(d=>{const b=bioOf(d[0]);return `<div>${pimg(b.code,d[0])}<span>${esc(nameParts(d[0])[0])}<b>${esc(sur(d[0]))}</b></span></div>`;}).join("")}</div>
   <div class="tf"><div><span class="lbl">Chassis</span><b>${esc(tb.chassis||"—")}</b></div><div><span class="lbl">Power unit</span><b>${esc(tb.power||"—")}</b></div><div><span class="lbl">Titles</span><b>${tb.constructors_titles??"—"}</b></div></div></a>`;}
function viewTeams(){return `<div class="pagehead"><div><span class="lbl">2026 Formula 1 World Championship</span><h2 class="h1">Teams</h2>
  <p>All ${CONSTRUCTORS.length} constructors, in championship order. Select a team for its profile, line-up and record.</p></div></div>
  <div class="tcards">${CONSTRUCTORS.map(teamCard).join("")}</div>`;}
const num=v=>v==null?"—":Number.isInteger(v)?v.toLocaleString("en-GB"):v.toLocaleString("en-GB",{maximumFractionDigits:1});
function modalShell(base,inner,tc,pv,nx){
  $("#drawer-root").innerHTML=`<div class="scrim" data-mclose="${base}"></div>
  <div class="modal" role="dialog" aria-modal="true" style="--tc:${tc}">
   <div class="mtop">${pv}<button class="navbtn" data-mclose="${base}" id="mclose">Close ✕</button>${nx}</div>${inner}</div>`;
  const m=$(".modal");if(m){m.scrollTop=0;$("#mclose").focus({preventScroll:true});}}
function openDriver(code3){const b=BIO[code3];if(!b)return;
  const d=DRIVERS.find(x=>bioOf(x[0])===b);const team=d?d[2]:(b.team||""),pos=d?DRIVERS.indexOf(d)+1:null,pts=d?d[3]:0;
  const s=stats26(d?d[0]:b.name);const order=Array.from(document.querySelectorAll(".dcard[data-driver]")).map(x=>x.dataset.driver);
  const seq=order.length?order:[...grid26,...subs26].map(x=>bioOf(x[0]).code);const i=seq.indexOf(code3);
  const nb=c=>{const x=BIO[c];return x?esc(x.last):"";};
  const pv=i>0?`<button class="navbtn" data-driver="${seq[i-1]}">← ${nb(seq[i-1])}</button>`:`<span></span>`;
  const nx=i>=0&&i<seq.length-1?`<button class="navbtn" data-driver="${seq[i+1]}">${nb(seq[i+1])} →</button>`:`<span></span>`;
  const [fn,ln]=d?nameParts(d[0]):[b.first,b.last];
  const car=k=>(b[k]||0)+(k==="starts"?s.starts:k==="wins"?s.wins:k==="podiums"?s.pod:k==="poles"?s.poles:k==="fastest_laps"?s.fl:k==="points"?pts:0);
  const tb=TEAMBIO[team]||{};
  const inner=`<div class="mhero"><div class="ph">${pimg(code3,b.name)}</div>
   <div class="tx"><span class="bign">${numOf(b)??""}</span><span class="lbl">${flagOf(b.iso2)} ${esc(b.nationality)}${numOf(b)!=null?` · #${numOf(b)}`:""} · ${esc(code3)}</span>
    <h2><small>${esc(b.first)}</small>${esc(b.last)}</h2>
    <div>${team?`<button class="tlink" data-team="${esc(team)}">${esc(tb.name||team)}</button>`:""}${b.standin?` · ${esc(b.role)}`:""}${pos?` · P${pos} in 2026 with ${pts} pts`:""}</div></div></div>
  <div class="mb">
   <div><div class="mh"><h3>Profile</h3></div><div class="facts">
    <div><span class="lbl">Age</span><b>${ageOf(b.dob)}</b></div>
    <div><span class="lbl">Birthday</span><b>${longDate(b.dob)}</b></div>
    <div><span class="lbl">Birthplace</span><b>${esc(b.birthplace)}</b></div>
    <div><span class="lbl">Country</span><b>${flagOf(b.iso2)} ${esc(b.country)}</b></div>
    <div><span class="lbl">Height</span><b>${b.height_cm?`${b.height_cm} cm · ${Math.floor(b.height_cm/30.48)}′${Math.round(b.height_cm/2.54%12)}″`:"—"}</b></div>
    <div><span class="lbl">F1 debut</span><b>${esc(b.debut)}</b></div>
    <div><span class="lbl">World titles</span><b>${b.titles?`${b.titles} (${b.title_years.join(", ")})`:"—"}</b></div>
    <div><span class="lbl">Best championship</span><b>${esc(b.best_champ||"—")}</b></div></div></div>
   <div><div class="mh"><h3>2026 season</h3><span class="lbl">After round ${lastRound}</span></div>
    <div class="facts big">
     <div><span class="lbl">Position</span><b>${pos?ord(pos):"—"}</b></div><div><span class="lbl">Points</span><b>${pts}</b></div>
     <div><span class="lbl">Wins</span><b>${s.wins}</b></div><div><span class="lbl">Podiums</span><b>${s.pod}</b></div>
     <div><span class="lbl">Poles</span><b>${s.poles}</b></div><div><span class="lbl">Best finish</span><b>${s.best?"P"+s.best:"—"}</b></div>
     <div><span class="lbl">Fastest laps</span><b>${s.fl}</b></div><div><span class="lbl">Sprint wins</span><b>${s.swins}</b></div>
     <div><span class="lbl">Starts</span><b>${s.starts}</b></div><div><span class="lbl">Retirements</span><b>${s.dnf}</b></div></div>
    <div class="lbl" style="margin:12px 0 6px">Race by race</div>
    <div class="rstrip">${s.res.map(x=>`<span class="${x.c}" title="${esc(x.tip)}"><i>R${x.r}</i>${x.t}</span>`).join("")}</div></div>
   <div><div class="mh"><h3>Career</h3><span class="lbl">All seasons to R${lastRound} 2026</span></div>
    <div class="facts big">
     <div><span class="lbl">Starts</span><b>${num(car("starts"))}</b></div><div><span class="lbl">Wins</span><b>${num(car("wins"))}</b></div>
     <div><span class="lbl">Podiums</span><b>${num(car("podiums"))}</b></div><div><span class="lbl">Poles</span><b>${num(car("poles"))}</b></div>
     <div><span class="lbl">Fastest laps</span><b>${num(car("fastest_laps"))}</b></div><div><span class="lbl">Points</span><b>${num(car("points"))}</b></div>
     <div><span class="lbl">Titles</span><b>${b.titles}</b></div></div></div>
   <div><div class="mh"><h3>F1 teams</h3></div><ul class="tline">${b.f1_teams.map(t=>`<li><span>${esc(t.years)}</span><b>${esc(t.team)}</b></li>`).join("")}</ul></div>
   ${b.junior?`<div><div class="mh"><h3>Before F1</h3></div><p style="margin:0;color:var(--ink-2)">${esc(b.junior)}</p></div>`:""}
   ${b.highlights&&b.highlights.length?`<div><div class="mh"><h3>Accomplishments</h3></div><ul class="hl">${b.highlights.map(h=>`<li>${esc(h)}</li>`).join("")}</ul></div>`:""}
   <p class="mnote">Career totals combine records to the end of 2025 with 2026 results on this site. Heights are as published by the press and may vary.</p>
  </div>`;
  const base=pageBase();modalShell(base,inner,tcol(team),pv,nx);if(base!=="season")setKey("driver-"+code3);
  NAVD=true;document.title=pageTitle("driver-"+code3);}
function openTeam(team){const tb=TEAMBIO[team];if(!tb)return;
  const ci=CONSTRUCTORS.findIndex(c=>c[0]===team),pts=ci>=0?CONSTRUCTORS[ci][1]:0,s=teamStats26(team);
  const seq=CONSTRUCTORS.map(c=>c[0]),i=seq.indexOf(team);
  const pv=i>0?`<button class="navbtn" data-team="${esc(seq[i-1])}">← ${esc((TEAMBIO[seq[i-1]]||{}).name||seq[i-1])}</button>`:`<span></span>`;
  const nx=i<seq.length-1?`<button class="navbtn" data-team="${esc(seq[i+1])}">${esc((TEAMBIO[seq[i+1]]||{}).name||seq[i+1])} →</button>`:`<span></span>`;
  const ds=grid26.filter(d=>d[2]===team);
  const car=carSrc(team);
  const inner=`<div class="mhero"><div class="tcrest${car?" hascar":""}"><b><small>2026 car</small>${esc(tb.chassis)}</b>${car?`<img src="${car}" alt="${esc(tb.name||team)} 2026 car, the ${esc(tb.chassis)}" decoding="async" width="600" height="128">`:""}</div>
   <div class="tx"><span class="lbl">P${ci+1} in 2026 · ${pts} pts</span><h2><small>${esc(tb.entry)}</small>${esc(tb.name)}</h2>
    <div style="color:var(--ink-2)">${TEAMNAT[team]?`<span class="ctry2">${flagOf(TEAMNAT[team][0],"big")}${TEAMNAT[team][1]}</span> · `:""}${esc(tb.base)}</div></div></div>
  <div class="mb">
   <div><div class="mh"><h3>2026 line-up</h3></div><div class="tduo">${ds.map(d=>{const b=bioOf(d[0]);return `<button data-driver="${b.code}">${pimg(b.code,d[0])}<span><small>#${b.num} · P${DRIVERS.indexOf(d)+1} · ${d[3]} pts</small><b>${esc(d[0])}</b></span></button>`;}).join("")}</div></div>
   <div><div class="mh"><h3>Team profile</h3></div><div class="facts">
    ${TEAMNAT[team]?`<div><span class="lbl">Nationality</span><b>${flagOf(TEAMNAT[team][0])} ${TEAMNAT[team][1]}</b></div>`:""}<div><span class="lbl">Team principal</span><b>${esc(tb.principal)}</b></div>
    <div><span class="lbl">Base</span><b>${esc(tb.base)}</b></div>
    <div><span class="lbl">2026 chassis</span><b>${esc(tb.chassis)}</b></div>
    <div><span class="lbl">Power unit</span><b>${esc(tb.power)}</b></div>
    <div><span class="lbl">First entry</span><b>${esc(tb.first_entry)}</b></div>
    <div><span class="lbl">Founded</span><b>${esc(tb.founded)}</b></div>
    <div><span class="lbl">Founder</span><b>${esc(tb.founder)}</b></div>
    <div><span class="lbl">Constructors' titles</span><b>${tb.constructors_titles?`${tb.constructors_titles}`:"—"}</b></div>
    <div><span class="lbl">Drivers' titles</span><b>${tb.drivers_titles||"—"}</b></div></div>
    ${tb.constructors_years&&tb.constructors_years.length?`<p class="mnote" style="margin-top:8px">Constructors' titles: ${tb.constructors_years.join(", ")}</p>`:""}</div>
   <div><div class="mh"><h3>2026 season</h3><span class="lbl">After round ${lastRound}</span></div><div class="facts big">
    <div><span class="lbl">Position</span><b>${ord(ci+1)}</b></div><div><span class="lbl">Points</span><b>${pts}</b></div>
    <div><span class="lbl">Wins</span><b>${s.wins}</b></div><div><span class="lbl">Podiums</span><b>${s.pod}</b></div>
    <div><span class="lbl">Poles</span><b>${s.poles}</b></div><div><span class="lbl">1–2 finishes</span><b>${s.onetwo}</b></div>
    <div><span class="lbl">Best finish</span><b>${s.best?"P"+s.best:"—"}</b></div></div></div>
   <div><div class="mh"><h3>All-time record</h3><span class="lbl">To R${lastRound} 2026</span></div><div class="facts big">
    <div><span class="lbl">Race starts</span><b>${num((tb.starts||0)+lastRound)}</b></div>
    <div><span class="lbl">Wins</span><b>${num((tb.wins||0)+s.wins)}</b></div>
    <div><span class="lbl">Podiums</span><b>${tb.podiums==null?"—":num(tb.podiums+s.pod)}</b></div>
    <div><span class="lbl">Poles</span><b>${num((tb.poles||0)+s.poles)}</b></div></div>
    <p class="mnote" style="margin-top:8px">${esc(tb.stats_basis||"")}, plus 2026. Podiums count each car that finished in the top three.</p></div>
   <div><div class="mh"><h3>History</h3></div><p style="margin:0;color:var(--ink-2)">${esc(tb.history)}</p></div>
   <div><div class="mh"><h3>Accomplishments</h3></div><ul class="hl">${tb.highlights.map(h=>`<li>${esc(h)}</li>`).join("")}</ul></div>
  </div>`;
  const base=pageBase();modalShell(base,inner,tcol(team),pv,nx);if(base!=="season")setKey("team-"+tb.key);
  NAVD=true;document.title=pageTitle("team-"+tb.key);}
const pageBase=()=>$(".home.ov")?"overview":$(".home")?"season":$(".tcards")?"teams":$('.hist[data-mode="r"]')?"hcirc":$('.hist[data-mode="c"]')?"hcons":$(".hist")?"history":"drivers";
const teamByKey=k=>Object.keys(TEAMBIO).find(t=>TEAMBIO[t].key===k);
const closeModal=base=>{if(!$(".modal"))return false;closeDrawer();if(base)setKey(base);NAVD=true;document.title=base==="overview"?pageTitle("overview"):base==="season"?"Track Almanac · Races. Drivers. Teams. Numbers.":(base==="history"||base==="hcons"||base==="hcirc")?pageTitle(base):(base==="teams"?"2026 Teams":"2026 Drivers")+" · Track Almanac";return true;};

const SITE={name:"Track Almanac",domain:"trackalmanac.com",email:"contact@trackalmanac.com",updated:"8 October 2026",
  /* WhatsApp channel: change it here only (build.py reads this too) */
  whatsapp:"https://whatsapp.com/channel/0029Vb94DCTLCoX9RirsMk1L",whatsappName:"Track Almanac | F1 Stats",
  /* Instagram: change it here only (build.py reads this too) */
  instagram:"https://www.instagram.com/trackalmanac/",instagramHandle:"@trackalmanac"};
/* WhatsApp follow links. Every click sends a GA4 event with its placement (consent mode decides what GA keeps). */
const WAICON=`<svg class="waic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.8a9.2 9.2 0 0 0-7.9 13.9L2.8 21.2l4.6-1.2A9.2 9.2 0 1 0 12 2.8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.7 7.3c.3-.3.8-.3 1 .1l1 1.9c.2.3.1.7-.1 1l-.6.6c.6 1.3 1.6 2.3 2.9 2.9l.6-.6c.3-.3.7-.3 1-.1l1.9 1c.4.2.4.7.1 1l-.8.9c-.5.5-1.3.7-2 .4-2.6-1-4.7-3.1-5.7-5.7-.3-.7-.1-1.5.4-2z" fill="currentColor"/></svg>`;
const waA=(pl,cls,txt)=>`<a class="${cls}" href="${esc(SITE.whatsapp)}" target="_blank" rel="noopener" data-wa="${pl}" title="${esc(SITE.whatsappName)} on WhatsApp">${WAICON}<span>${txt}</span></a>`;
const IGICON=`<svg class="waic igic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5.2" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="17.3" cy="6.7" r="1.25" fill="currentColor"/></svg>`;
const igA=(pl,cls,txt)=>`<a class="${cls} igbtn" href="${esc(SITE.instagram)}" target="_blank" rel="noopener" data-ig="${pl}" title="${esc(SITE.instagramHandle)} on Instagram">${IGICON}<span>${txt}</span></a>`;
const waCard=pl=>`<aside class="wacard" aria-label="Follow Track Almanac"><p><b>F1 stories, fun facts and wow stats you won't find elsewhere</b><span>Follow Track Almanac on WhatsApp and Instagram</span></p><div class="wabtns">${waA(pl,"wabtn","WhatsApp")}${igA(pl,"wabtn","Instagram")}</div></aside>`;
document.querySelectorAll('a[href="__WHATSAPP__"]').forEach(a=>a.href=SITE.whatsapp);document.querySelectorAll('a[href="__INSTAGRAM__"]').forEach(a=>a.href=SITE.instagram);
document.addEventListener("click",e=>{const g=e.target.closest&&e.target.closest("a[data-ig]");if(g&&typeof window.gtag==="function")gtag("event","follow_instagram",{placement:g.dataset.ig});const a=e.target.closest&&e.target.closest("a[data-wa]");if(a&&typeof window.gtag==="function")gtag("event","follow_whatsapp",{placement:a.dataset.wa});},true);
const PAGES={
about:{t:"About Track Almanac",b:`
<p class="lead">Track Almanac is an independent, fan-made reference for Formula 1. Our tagline says what we care about: races, drivers, teams and numbers.</p>
<h3>What you'll find here</h3>
<ul><li><b>The current season at a glance.</b> A calendar on a real date scale, a countdown to the next race and every session shown in your own time zone and in local track time.</li>
<li><b>Standings after every round.</b> Drivers' and constructors' tables, plus a full points breakdown in the style of a championship results grid.</li>
<li><b>Every race in detail.</b> Practice, sprint qualifying, sprint, qualifying, the starting grid with penalties explained, the complete classification, fastest lap and a lap-by-lap chart you can animate.</li>
<li><b>Circuit maps.</b> Drawn from car telemetry, with sectors, turn numbers, straight mode zones, overtake points and the speed trap.</li>
<li><b>An archive.</b> Summaries of past seasons, which we are expanding into full race-by-race records.</li></ul>
<h3>Where the data comes from</h3>
<p>Results, grids and session times are compiled from official published classifications and timing, cross-checked against independent sources: the Jolpica F1 API, <a href="https://openf1.org" target="_blank" rel="noopener">OpenF1</a> (openf1.org) for practice classifications, lap timing and race control, and <a href="https://github.com/TracingInsights" target="_blank" rel="noopener">TracingInsights</a> for per-lap tyre data from the official timing feed (Apache-2.0). Every driver's points total is reconciled against the official championship standings before publication. Tyre compound selections and weekend forecasts come from published team and supplier previews. Lap-by-lap positions and circuit maps come from <a href="https://github.com/TracingInsights" target="_blank" rel="noopener">TracingInsights</a> telemetry and timing data (Apache-2.0), with lap positions for new races from <a href="https://openf1.org" target="_blank" rel="noopener">OpenF1</a>. Past seasons in the archive come from <a href="https://github.com/f1db/f1db" target="_blank" rel="noopener">F1DB</a> (CC BY 4.0).</p>
<h3>Follow us</h3>
<p>WhatsApp channel: <a class="walink2" href="${SITE.whatsapp}" target="_blank" rel="noopener" data-wa="about">Track Almanac | F1 Stats</a> · Instagram: <a class="walink2 iglink2" href="${SITE.instagram}" target="_blank" rel="noopener" data-ig="about">${SITE.instagramHandle}</a>. F1 stories, fun facts and the most surprising stats in the sport.</p>
<h3>Accuracy and corrections</h3>
<p>We work hard to get the numbers right, but mistakes happen and results can change after stewards' decisions. If you spot an error, please <a href="${H("contact")}" data-go="contact">tell us</a> and we will correct it.</p>
<h3>Independence</h3>
<p>Track Almanac is not affiliated with, endorsed by or connected to Formula 1, the FIA, Formula One Management or any team. See our <a href="${H("disclaimer")}" data-go="disclaimer">disclaimer</a> for details.</p>
<!-- JustForge · Made by Paradox block for the About page (src/brand/endorse_block.py forge --about). Keep it unchanged. -->
<section class="mbp-endorse" aria-label="JustForge and Made by Paradox">
<style>
.mbp-endorse{--mbp-c:#2F7BF5;color:inherit;font-family:inherit;border-top:1px solid color-mix(in srgb,currentColor 18%,transparent);margin-top:24px;padding:22px 0 8px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:22px 32px}
.mbp-endorse a{color:inherit;text-decoration:none}
.mbp-endorse .mbp-brand{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-width:200px}
.mbp-endorse .mbp-brand svg{height:26px;width:auto;display:block}
.mbp-endorse .mbp-small{font-size:13px;line-height:1.45;opacity:.72;margin:0;max-width:34ch}
.mbp-endorse .mbp-qrs{display:flex;gap:16px;flex-wrap:wrap}
.mbp-endorse .mbp-qr{display:block;width:150px;text-align:center;font-size:11.5px;line-height:1.35}
.mbp-endorse .mbp-qr img{display:block;width:132px;height:132px;margin:0 auto 6px}
.mbp-endorse .mbp-qr b{display:block;font-weight:600}
.mbp-endorse .mbp-qr span{opacity:.72}
.mbp-endorse .mbp-madeby svg{height:18px;width:auto;display:block}
@media (max-width:640px){.mbp-endorse{flex-direction:column;align-items:flex-start}.mbp-endorse .mbp-qrs{flex-wrap:nowrap;gap:12px}.mbp-endorse .mbp-qr{width:132px}.mbp-endorse .mbp-qr img{width:118px;height:118px}}
</style>
<a class="mbp-brand" href="https://madebyparadox.com/forge/" target="_blank" rel="noopener"><svg role="img" aria-label="JustForge" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -4 611.9287671232877 96"><path d="M19.528767123287672 88.79561643835616Q11.210958904109589 88.79561643835616 6.328767123287671 84.27506849315068Q1.4465753424657535 79.7545205479452 1.4465753424657535 72.08767123287672H12.295890410958904Q12.295890410958904 75.41479452054794 14.24876712328767 77.40383561643836Q16.201643835616437 79.39287671232877 19.528767123287672 79.39287671232877Q22.855890410958907 79.39287671232877 24.808767123287673 77.47616438356164Q26.76164383561644 75.55945205479452 26.76164383561644 72.23232876712329V45.32602739726027H14.827397260273973V35.199999999999996H37.61095890410959V72.23232876712329Q37.61095890410959 79.89917808219178 32.764931506849315 84.34739726027397Q27.918904109589043 88.79561643835616 19.528767123287672 88.79561643835616ZM66.54246575342466 88.72328767123288Q58.513972602739734 88.72328767123288 53.84876712328768 84.38356164383562Q49.183561643835624 80.04383561643836 49.183561643835624 72.52164383561643V35.199999999999996H60.03287671232877V72.44931506849315Q60.03287671232877 75.77643835616439 61.73260273972603 77.54849315068493Q63.432328767123295 79.32054794520548 66.54246575342466 79.32054794520548Q69.58027397260275 79.32054794520548 71.31616438356166 77.54849315068493Q73.05205479452056 75.77643835616439 73.05205479452056 72.44931506849315V35.199999999999996H83.90136986301371V72.52164383561643Q83.90136986301371 79.97150684931506 79.23616438356166 84.34739726027397Q74.5709589041096 88.72328767123288 66.54246575342466 88.72328767123288ZM111.38630136986302 88.72328767123288Q105.81698630136988 88.72328767123288 101.69424657534248 86.84273972602739Q97.57150684931509 84.96219178082191 95.32931506849317 81.56273972602739Q93.08712328767125 78.16328767123288 93.08712328767125 73.53424657534246H103.9364383561644Q103.9364383561644 76.2104109589041 105.9978082191781 77.76547945205479Q108.05917808219179 79.32054794520548 111.60328767123289 79.32054794520548Q115.00273972602741 79.32054794520548 116.91945205479453 77.80164383561643Q118.83616438356165 76.2827397260274 118.83616438356165 73.60657534246576Q118.83616438356165 71.29205479452054 117.3895890410959 69.62849315068493Q115.94301369863015 67.96493150684931 113.3391780821918 67.38630136986302L107.9868493150685 66.15671232876713Q101.26027397260275 64.5654794520548 97.53534246575344 60.26191780821918Q93.81041095890413 55.95835616438356 93.81041095890413 49.73808219178082Q93.81041095890413 45.10904109589041 95.94410958904112 41.67342465753424Q98.0778082191781 38.23780821917808 101.98356164383563 36.3572602739726Q105.88931506849316 34.47671232876712 111.24164383561646 34.47671232876712Q119.34246575342468 34.47671232876712 124.08000000000001 38.49095890410959Q128.81753424657535 42.50520547945205 128.81753424657535 49.3041095890411H117.96821917808221Q117.96821917808221 46.772602739726025 116.19616438356167 45.326027397260276Q114.42410958904111 43.87945205479452 111.09698630136987 43.87945205479452Q107.9868493150685 43.87945205479452 106.32328767123289 45.28986301369863Q104.65972602739727 46.70027397260274 104.65972602739727 49.3041095890411Q104.65972602739727 51.6186301369863 105.9978082191781 53.24602739726027Q107.33589041095891 54.873424657534244 109.7950684931507 55.45205479452055L115.43671232876713 56.75397260273972Q122.45260273972605 58.345205479452055 126.06904109589043 62.50410958904109Q129.6854794520548 66.66301369863014 129.6854794520548 73.10027397260274Q129.6854794520548 77.72931506849315 127.40712328767125 81.27342465753425Q125.12876712328769 84.81753424657535 121.04219178082192 86.77041095890411Q116.95561643835617 88.72328767123288 111.38630136986302 88.72328767123288ZM150.8054794520548 88.0V45.32602739726027H137.4246575342466V35.199999999999996H175.0356164383562V45.32602739726027H161.65479452054797V88.0Z" fill="#2F7BF5"/><path d="M211.93,0.00 L191.93,0.00 L191.93,20.00 L191.93,34.00 L191.93,54.00 L191.93,88.00 L211.93,88.00 L211.93,54.00 L247.93,54.00 L247.93,34.00 L211.93,34.00 L211.93,20.00 L259.93,20.00 L259.93,16.00 L243.93,0.00ZM337.93,0.00 L285.93,0.00 L269.93,16.00 L269.93,88.00 L321.93,88.00 L337.93,72.00ZM317.93,68.00 L289.93,68.00 L289.93,20.00 L317.93,20.00ZM347.93,88.00 L367.93,88.00 L367.93,56.00 L377.57,56.00 L395.93,88.00 L419.93,88.00 L401.57,56.00 L415.93,56.00 L415.93,16.00 L399.93,0.00 L367.93,0.00 L347.93,0.00 L347.93,56.00ZM395.93,36.00 L367.93,36.00 L367.93,20.00 L395.93,20.00ZM477.93,44.00 L465.93,44.00 L465.93,64.00 L477.93,64.00 L477.93,68.00 L449.93,68.00 L449.93,20.00 L477.93,20.00 L497.93,20.00 L497.93,0.00 L445.93,0.00 L429.93,16.00 L429.93,88.00 L481.93,88.00 L497.93,72.00 L497.93,64.00 L497.93,44.00 L497.93,40.00 L477.93,40.00ZM507.93,54.00 L507.93,68.00 L507.93,88.00 L527.93,88.00 L559.93,88.00 L575.93,72.00 L575.93,68.00 L527.93,68.00 L527.93,54.00 L563.93,54.00 L563.93,34.00 L527.93,34.00 L527.93,20.00 L575.93,20.00 L575.93,16.00 L559.93,0.00 L527.93,0.00 L507.93,0.00 L507.93,20.00 L507.93,34.00Z" fill="currentColor"/><rect x="585.9287671232877" y="68" width="20" height="20" fill="#2F7BF5"/></svg>
<p class="mbp-small">Track Almanac was designed and built by JustForge, the website service of Made by Paradox.</p></a>
<div class="mbp-qrs">
<a class="mbp-qr" href="https://madebyparadox.com/forge/" target="_blank" rel="noopener"><img src="/img/2e3daa15bba2.svg" alt="QR code for madebyparadox.com/forge"><b>madebyparadox.com/forge</b><span>Want a website like this?</span></a>
<a class="mbp-qr" href="https://wa.me/message/EUSMYCICRRTSM1" target="_blank" rel="noopener"><img src="/img/ad00c803c756.svg" alt="QR code to chat with Made by Paradox on WhatsApp"><b>Chat on WhatsApp</b><span>Questions, or help</span></a>
</div>
<a class="mbp-madeby" href="https://madebyparadox.com/" target="_blank" rel="noopener"><svg role="img" aria-label="Made by Paradox" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 791.2 96" role="img" aria-label="Made by Paradox"><path d="M0.00,52.80 L0.00,60.80 L0.00,88.00 L8.00,88.00 L8.00,60.80 L12.80,60.80 L12.80,88.00 L20.80,88.00 L20.80,60.80 L25.60,60.80 L25.60,88.00 L33.60,88.00 L33.60,60.80 L33.60,59.20 L27.20,52.80 L25.60,52.80 L20.80,52.80 L12.80,52.80 L8.00,52.80ZM58.40,52.80 L44.00,52.80 L37.60,59.20 L37.60,88.00 L45.60,88.00 L45.60,77.60 L56.80,77.60 L56.80,88.00 L64.80,88.00 L64.80,59.20ZM56.80,70.40 L45.60,70.40 L45.60,60.80 L56.80,60.80ZM68.80,88.00 L87.20,88.00 L96.00,79.20 L96.00,61.60 L87.20,52.80 L68.80,52.80ZM88.00,60.80 L88.00,80.00 L76.80,80.00 L76.80,60.80ZM100.00,80.00 L100.00,88.00 L108.00,88.00 L120.80,88.00 L127.20,81.60 L127.20,80.00 L108.00,80.00 L108.00,74.40 L122.40,74.40 L122.40,66.40 L108.00,66.40 L108.00,60.80 L127.20,60.80 L127.20,59.20 L120.80,52.80 L108.00,52.80 L100.00,52.80 L100.00,60.80 L100.00,66.40 L100.00,74.40ZM165.60,88.00 L172.00,81.60 L172.00,59.20 L165.60,52.80 L144.80,52.80 L144.80,88.00ZM164.00,60.80 L164.00,66.40 L152.80,66.40 L152.80,60.80ZM152.80,74.40 L164.00,74.40 L164.00,80.00 L152.80,80.00ZM193.60,88.00 L193.60,72.80 L203.20,52.80 L194.40,52.80 L189.60,63.71 L184.80,52.80 L176.00,52.80 L185.60,72.80 L185.60,88.00Z" fill="#2F7BF5"/><path d="M225.20,56.00 L225.20,88.00 L245.20,88.00 L245.20,56.00 L293.20,56.00 L293.20,16.00 L277.20,0.00 L245.20,0.00 L225.20,0.00ZM273.20,20.00 L273.20,36.00 L245.20,36.00 L245.20,20.00ZM371.20,88.00 L371.20,16.00 L355.20,0.00 L319.20,0.00 L303.20,16.00 L303.20,88.00 L323.20,88.00 L323.20,62.00 L351.20,62.00 L351.20,88.00ZM323.20,20.00 L351.20,20.00 L351.20,44.00 L323.20,44.00ZM401.20,88.00 L401.20,56.00 L410.84,56.00 L429.20,88.00 L453.20,88.00 L434.84,56.00 L449.20,56.00 L449.20,16.00 L433.20,0.00 L401.20,0.00 L381.20,0.00 L381.20,56.00 L381.20,88.00ZM401.20,36.00 L401.20,20.00 L429.20,20.00 L429.20,36.00ZM511.20,88.00 L531.20,88.00 L531.20,16.00 L515.20,0.00 L479.20,0.00 L463.20,16.00 L463.20,88.00 L483.20,88.00 L483.20,62.00 L511.20,62.00ZM483.20,44.00 L483.20,20.00 L511.20,20.00 L511.20,44.00ZM587.20,0.00 L541.20,0.00 L541.20,88.00 L587.20,88.00 L609.20,66.00 L609.20,22.00ZM561.20,68.00 L561.20,20.00 L589.20,20.00 L589.20,68.00ZM635.20,0.00 L619.20,16.00 L619.20,88.00 L671.20,88.00 L687.20,72.00 L687.20,0.00ZM639.20,68.00 L639.20,20.00 L667.20,20.00 L667.20,68.00Z" fill="currentColor"/><g transform="translate(691.20 -6.00)"><path d="M92.00,6.00 L68.00,6.00 L53.33,27.52 L65.33,45.12ZM8.00,94.00 L32.00,94.00 L62.00,50.00 L38.00,50.00Z" fill="currentColor"/><path d="M32.00,6.00 L8.00,6.00 L38.00,50.00 L62.00,50.00ZM68.00,94.00 L92.00,94.00 L65.33,54.88 L53.33,72.48Z" fill="#2F7BF5"/></g></svg>
</a>
</section>`},
privacy:{t:"Privacy Policy",b:`
<p class="meta">Last updated: 21 October 2026</p>
<p>This policy explains what information ${SITE.name} ("we", "us") collects when you visit ${SITE.domain} (the "Site"), how it is used and the choices you have.</p>
<h3>1. Information we collect</h3>
<ul><li><b>Information you give us.</b> If you email us, we receive your email address and whatever you include in your message. We use it only to reply.</li>
<li><b>Preferences stored on your device.</b> The Site saves small settings in your browser's local storage, such as your 12/24-hour clock choice, kilometres or miles, light or dark theme, race card order and cookie choice. These stay on your device and are not sent to us.</li>
<li><b>Automatically collected information.</b> Like most websites, our hosting provider and any analytics or advertising partners may receive standard technical data such as IP address, browser type, device type, pages viewed and referring page.</li></ul>
<h3>2. Cookies and advertising</h3>
<p>We may use third-party advertising, including Google AdSense, to keep the Site free. Third-party vendors, including Google, use cookies to serve ads based on your prior visits to this Site or other websites.</p>
<ul><li>Google's use of advertising cookies enables it and its partners to serve ads to you based on your visits to this Site and/or other sites on the internet.</li>
<li>You may opt out of personalised advertising by visiting <a href="https://adssettings.google.com" target="_blank" rel="noopener">Google Ads Settings</a>. You can also opt out of some third-party vendors' use of cookies for personalised advertising at <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener">www.aboutads.info</a>.</li>
<li>To learn how Google uses information from sites that use its services, see <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener">How Google uses information from sites or apps that use our services</a>.</li></ul>
<p>Where required by law, including in the European Economic Area, the United Kingdom and Switzerland, we ask for your consent before non-essential cookies are used. You can change your choice at any time with the <b>Cookie settings</b> link in the footer.</p>
<h3>3. Analytics</h3>
<p>We use <b>Google Analytics 4</b>, a service provided by Google, to count visits and see which pages are popular, so we know what to improve.</p>
<ul><li><b>What it collects.</b> The pages you view and their titles, the site that referred you, approximate location (country and city, worked out from your IP address; Google Analytics 4 does not store IP addresses), device type, browser, operating system, screen size and language, and basic interactions such as scrolling, time on page and clicks on links to other sites. It does not collect your name or email address.</li>
<li><b>Cookies.</b> Google Analytics uses first-party cookies (<span class="mono">_ga</span> and <span class="mono">_ga_*</span>) to tell visits apart. They can last up to two years.</li>
<li><b>Consent.</b> In the European Economic Area, the United Kingdom and Switzerland, analytics cookies are only set if you choose <b>Accept all</b>. Until then, or if you choose <b>Essential only</b>, no analytics cookies are stored; Google may receive limited signals without cookies or identifiers (for example, that a page was viewed), which it uses only in aggregate. Elsewhere, analytics cookies are used by default and you can turn them off by choosing <b>Essential only</b>.</li>
<li><b>Changing your choice.</b> Use the <b>Cookie settings</b> link in the footer of any page at any time.</li>
<li><b>More information and opting out.</b> See <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google's Privacy Policy</a> and <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener">how Google uses information from sites that use its services</a>. You can also block Google Analytics on every website with the <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener">Google Analytics opt-out browser add-on</a>.</li></ul>
<h3>3a. Predictor game</h3>
<p>The <a href="${H("game")}">Track Almanac Predictor</a> is an optional, free prediction game. You can read the rules and the leaderboards without an account. Only when you save picks do you sign in, in one of three ways, and we store:</p>
<ul><li><b>Sign-in details.</b> With Google: your email address and your Google account's name and ID, as provided by Google. With email and password: your email address; the password is handled by Firebase Authentication and we never see it. As a guest: no email address, only a random account ID kept in your browser.</li>
<li><b>Your game profile.</b> The display name you choose, an optional country, your age confirmation and when you joined.</li>
<li><b>Your picks and scores</b>, and the leagues you create or join.</li></ul>
<p><b>Who stores it.</b> Sign-in and game data are stored with Google Firebase (Firebase Authentication and Cloud Firestore), operated by Google as our service provider; see <a href="https://firebase.google.com/support/privacy" target="_blank" rel="noopener">Privacy and Security in Firebase</a>. Firebase may process data outside your country.</p>
<p><b>Why.</b> To run the game: to save your picks, score them, and show leaderboards and league tables. This is necessary to provide the game you asked to play. We don't use game data for advertising and we don't sell it.</p>
<p><b>Guests.</b> A guest account lives in your browser only. If you clear your browser's data, sign out or switch devices, you lose access to it and its picks. Use <b>Save my account</b> on the Account page to link it to Google or an email address and keep everything. Guests appear on the leaderboards with a "Guest" tag.</p>
<p><b>Email confirmation.</b> If you sign up with email and password, we send you one email to confirm the address, and you appear on the leaderboards once it is confirmed. We also send a password reset email when you ask for one. We send no other emails.</p>
<p><b>What others can see.</b> Your display name, points and rank are public on the leaderboards. League members see each other's display names and scores. After a round's deadline, other signed-in players may see your picks for that round. Your email address is never shown.</p>
<p><b>How long.</b> We keep your game data while your account exists. You can delete your account at any time on the <a href="${H("game-account")}">Account</a> page: this removes your profile, display name, picks and league memberships at once, and your scores disappear from the published tables at the next update. Tables already published for past rounds are replaced when they are next rebuilt.</p>
<p><b>Sign-in storage.</b> Signing in (also as a guest) keeps a sign-in token in your browser's storage. It is essential for the game and is not used for analytics or advertising; your cookie choice for analytics and ads is unaffected.</p>
<p><b>Age.</b> You must be 13 or older to play (16 or older in the EEA or the UK).</p>
<h3>4. How we use information</h3>
<p>To operate and improve the Site, keep it secure, show advertising that funds it, and respond to messages. We do not sell your personal information.</p>
<h3>5. Your rights</h3>
<p>Depending on where you live, you may have the right to access, correct or delete personal data we hold about you, to object to or restrict processing, and to withdraw consent. California residents may opt out of the "sale" or "sharing" of personal information for cross-context behavioural advertising. To exercise these rights, contact us at <span class="mono">${SITE.email}</span>.</p>
<h3>6. Children</h3>
<p>The Site is a general-audience sports reference and is not directed at children under 13. We do not knowingly collect personal information from children.</p>
<h3>7. Data retention and security</h3>
<p>We keep emails only as long as needed to respond and for reasonable record keeping. We use reasonable measures to protect information, but no method of transmission over the internet is completely secure.</p>
<h3>8. Changes</h3>
<p>We may update this policy. The date at the top shows when it last changed.</p>
<h3>9. Contact</h3>
<p>Questions about privacy: <span class="mono">${SITE.email}</span>.</p>`},
terms:{t:"Terms of Use",b:`
<p class="meta">Last updated: ${SITE.updated}</p>
<p>By using ${SITE.domain} you agree to these terms. If you do not agree, please do not use the Site.</p>
<h3>1. Use of the Site</h3>
<p>The Site is provided for personal, non-commercial information and entertainment. You agree not to misuse it, including by attempting to disrupt it, scraping it at a volume that degrades service, or using it for unlawful purposes.</p>
<h3>2. Content and copyright</h3>
<p>The design, text, charts, graphics, logo and arrangement of the Site are © ${new Date().getFullYear()} ${SITE.name} unless stated otherwise. Factual sports data such as results and times are not owned by us, but our compilation and presentation of it is. You may share links and quote small extracts with credit to ${SITE.name}. Please do not republish substantial parts of the Site without permission.</p>
<h3>3. Third-party material</h3>
<p>Some material is used under licence or credited to its source, such as circuit geometry from TracingInsights F1 telemetry data (Apache 2.0 licence), with historical results from F1DB (CC BY 4.0). Trademarks belong to their respective owners; see the <a href="${H("disclaimer")}" data-go="disclaimer">disclaimer</a>.</p>
<h3>4. Accuracy</h3>
<p>We aim for accuracy but provide the Site "as is" without warranties of any kind. Results can change after official decisions. Do not rely on the Site for betting or other financial decisions.</p>
<h3>5. Links and advertising</h3>
<p>The Site may contain links to other websites and display third-party advertising. We are not responsible for the content or practices of third-party sites or advertisers.</p>
<h3>6. Limitation of liability</h3>
<p>To the fullest extent permitted by law, ${SITE.name} is not liable for any indirect or consequential loss arising from use of the Site.</p>
<h3>7. Changes</h3>
<p>We may update these terms at any time. Continued use of the Site means you accept the current version.</p>
<h3>8. Contact</h3>
<p><span class="mono">${SITE.email}</span></p>`},
disclaimer:{t:"Disclaimer & Copyright",b:`
<h3>Unofficial site</h3>
<p>${SITE.name} is an unofficial fan website. It is not associated in any way with the Formula 1 companies. F1, FORMULA ONE, FORMULA 1, FIA FORMULA ONE WORLD CHAMPIONSHIP, GRAND PRIX and related marks are trademarks of Formula One Licensing B.V. Team names, driver names and other marks belong to their respective owners and are used only to identify them.</p>
<h3>No official logos or imagery</h3>
<p>We do not use official F1, team or sponsor logos, photographs or broadcast imagery. Team colours are approximations used to tell teams apart in tables and charts. Circuit maps are drawn from open car telemetry data and are not official track maps.</p>
<h3>Data sources and credits</h3>
<ul><li>Race classifications, qualifying, practice, starting grids and session times: compiled from official published results and timing.</li>
<li>Results, qualifying, sprint results, championship standings and the race schedule: Jolpica F1 API (successor to the Ergast API).</li> <li>Lap-by-lap positions: <a href="https://github.com/TracingInsights" target="_blank" rel="noopener">TracingInsights</a> timing data (Apache-2.0), and <a href="https://openf1.org" target="_blank" rel="noopener">OpenF1</a> for new races.</li> <li>Practice and sprint qualifying classifications, lap timing, safety car, virtual safety car and red flag periods, and session times: <a href="https://openf1.org" target="_blank" rel="noopener">OpenF1</a> (openf1.org).</li> <li>Tyre strategy: <a href="https://github.com/TracingInsights" target="_blank" rel="noopener">TracingInsights</a>, from the official F1 timing feed (Apache-2.0).</li>
<li>Circuit maps: drawn from <a href="https://github.com/TracingInsights" target="_blank" rel="noopener">TracingInsights</a> car telemetry (Apache-2.0).</li> <li>Past seasons (archive, 1950–2025) and the History page: <a href="https://github.com/f1db/f1db" target="_blank" rel="noopener">F1DB</a>, CC BY 4.0.</li> <li>Circuit track maps (History · Circuits): F1DB circuit outlines by <a href="https://github.com/julesr0y" target="_blank" rel="noopener">Jules Roy</a>, CC BY 4.0.</li> <li>Grand Prix racing 1946–1949: the 1946–1949 Grand Prix season pages on <a href="https://en.wikipedia.org/wiki/1949_Grand_Prix_season" target="_blank" rel="noopener">Wikipedia</a>, CC BY-SA 4.0.</li> <li>Country flags: <a href="https://github.com/lipis/flag-icons" target="_blank" rel="noopener">flag-icons</a>, MIT licence.</li>
<li>Tyre compound selections and weekend forecasts: published team and supplier race previews.</li>
<li>Fonts: Big Shoulders Display, IBM Plex Sans Condensed and IBM Plex Mono via Google Fonts (SIL Open Font Licence).</li></ul>
<h3>Copyright</h3>
<p>© ${new Date().getFullYear()} ${SITE.name}. Original text, design, charts and the ${SITE.name} logo are protected by copyright. If you believe something on the Site infringes your rights, email <span class="mono">${SITE.email}</span> with details and we will review it promptly.</p>
<h3>Accuracy</h3>
<p>Information is provided for general interest and may contain errors or be superseded by official decisions. It should not be used for betting.</p>`},
contact:{t:"Contact",b:`
<p class="lead">Spotted an error, have a suggestion or want to get in touch about the site?</p>
<div class="contact-card"><span class="lbl">Email</span><b class="mono" id="cmail">${SITE.email}</b><button class="navbtn" data-copy="${SITE.email}">Copy address</button></div>
<p>For corrections, please include the round, the session and what you think is wrong. We usually reply within a few days.</p>
<p>Follow us: <a class="walink2" href="${SITE.whatsapp}" target="_blank" rel="noopener" data-wa="contact">WhatsApp channel</a> (Track Almanac | F1 Stats) · <a class="walink2 iglink2" href="${SITE.instagram}" target="_blank" rel="noopener" data-ig="contact">Instagram</a> (${SITE.instagramHandle}).</p>
<p>For privacy requests, see our <a href="${H("privacy")}" data-go="privacy">Privacy Policy</a>.</p>`},
sitemap:{t:"Site map",b:`
<ul class="smap">
<li><a href="${H("season")}" data-go="season">2026 Season</a> · calendar, next race, standings, race cards</li>
<li><a href="${H("championship")}" data-go="championship">2026 Championship</a> · points progression, results grids, statistics</li>
<li><a href="${H("drivers")}" data-go="drivers">2026 Drivers</a> · ${[...grid26,...subs26].map(d=>`<a href="${H("driver-"+bioOf(d[0]).code)}">${esc(sur(d[0]))}</a>`).join(" · ")}</li>
<li><a href="${H("teams")}" data-go="teams">2026 Teams</a> · ${CONSTRUCTORS.map(c=>`<a href="${H("team-"+TEAMBIO[c[0]].key)}">${esc(TEAMBIO[c[0]].name)}</a>`).join(" · ")}</li>
<li>Races: ${RACES.filter(r=>r.res).map(r=>`<a href="${H("detail-"+r.r)}" data-detail="${r.r}">R${r.r} ${esc(r.short.replace(" (Sepang)",""))}</a>`).join(" · ")}</li>
<li><a href="${H("archive")}" data-go="archive">Archive</a>: ${Object.keys(ARCHIVE).sort((a,b)=>b-a).map(y=>`<a href="${H("archive-"+y)}" data-year="${y}">${y}</a>`).join(" · ")}</li>
<li><a href="${H("about")}" data-go="about">About</a> · <a href="${H("contact")}" data-go="contact">Contact</a> · <a href="${H("privacy")}" data-go="privacy">Privacy</a> · <a href="${H("terms")}" data-go="terms">Terms</a> · <a href="${H("disclaimer")}" data-go="disclaimer">Disclaimer &amp; copyright</a></li></ul>`}
};
/* ---------- HISTORY: every driver since 1950, champions, records, countries (data in /data/history.json) ---------- */
let HIST=null,HISTLOAD=null;
const HS={q:"",cc:"",era:"",show:"all",sort:"w",dir:-1,limit:60,rcat:0,rmore:{}};
function loadHist(){if(HIST)return Promise.resolve(HIST);if(!HISTLOAD)HISTLOAD=fetch(`/data/history.json?v=${HISTV}`).then(r=>{if(!r.ok)throw new Error(r.status);return r.json();}).then(j=>{HIST=j;HIST.by={};j.drivers.forEach(d=>{HIST.by[d.i]=d;d._q=d.n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");});HIST.byid={};j.drivers.forEach(d=>HIST.byid[d.id]=d);return j;}).catch(e=>{HISTLOAD=null;const n=$(".hist .hload");if(n)n.textContent="The history data could not be loaded. Check your connection and reload the page.";throw e;});return HISTLOAD;}
const hn=v=>v==null||v===""?"—":typeof v==="number"?(Number.isInteger(v)?v.toLocaleString("en-GB"):v.toLocaleString("en-GB",{maximumFractionDigits:2})):esc(v);
const hdl=i=>{const d=HIST.by[i];return d?`<button class="hdl" data-hd="${d.i}">${flagOf(d.cc)} ${esc(d.n)}</button>`:"";};
const hcc=cc=>(HIST.ccn||{})[cc]||cc||"";
const gpS=g=>esc(g).replace(/ Grand Prix$/," GP");
function viewHistory(){
  const jump=[["h-champs","Champions by year"],["h-all","All champions"],["h-rec","Records"],["h-drv","All drivers"],["h-cty","By country"]];
  const head=`<div class="pagehead"><div><span class="lbl">Formula 1 history</span><h2 class="h1">Drivers</h2>
    <p>${HIST?`Every driver to enter a World Championship race since 1950: <b>${HIST.drivers.length.toLocaleString("en-GB")}</b> drivers across <b>${HIST.races.toLocaleString("en-GB")}</b> races, up to the ${HIST.upto[0]} season's round ${HIST.upto[1]}.`:"Every driver to enter a World Championship race since 1950."} Select a driver for their career card.</p>${htabs("d")}</div></div>`;
  if(!HIST)return `<div class="hist">${head}<p class="note2 hload">Loading every driver since 1950…</p></div>`;
  return `<div class="hist">${head}
  <nav class="jump hjump" aria-label="Sections">${jump.map(([id,t])=>`<a href="#${id}" data-hj="${id}">${t}</a>`).join("")}</nav>
  <section class="dsec" id="h-champs"><div class="sec"><h2>World champions by year</h2><span class="lbl">Top three and where the title was won</span></div>${histChamps()}</section>
  <section class="dsec" id="h-all"><div class="sec"><h2>All world champions</h2><span class="lbl">${HIST.drivers.filter(d=>d.t).length} drivers · most titles first</span></div>${histAllChamps()}</section>
  <section class="dsec" id="h-rec"><div class="sec"><h2>Records</h2><span class="lbl">All-time, World Championship races</span></div><div id="h-recs">${histRecords()}</div></section>
  <section class="dsec" id="h-drv"><div class="sec"><h2>All drivers</h2><span class="lbl" id="h-count">${histFiltered().length.toLocaleString("en-GB")} drivers</span></div>${histControls()}<div id="h-list">${histList()}</div></section>
  <section class="dsec" id="h-cty"><div class="sec"><h2>By country</h2><span class="lbl">${HIST.countries.length} nationalities · select one to list its drivers</span></div>${histCountries()}</section>
  <p class="note2">Data: <a href="https://github.com/f1db/f1db" target="_blank" rel="noopener">F1DB</a> (CC BY 4.0) up to ${HIST.upto[0]} round ${HIST.upto[1]}, with later ${HIST.now} rounds added from this site's results. Counts cover World Championship races only, including the Indianapolis 500 from 1950 to 1960. A shared drive counts as a start for each driver. Points are the points scored (before dropped scores were removed in older seasons); champions' points are the official totals.</p></div>`;}
function histChamps(){
  const rows=[...HIST.champs].reverse().map(c=>{const [a,b,t]=c.top;
    const won=c.done?(c.dec?`${flagOf(c.dec[3])} ${gpS(c.dec[0])} <small>R${c.dec[1]} of ${c.rounds}${c.left?` · ${c.left} race${c.left>1?"s":""} to spare`:" · final round"}</small>`:"—"):`<span class="tag sig" style="margin:0">In progress</span> <small>${c.rounds} rounds run</small>`;
    return `<tr${c.done?"":` class="live"`}><td class="n"><b>${c.y}</b></td><td>${hdl(a[0])}<small class="tm">${esc(a[1])}</small></td><td class="n">${hn(a[2])}</td><td class="n">${a[3]}</td>
      <td>${b?hdl(b[0]):""}<small class="tm">${b?hn(b[2])+" pts":""}</small></td><td>${t?hdl(t[0]):""}<small class="tm">${t?hn(t[2])+" pts":""}</small></td><td>${won}</td><td class="n">${c.margin!=null?hn(c.margin)+(c.final===false?' <small class="tm">so far</small>':""):"—"}</td></tr>`;}).join("");
  return `<div class="tw"><table class="t htab"><thead><tr><th class="n">Year</th><th>${HIST.done?"Champion":"Champion · leader"}</th><th class="n">Pts</th><th class="n">Wins</th><th>Runner-up</th><th>Third</th><th>Title won at</th><th class="n">Margin</th></tr></thead><tbody>${rows}</tbody></table></div>`;}
function histAllChamps(){
  const ch=HIST.drivers.filter(d=>d.t).sort((a,b)=>b.t-a.t||a.ty[0]-b.ty[0]);
  return `<div class="hchamps">${ch.map(d=>`<button class="hch" data-hd="${d.i}"><span class="t">${d.t}<small>title${d.t>1?"s":""}</small></span><span class="nm">${flagOf(d.cc)} <b>${esc(d.n)}</b><small>${d.ty.join(" · ")}</small></span></button>`).join("")}</div>`;}
function histRecords(){const R=HIST.records,c=R[HS.rcat]||R[0];
  const val=(v,u)=>typeof v==="string"?esc(v):u==="%"?hn(v)+"%":hn(v);
  return `<div class="dsort hrcat" role="group" aria-label="Record type">${R.map((x,k)=>`<button data-rcat="${k}" aria-pressed="${k===HS.rcat}">${esc(x.cat)}</button>`).join("")}</div>
  <div class="hrecs">${c.items.map((it,k)=>{const key=HS.rcat+":"+k,more=HS.rmore[key],rows=it.rows.slice(0,more?10:5);let rank=0,prev=null;
    return `<div class="hrec"><h3>${esc(it.t)}</h3><ol>${rows.map((r,j)=>{if(r[1]!==prev){rank=j+1;prev=r[1];}return `<li><span class="rk">${rank}</span><span class="who">${hdl(r[0])}${r[2]?`<small>${esc(r[2])}</small>`:""}</span><b class="v">${val(r[1],it.u)}</b></li>`;}).join("")}</ol>
      ${it.rows.length>5?`<button class="hmore" data-rmore="${key}">${more?"Show top 5":"Show top 10"}</button>`:""}</div>`;}).join("")}</div>`;}
const HCOLS=[["n","Driver"],["cc","Country"],["y","Years"],["s","Starts"],["w","Wins"],["p","Podiums"],["pl","Poles"],["fl","Fastest laps"],["pts","Points"],["t","Titles"]];
function histControls(){const ccs=[...HIST.countries].sort((a,b)=>a.n.localeCompare(b.n));
  const eras=[];for(let y=1950;y<=HIST.now;y+=10)eras.push(y);
  return `<div class="hctl"><label class="hsearch"><span class="lbl">Search</span><input id="hq" type="search" placeholder="Driver name…" autocomplete="off" value="${esc(HS.q)}"></label>
   <label><span class="lbl">Country</span><select id="hcc"><option value="">All countries</option>${ccs.map(c=>`<option value="${c.cc}"${HS.cc===c.cc?" selected":""}>${esc(c.n)} (${c.d})</option>`).join("")}</select></label>
   <label><span class="lbl">Raced in</span><select id="hera"><option value="">Any decade</option>${eras.map(y=>`<option value="${y}"${String(HS.era)===String(y)?" selected":""}>${y}s</option>`).join("")}</select></label>
   <div><span class="lbl">Show</span><div class="dsort hshow" role="group">${[["all","All"],["win","Winners"],["champ","Champions"],["act",HIST.now+" grid"]].map(([k,n])=>`<button data-hshow="${k}" aria-pressed="${HS.show===k}">${n}</button>`).join("")}</div></div></div>`;}
function histFiltered(){const q=HS.q.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
  let L=HIST.drivers.filter(d=>(!q||d._q.includes(q))&&(!HS.cc||d.cc===HS.cc||d.cc2===HS.cc)&&(!HS.era||(d.y&&d.y[0]<=+HS.era+9&&d.y[1]>=+HS.era))&&(HS.show==="all"||(HS.show==="win"&&d.w)||(HS.show==="champ"&&d.t)||(HS.show==="act"&&d.act)));
  const k=HS.sort,dir=HS.dir,get=d=>k==="y"?(d.y?d.y[0]:9999):k==="cc"?hcc(d.cc):d[k];
  L.sort((a,b)=>{const x=get(a),y=get(b);const c=typeof x==="string"?x.localeCompare(y):(x||0)-(y||0);return c*dir||b.w-a.w||b.s-a.s||a.n.localeCompare(b.n);});
  return L;}
function histList(){HIST.drivers.forEach(d=>{if(!d._q)d._q=d.n.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");});
  const L=histFiltered(),shown=L.slice(0,HS.limit),c=$("#h-count");if(c)c.textContent=`${L.length.toLocaleString("en-GB")} driver${L.length===1?"":"s"}`;
  const th=HCOLS.map(([k,n])=>`<th${k==="n"||k==="cc"||k==="y"?"":` class="n"`}><button data-hsort="${k}" aria-sort="${HS.sort===k?(HS.dir<0?"descending":"ascending"):"none"}">${n}${HS.sort===k?(HS.dir<0?" ↓":" ↑"):""}</button></th>`).join("");
  const rows=shown.map(d=>`<tr data-hd="${d.i}" class="go"><td>${flagOf(d.cc)} <b>${esc(d.n)}</b>${d.act?` <span class="hnow">${HIST.now}</span>`:""}</td><td style="color:var(--ink-2)">${esc(hcc(d.cc))}</td><td class="m">${d.y?(d.y[0]===d.y[1]?d.y[0]:d.y[0]+"–"+String(d.y[1]).slice(-2)):"—"}</td>
    <td class="n">${hn(d.s)}</td><td class="n">${d.w?`<b>${d.w}</b>`:"0"}</td><td class="n">${d.p}</td><td class="n">${d.pl}</td><td class="n">${d.fl}</td><td class="n">${hn(d.pts)}</td><td class="n">${d.t?`<b>${d.t}</b>`:"0"}</td></tr>`).join("");
  return L.length?`<div class="tw"><table class="t htab hdrv"><thead><tr>${th}</tr></thead><tbody>${rows}</tbody></table></div>
    ${L.length>HS.limit?`<div class="hmorebar"><span>Showing ${HS.limit} of ${L.length.toLocaleString("en-GB")}</span><button class="navbtn" data-hlimit="${HS.limit+100}">Show 100 more</button><button class="navbtn" data-hlimit="99999">Show all</button></div>`:""}`
    :`<p class="note2">No driver matches. <button class="hmore" data-hreset>Clear the search and filters</button></p>`;}
function histCountries(){
  return `<div class="tw"><table class="t htab"><thead><tr><th>Country</th><th class="n">Drivers</th><th class="n">Starts</th><th class="n">Winners</th><th class="n">Wins</th><th class="n">Podiums</th><th class="n">Poles</th><th class="n">Titles</th><th>Champions</th><th>Most wins</th></tr></thead><tbody>
  ${HIST.countries.map(c=>`<tr class="go" data-hcty="${c.cc}"><td>${flagOf(c.cc)} <b>${esc(c.n)}</b></td><td class="n">${c.d}</td><td class="n">${hn(c.st)}</td><td class="n">${c.winners}</td><td class="n">${c.w?`<b>${c.w}</b>`:"0"}</td><td class="n">${c.p}</td><td class="n">${c.pl}</td><td class="n">${c.t?`<b>${c.t}</b>`:"0"}</td>
    <td class="hcn">${c.champs.length?c.champs.map(([i,t])=>`${esc(HIST.by[i].n)}${t>1?` (${t})`:""}`).join(", "):'<span style="color:var(--ink-3)">—</span>'}</td><td class="hcn">${c.best?`${esc(HIST.by[c.best[0]].n)} (${c.best[1]})`:'<span style="color:var(--ink-3)">—</span>'}</td></tr>`).join("")}</tbody></table></div>`;}
function histRefresh(){const l=$("#h-list");if(l)l.innerHTML=histList();}
/* career card for one driver */
function openHDriver(i){const d=HIST.by[i];if(!d)return;
  const seq=($("#h-list")?[...document.querySelectorAll("#h-list tr[data-hd]")].map(x=>+x.dataset.hd):[]);const k=seq.indexOf(d.i);
  const pv=k>0?`<button class="navbtn" data-hd="${seq[k-1]}">← ${esc(HIST.by[seq[k-1]].n.split(" ").slice(-1)[0])}</button>`:`<span></span>`;
  const nx=k>=0&&k<seq.length-1?`<button class="navbtn" data-hd="${seq[k+1]}">${esc(HIST.by[seq[k+1]].n.split(" ").slice(-1)[0])} →</button>`:`<span></span>`;
  const bio=d.ab&&BIO[d.ab]&&BIO[d.ab].name&&norm(BIO[d.ab].name)===norm(d.n)?BIO[d.ab]:null,tc=d.t?"var(--signal)":"var(--ink-3)";
  const ldate=s=>s?new Date(s+"T12:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}):"—";
  const ageAt=(a,b)=>{if(!a)return null;const x=new Date(a+"T12:00:00Z"),y=b?new Date(b+"T12:00:00Z"):new Date();let n=y.getUTCFullYear()-x.getUTCFullYear();if(y.getUTCMonth()<x.getUTCMonth()||(y.getUTCMonth()===x.getUTCMonth()&&y.getUTCDate()<x.getUTCDate()))n--;return n;};
  const pct=(a,b)=>b?Math.round(1000*a/b)/10+"%":"—";
  const S=[["Starts",d.s,d.e!==d.s?`${d.e} entries`:""],["Wins",d.w,d.s?pct(d.w,d.s)+" of starts":""],["Podiums",d.p,d.s?pct(d.p,d.s):""],["Poles",d.pl,""],["Fastest laps",d.fl,""],["Points",d.pts,""],
    ["World titles",d.t,d.ty.join(", ")],["Best in title race",d.bcp?ordn(d.bcp):"—",""],["Best finish",d.br?ordn(d.br):"—",""],["Best grid",d.bg?ordn(d.bg):"—",""],["Seasons",d.ns,d.y?(d.y[0]===d.y[1]?String(d.y[0]):d.y[0]+"–"+d.y[1]):""],["Laps raced",d.laps,""]];
  if(d.ss)S.push(["Sprint wins",d.sw,`${d.ss} sprint${d.ss>1?"s":""}`]);if(d.gs)S.push(["Grand slams",d.gs,"pole, win, fastest lap, led every lap"]);
  const inner=`<div class="mhero hhero${bio?"":" nophoto"}">${bio?`<div class="ph">${pimg(d.ab,d.n)}</div>`:""}
   <div class="tx">${d.no?`<span class="bign">${esc(d.no)}</span>`:""}<span class="lbl">${flagOf(d.cc)} ${esc(hcc(d.cc))}${d.cc2?` · ${flagOf(d.cc2)} ${esc(hcc(d.cc2))}`:""}${d.ab?` · ${esc(d.ab)}`:""}</span>
    <h2><small>${esc(d.n.split(" ").slice(0,-1).join(" "))}</small>${esc(d.n.split(" ").slice(-1)[0])}</h2>
    <div>${d.t?`<b style="color:var(--signal)">${d.t}× World Champion</b> · `:""}${d.y?(d.y[0]===d.y[1]?`Raced in ${d.y[0]}`:`Raced ${d.y[0]}–${d.y[1]}`):""}${d.act?` · on the ${HIST.now} grid`:""}</div></div></div>
  <div class="mb">
   <div><div class="mh"><h3>Career</h3><span class="lbl">World Championship races</span></div><div class="facts hstats">${S.map(([l,v,s])=>`<div><span class="lbl">${l}</span><b>${typeof v==="number"?hn(v):esc(v)}</b>${s?`<small>${esc(s)}</small>`:""}</div>`).join("")}</div></div>
   <div><div class="mh"><h3>Profile</h3></div><div class="facts">
    <div><span class="lbl">Born</span><b>${ldate(d.dob)}</b>${d.pob?`<small>${esc(d.pob)}${d.cob&&d.cob!==d.cc?", "+esc(hcc(d.cob)):""}</small>`:""}</div>
    ${d.dod?`<div><span class="lbl">Died</span><b>${ldate(d.dod)}</b><small>aged ${ageAt(d.dob,d.dod)}</small></div>`:d.dob?`<div><span class="lbl">Age</span><b>${ageAt(d.dob)}</b></div>`:""}
    <div style="grid-column:1/-1"><span class="lbl">Teams</span><b style="font-weight:500">${d.teams.map(esc).join(" · ")||"—"}</b></div></div></div>
   ${d.facts.length?`<div><div class="mh"><h3>Achievements & facts</h3></div><ul class="hfacts">${d.facts.map(f=>`<li>${esc(f)}</li>`).join("")}</ul></div>`:""}
   <div class="mlinks"><a class="navbtn" href="/history/drivers/${esc(d.id)}/">Full career page: every season and win →</a>${bio?`<button class="navbtn sig" data-driver="${esc(d.ab)}">${HIST.now} season profile →</button>`:""}</div>
  </div>`;
  modalShell("history",inner,tc,pv,nx);document.title=`${d.n}: F1 Career Stats, Wins & Results | Track Almanac`;setKey("history-"+d.id);}
const ordn=n=>n+(n%100>=11&&n%100<=13?"th":({1:"st",2:"nd",3:"rd"}[n%10]||"th"));
/* ---------- HISTORY · CONSTRUCTORS: constructors' champions, every team, engine makers, records ---------- */
const CS={q:"",cc:"",era:"",show:"all",sort:"w",dir:-1,limit:60,rcat:0,rmore:{},esort:"w",edir:-1};
const htabs=m=>`<div class="htabs" role="tablist" aria-label="History sections"><a href="${H("history")}" data-go="history" role="tab" aria-selected="${m==="d"}">Drivers</a><a href="${H("hcons")}" data-go="hcons" role="tab" aria-selected="${m==="c"}">Constructors</a><a href="${H("hcirc")}" data-go="hcirc" role="tab" aria-selected="${m==="r"}">Circuits</a><a href="${H("hregs")}" data-go="hregs" role="tab" aria-selected="${m==="g"}">Regulations</a></div>`;
const tcl=i=>{const t=HIST.tby[i];return t?`<button class="hdl" data-ht="${t.i}"><span class="sw" style="background:${hcol(t.id,t.y?t.y[1]:2025)}"></span>${esc(t.n2||t.n)}</button>`:"";};
const ecl=i=>{const e=HIST.eby[i];return e?`<button class="hdl" data-he="${e.i}">${flagOf(e.cc)} ${esc(e.n)}</button>`:"";};
function histIndexTeams(){if(HIST.tby)return;HIST.tby={};HIST.tbyid={};HIST.teams.forEach(t=>{HIST.tby[t.i]=t;HIST.tbyid[t.id]=t;t._q=t.n.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"")+" "+(t.full||"").toLowerCase();});
  HIST.eby={};HIST.ebyid={};HIST.engines.forEach(e=>{HIST.eby[e.i]=e;HIST.ebyid[e.id]=e;});}
function viewCons(){histIndexTeams();
  const jump=[["c-champs","Champions by year"],["c-all","All champions"],["c-rec","Records"],["c-list","All constructors"],["c-eng","Engine makers"],["c-cty","By country"]];
  const nch=HIST.teams.filter(t=>t.t).length;
  return `<div class="hist" data-mode="c"><div class="pagehead"><div><span class="lbl">Formula 1 history</span><h2 class="h1">Constructors</h2>
    <p>Every team to enter a World Championship race since 1950: <b>${HIST.teams.length}</b> constructors and <b>${HIST.engines.length}</b> engine makers. The constructors' championship began in 1958. Select a team or engine for its card.</p>${htabs("c")}</div></div>
  <nav class="jump hjump" aria-label="Sections">${jump.map(([id,t])=>`<a href="#${id}" data-hj="${id}">${t}</a>`).join("")}</nav>
  <section class="dsec" id="c-champs"><div class="sec"><h2>Constructors' champions by year</h2><span class="lbl">Since 1958 · top three and where the title was won</span></div>${consChamps()}</section>
  <section class="dsec" id="c-all"><div class="sec"><h2>All constructors' champions</h2><span class="lbl">${nch} teams · most titles first</span></div>${consAllChamps()}</section>
  <section class="dsec" id="c-rec"><div class="sec"><h2>Records</h2><span class="lbl">Teams and engines, World Championship races</span></div><div id="c-recs">${consRecords()}</div></section>
  <section class="dsec" id="c-list"><div class="sec"><h2>All constructors</h2><span class="lbl" id="c-count">${consFiltered().length} teams</span></div>${consControls()}<div id="c-tlist">${consList()}</div></section>
  <section class="dsec" id="c-eng"><div class="sec"><h2>Engine makers</h2><span class="lbl">${HIST.engines.length} manufacturers · select a column to sort</span></div><div id="c-elist">${engList()}</div></section>
  <section class="dsec" id="c-cty"><div class="sec"><h2>By country</h2><span class="lbl">Where the teams are based · select one to list its teams</span></div>${consCountries()}</section>
  <p class="note2">Data: <a href="https://github.com/f1db/f1db" target="_blank" rel="noopener">F1DB</a> (CC BY 4.0) up to ${HIST.upto[0]} round ${HIST.upto[1]}, with later ${HIST.now} rounds added from this site's results. A team counts once per race however many cars it ran; podiums count cars. Points are official constructors' championship points, so teams have none before 1958. Teams that changed name are listed under each name; a team's card shows its history. In the 1950s and 60s the title went to a chassis-engine pairing (e.g. Cooper-Climax); it is counted for the chassis maker here, and for the engine in the engine records.</p></div>`;}
/* tyre supplier badge: P = Pirelli, B = Bridgestone, G = Goodyear, MI = Michelin, D = Dunlop, F = Firestone … */
const TYAB={Pirelli:"P",Bridgestone:"B",Goodyear:"G",Michelin:"MI",Dunlop:"D",Firestone:"F",Continental:"C",Englebert:"E",Avon:"A"};
const tyb=n=>`<span class="tyb" title="${esc(n)}">${TYAB[n]||esc(n.slice(0,2))}</span>`;
function consChamps(){
  const pc=v=>v==null?"—":v.toFixed(2);
  const rows=[...HIST.cchamps].reverse().map(c=>{const [a,b,t]=c.top,d=c.d||{drv:[],tyre:[]},T=HIST.tby[a[0]]||{};
    const won=c.done?(c.dec?`<span class="nw">Race ${c.dec[1]} of ${c.rounds}</span><small class="tm">${flagOf(c.dec[3])} ${gpS(c.dec[0])}</small>`:"—"):`<span class="tag sig" style="margin:0">In progress</span><small class="tm">${c.rounds} rounds run</small>`;
    const one=([i,no,n,sub])=>{const x=HIST.by[i];if(!x)return "";const star=c.dch&&c.dch[0]===i&&c.done;
      return `<div class="hdv${sub?" sub":""}">${sub?"(":""}<button class="hdl" data-hd="${i}">${esc(x.n)}</button>${sub?")":""}${star?`<span class="star" title="Drivers' champion">*</span>`:""}</div>`;};
    /* 1950s-60s customer cars: many privateers raced the champion's chassis; show the regulars and the first stand-ins */
    const reg=d.drv.filter(x=>!x[3]),sub=d.drv.filter(x=>x[3]),show=[...reg,...sub.slice(0,2)],rest=sub.slice(2);
    const drv=show.map(one).join("")+(rest.length?`<div class="hdvx" hidden>${rest.map(one).join("")}</div><button class="hmore" data-ccx>+${rest.length} more</button>`:"");
    return `<tr${c.done?"":` class="live"`}><td class="n yr"><b>${c.y}</b></td>
      <td class="nw">${flagOf(c.cc)} ${tcl(a[0])}</td><td class="nw">${c.eng?`${flagOf(c.eng[1])} ${esc(c.eng[0])}`:"—"}</td>
      <td class="hdrvs">${drv}</td><td class="n">${d.poles}</td><td class="n">${d.wins}</td><td class="n">${d.pod}</td><td class="n">${d.fl}</td>
      <td class="n"><b>${hn(a[2])}</b></td><td class="n">${pc(d.pct)}</td><td>${won}</td><td class="n">${c.margin!=null?hn(c.margin):"—"}</td>
      <td class="nw">${b?tcl(b[0]):""}<small class="tm">${b?hn(b[2])+" pts":""}</small></td><td class="nw">${t?tcl(t[0]):""}<small class="tm">${t?hn(t[2])+" pts":""}</small></td></tr>`;}).join("");
  return `<div class="tw hwide"><table class="t htab hcc"><thead><tr><th class="n yr">Season</th><th>Chassis</th><th>Engine</th><th>Drivers</th><th class="n">Poles</th><th class="n">Wins</th><th class="n">Podiums</th><th class="n">Fastest laps</th><th class="n">Points</th><th class="n" title="Share of the points the team could have scored">% points</th><th>Clinched</th><th class="n">Margin</th><th>Runner-up</th><th>Third</th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="note2">* Drivers' champion. A name in brackets is a stand-in who raced a third of the season or less. % points is the share of the points the team could have scored: 1958–1978 only a team's best-placed car scored and only its best results counted, so it is out of those; from 1979 it is out of first and second in every race, plus sprints and the fastest-lap point (2019–2024), with half-points and double-points races allowed for.</p>`;}
function consAllChamps(){const ch=HIST.teams.filter(t=>t.t).sort((a,b)=>b.t-a.t||a.ty[0]-b.ty[0]);
  return `<div class="hchamps">${ch.map(t=>`<button class="hch" data-ht="${t.i}" style="--tc:${hcol(t.id,t.ty[t.ty.length-1])}"><span class="t">${t.t}<small>title${t.t>1?"s":""}</small></span><span class="nm">${flagOf(t.cc)} <b>${esc(t.n2||t.n)}</b><small>${t.ty.join(" · ")}</small></span></button>`).join("")}</div>`;}
function consRecords(){const R=HIST.crec,c=R[CS.rcat]||R[0];
  const val=(v,u)=>typeof v==="string"?esc(v):u==="%"?hn(v)+"%":hn(v);
  return `<div class="dsort hrcat" role="group" aria-label="Record type">${R.map((x,k)=>`<button data-crcat="${k}" aria-pressed="${k===CS.rcat}">${esc(x.cat)}</button>`).join("")}</div>
  <div class="hrecs">${c.items.map((it,k)=>{const key=CS.rcat+":"+k,more=CS.rmore[key],rows=it.rows.slice(0,more?10:5);let rank=0,prev=null;
    return `<div class="hrec"><h3>${esc(it.t.replace(" (engine)",""))}</h3><ol>${rows.map((r,j)=>{if(r[1]!==prev){rank=j+1;prev=r[1];}return `<li><span class="rk">${rank}</span><span class="who">${it.k==="e"?ecl(r[0]):tcl(r[0])}${r[2]?`<small>${esc(r[2])}</small>`:""}</span><b class="v">${val(r[1],it.u)}</b></li>`;}).join("")}</ol>
      ${it.rows.length>5?`<button class="hmore" data-crmore="${key}">${more?"Show top 5":"Show top 10"}</button>`:""}</div>`;}).join("")}</div>`;}
const CCOLS=[["n","Team"],["cc","Country"],["y","Years"],["s","Races"],["w","Wins"],["o","1-2s"],["p","Podiums"],["pl","Poles"],["fl","Fastest laps"],["pts","Points"],["t","Titles"],["dt","Drivers' titles"]];
function consControls(){const ccs=[...new Map(HIST.teams.filter(t=>t.cc).map(t=>[t.cc,hcc(t.cc)])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));
  const eras=[];for(let y=1950;y<=HIST.now;y+=10)eras.push(y);
  return `<div class="hctl"><label class="hsearch"><span class="lbl">Search</span><input id="cq" type="search" placeholder="Team name…" autocomplete="off" value="${esc(CS.q)}"></label>
   <label><span class="lbl">Country</span><select id="ccc"><option value="">All countries</option>${ccs.map(([cc,n])=>`<option value="${cc}"${CS.cc===cc?" selected":""}>${esc(n)} (${HIST.teams.filter(t=>t.cc===cc).length})</option>`).join("")}</select></label>
   <label><span class="lbl">Raced in</span><select id="cera"><option value="">Any decade</option>${eras.map(y=>`<option value="${y}"${String(CS.era)===String(y)?" selected":""}>${y}s</option>`).join("")}</select></label>
   <div><span class="lbl">Show</span><div class="dsort hshow" role="group">${[["all","All"],["win","Winners"],["champ","Champions"],["act",HIST.now+" grid"]].map(([k,n])=>`<button data-cshow="${k}" aria-pressed="${CS.show===k}">${n}</button>`).join("")}</div></div></div>`;}
function consFiltered(){histIndexTeams();const q=CS.q.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
  const L=HIST.teams.filter(t=>(!q||t._q.includes(q))&&(!CS.cc||t.cc===CS.cc)&&(!CS.era||(t.y&&t.y[0]<=+CS.era+9&&t.y[1]>=+CS.era))&&(CS.show==="all"||(CS.show==="win"&&t.w)||(CS.show==="champ"&&t.t)||(CS.show==="act"&&t.act)));
  const k=CS.sort,dir=CS.dir,get=t=>k==="y"?(t.y?t.y[0]:9999):k==="cc"?hcc(t.cc):t[k];
  return L.sort((a,b)=>{const x=get(a),y=get(b);const c=typeof x==="string"?x.localeCompare(y):(x||0)-(y||0);return c*dir||b.w-a.w||b.s-a.s||a.n.localeCompare(b.n);});}
const yrs=y=>y?(y[0]===y[1]?String(y[0]):y[0]+"–"+String(y[1]).slice(-2)):"—";
function consList(){const L=consFiltered(),shown=L.slice(0,CS.limit),c=$("#c-count");if(c)c.textContent=`${L.length} team${L.length===1?"":"s"}`;
  const th=CCOLS.map(([k,n])=>`<th${k==="n"||k==="cc"||k==="y"?"":` class="n"`}><button data-csort="${k}" aria-sort="${CS.sort===k?(CS.dir<0?"descending":"ascending"):"none"}">${n}${CS.sort===k?(CS.dir<0?" ↓":" ↑"):""}</button></th>`).join("");
  const rows=shown.map(t=>`<tr data-ht="${t.i}" class="go"><td><span class="sw" style="background:${hcol(t.id,t.y?t.y[1]:2025)}"></span><b>${esc(t.n2||t.n)}</b>${t.act?` <span class="hnow">${HIST.now}</span>`:""}</td><td style="color:var(--ink-2)">${flagOf(t.cc)} ${esc(hcc(t.cc))}</td><td class="m">${yrs(t.y)}</td>
    <td class="n">${hn(t.s)}</td><td class="n">${t.w?`<b>${t.w}</b>`:"0"}</td><td class="n">${t.o}</td><td class="n">${t.p}</td><td class="n">${t.pl}</td><td class="n">${t.fl}</td><td class="n">${hn(t.pts)}</td><td class="n">${t.t?`<b>${t.t}</b>`:"0"}</td><td class="n">${t.dt||0}</td></tr>`).join("");
  return L.length?`<div class="tw"><table class="t htab hdrv hcons"><thead><tr>${th}</tr></thead><tbody>${rows}</tbody></table></div>
    ${L.length>CS.limit?`<div class="hmorebar"><span>Showing ${CS.limit} of ${L.length}</span><button class="navbtn" data-climit="${CS.limit+100}">Show 100 more</button><button class="navbtn" data-climit="99999">Show all</button></div>`:""}`
    :`<p class="note2">No team matches. <button class="hmore" data-creset>Clear the search and filters</button></p>`;}
const ECOLS=[["n","Engine maker"],["cc","Country"],["y","Years"],["s","Races"],["w","Wins"],["pl","Poles"],["p","Podiums"],["t","Constructors' titles"],["dt","Drivers' titles"],["nt","Teams"]];
function engList(){histIndexTeams();const k=CS.esort,dir=CS.edir,get=e=>k==="y"?(e.y?e.y[0]:9999):k==="cc"?hcc(e.cc):k==="nt"?e.teams.length:e[k];
  const L=[...HIST.engines].sort((a,b)=>{const x=get(a),y=get(b);const c=typeof x==="string"?x.localeCompare(y):(x||0)-(y||0);return c*dir||b.w-a.w||b.s-a.s||a.n.localeCompare(b.n);});
  const th=ECOLS.map(([k,n])=>`<th${k==="n"||k==="cc"||k==="y"?"":` class="n"`}><button data-esort="${k}" aria-sort="${CS.esort===k?(CS.edir<0?"descending":"ascending"):"none"}">${n}${CS.esort===k?(CS.edir<0?" ↓":" ↑"):""}</button></th>`).join("");
  return `<div class="tw"><table class="t htab hdrv"><thead><tr>${th}</tr></thead><tbody>${L.map(e=>`<tr data-he="${e.i}" class="go"><td><b>${esc(e.n)}</b>${e.act?` <span class="hnow">${HIST.now}</span>`:""}</td><td style="color:var(--ink-2)">${flagOf(e.cc)} ${esc(hcc(e.cc))}</td><td class="m">${yrs(e.y)}</td><td class="n">${hn(e.s)}</td><td class="n">${e.w?`<b>${e.w}</b>`:"0"}</td><td class="n">${e.pl}</td><td class="n">${e.p}</td><td class="n">${e.t?`<b>${e.t}</b>`:"0"}</td><td class="n">${e.dt||0}</td><td class="n">${e.teams.length}</td></tr>`).join("")}</tbody></table></div>`;}
function consCountries(){
  return `<div class="tw"><table class="t htab"><thead><tr><th>Country</th><th class="n">Teams</th><th class="n">Wins</th><th class="n">Poles</th><th class="n">Constructors' titles</th><th class="n">Drivers' titles</th><th>Most wins</th></tr></thead><tbody>
  ${HIST.tcountries.map(c=>`<tr class="go" data-ccty="${c.cc||""}"><td>${flagOf(c.cc)} <b>${esc(c.n||"—")}</b></td><td class="n">${c.c}</td><td class="n">${c.w?`<b>${c.w}</b>`:"0"}</td><td class="n">${c.pl}</td><td class="n">${c.t?`<b>${c.t}</b>`:"0"}</td><td class="n">${c.dt||0}</td><td class="hcn">${c.best?`${esc(HIST.tby[c.best[0]].n)} (${c.best[1]})`:'<span style="color:var(--ink-3)">—</span>'}</td></tr>`).join("")}</tbody></table></div>`;}
function consRefresh(){const l=$("#c-tlist");if(l)l.innerHTML=consList();}
/* team card */
function openHTeam(i){histIndexTeams();const t=HIST.tby[i];if(!t)return;
  const seq=[...document.querySelectorAll("#c-tlist tr[data-ht]")].map(x=>+x.dataset.ht),k=seq.indexOf(t.i);
  const pv=k>0?`<button class="navbtn" data-ht="${seq[k-1]}">← ${esc(HIST.tby[seq[k-1]].n2||HIST.tby[seq[k-1]].n)}</button>`:`<span></span>`;
  const nx=k>=0&&k<seq.length-1?`<button class="navbtn" data-ht="${seq[k+1]}">${esc(HIST.tby[seq[k+1]].n2||HIST.tby[seq[k+1]].n)} →</button>`:`<span></span>`;
  const tc=hcol(t.id,t.y?t.y[1]:2025),pct=(a,b)=>b?Math.round(1000*a/b)/10+"%":"—";
  const S=[["Races",t.s,t.e!==t.s?`${t.e} entries`:""],["Wins",t.w,t.s?pct(t.w,t.s)+" of races":""],["1-2 finishes",t.o,""],["Podiums",t.p,`${t.pr} races with a podium`],["Poles",t.pl,""],["Fastest laps",t.fl,""],
    ["Points",t.pts,t.y&&t.y[0]<1958?"constructors' championship since 1958":""],["Constructors' titles",t.t,t.ty.join(", ")],["Drivers' titles",t.dt,""],["Best in title race",t.bcp?ordn(t.bcp):"—",""],["Best finish",t.br?ordn(t.br):"—",""],["Seasons",t.ns,t.y?(t.y[0]===t.y[1]?String(t.y[0]):t.y[0]+"–"+t.y[1]):""],["Drivers",t.nd,""],["Laps raced",t.laps,""]];
  if(t.ss)S.push(["Sprint wins",t.sw,`${t.ss} sprint${t.ss>1?"s":""}`]);
  const inner=`<div class="mhero hhero nophoto"><div class="tx"><span class="lbl">${flagOf(t.cc)} ${esc(hcc(t.cc))}${t.full&&t.full!==t.n?` · ${esc(t.full)}`:""}</span>
    <h2>${esc(t.n)}</h2>
    <div>${t.t?`<b style="color:var(--signal)">${t.t}× Constructors' Champion</b> · `:""}${t.y?(t.y[0]===t.y[1]?`Raced in ${t.y[0]}`:`Raced ${t.y[0]}–${t.y[1]}`):""}${t.act?` · on the ${HIST.now} grid`:""}</div></div></div>
  <div class="mb">
   <div><div class="mh"><h3>Record</h3><span class="lbl">World Championship races</span></div><div class="facts hstats">${S.map(([l,v,s])=>`<div><span class="lbl">${l}</span><b>${typeof v==="number"?hn(v):esc(v)}</b>${s?`<small>${esc(s)}</small>`:""}</div>`).join("")}</div></div>
   ${t.dty.length?`<div><div class="mh"><h3>Drivers' champions</h3></div><div class="hchips">${t.dty.map(([y,i])=>`<button class="hchip" data-hd="${i}"><b>${y}</b> ${flagOf((HIST.by[i]||{}).cc)} ${esc((HIST.by[i]||{}).n||"")}</button>`).join("")}</div></div>`:""}
   ${t.top.length?`<div><div class="mh"><h3>Most wins for the team</h3></div><div class="hchips">${t.top.map(([i,n])=>`<button class="hchip" data-hd="${i}">${flagOf((HIST.by[i]||{}).cc)} ${esc((HIST.by[i]||{}).n||"")} <b>${n}</b></button>`).join("")}</div></div>`:""}
   <div><div class="mh"><h3>Engines</h3></div><div class="hchips">${t.eng.map(([n,a,b])=>{const e=HIST.engines.find(x=>x.n===n);return `<button class="hchip"${e?` data-he="${e.i}"`:""}>${esc(n)} <small>${a===b?a:a+"–"+String(b).slice(-2)}</small></button>`;}).join("")}</div></div>
   ${t.facts.length?`<div><div class="mh"><h3>Achievements & facts</h3></div><ul class="hfacts">${t.facts.map(f=>`<li>${esc(f)}</li>`).join("")}</ul></div>`:""}
  </div>`;
  modalShell("hcons",inner,tc,pv,nx);setKey("hcons-"+t.id);document.title=pageTitle("hcons-"+t.id);}
function openHEngine(i){histIndexTeams();const e=HIST.eby[i];if(!e)return;
  const seq=[...document.querySelectorAll("#c-elist tr[data-he]")].map(x=>+x.dataset.he),k=seq.indexOf(e.i);
  const pv=k>0?`<button class="navbtn" data-he="${seq[k-1]}">← ${esc(HIST.eby[seq[k-1]].n)}</button>`:`<span></span>`;
  const nx=k>=0&&k<seq.length-1?`<button class="navbtn" data-he="${seq[k+1]}">${esc(HIST.eby[seq[k+1]].n)} →</button>`:`<span></span>`;
  const pct=(a,b)=>b?Math.round(1000*a/b)/10+"%":"—";
  const S=[["Races",e.s,""],["Wins",e.w,e.s?pct(e.w,e.s)+" of races":""],["Podiums",e.p,""],["Poles",e.pl,""],["Fastest laps",e.fl,""],["Constructors' titles",e.t,e.ty.join(", ")],["Drivers' titles",e.dt,""],["Teams supplied",e.teams.length,""],["Seasons",e.ns,e.y?(e.y[0]===e.y[1]?String(e.y[0]):e.y[0]+"–"+e.y[1]):""]];
  const inner=`<div class="mhero hhero nophoto"><div class="tx"><span class="lbl">${flagOf(e.cc)} ${esc(hcc(e.cc))} · Engine maker</span><h2>${esc(e.n)}</h2>
    <div>${e.t?`<b style="color:var(--signal)">${e.t} constructors' title${e.t>1?"s":""}</b> · `:""}${e.y?(e.y[0]===e.y[1]?`Raced in ${e.y[0]}`:`Raced ${e.y[0]}–${e.y[1]}`):""}${e.act?` · on the ${HIST.now} grid`:""}</div></div></div>
  <div class="mb">
   <div><div class="mh"><h3>Record</h3><span class="lbl">World Championship races</span></div><div class="facts hstats">${S.map(([l,v,s])=>`<div><span class="lbl">${l}</span><b>${typeof v==="number"?hn(v):esc(v)}</b>${s?`<small>${esc(s)}</small>`:""}</div>`).join("")}</div></div>
   ${e.dty.length?`<div><div class="mh"><h3>Drivers' champions</h3></div><div class="hchips">${e.dty.map(([y,i])=>`<button class="hchip" data-hd="${i}"><b>${y}</b> ${flagOf((HIST.by[i]||{}).cc)} ${esc((HIST.by[i]||{}).n||"")}</button>`).join("")}</div></div>`:""}
   <div><div class="mh"><h3>Teams supplied</h3></div><div class="hchips">${e.teams.map(([n,a,b])=>{const t=HIST.teams.find(x=>x.n===n);return `<button class="hchip"${t?` data-ht="${t.i}"`:""}>${esc(n)} <small>${a===b?a:a+"–"+String(b).slice(-2)}</small></button>`;}).join("")}</div></div>
   ${e.facts.length?`<div><div class="mh"><h3>Achievements & facts</h3></div><ul class="hfacts">${e.facts.map(f=>`<li>${esc(f)}</li>`).join("")}</ul></div>`:""}
  </div>`;
  modalShell("hcons",inner,"var(--ink-3)",pv,nx);setKey("heng-"+e.id);document.title=pageTitle("heng-"+e.id);}
/* ---------- PREDICTOR GAME: /game/ pages. Firebase Auth + Firestore (lite) loaded on demand from /js/firebase-game.js.
   Scoring is done by scripts/score.py in the results workflow; season and race tables are static JSON in /data/game/. ---------- */
const GPTS=[5,3,2,1,1],GPOLE=3;
const GS={fb:null,loading:null,user:undefined,profile:undefined,stand:undefined,flash:-1,anim:0,goPicks:0,pend:0,ask:0,amode:"in",eopen:0,linkMsg:"",linkAlt:null,round:null,pick:null,sel:0,dirty:false,msg:"",tick:0,lb:null,lbr:{},leagues:null,league:null};
const GMAIL=()=>(typeof GAMECFG!=="undefined"&&GAMECFG.contact)||SITE.email;
const gameOn=()=>!!(typeof GAMECFG!=="undefined"&&GAMECFG.firebase&&GAMECFG.firebase.apiKey);
function gFB(){if(GS.fb)return Promise.resolve(GS.fb);if(!gameOn())return Promise.reject(new Error("not configured"));
  if(!GS.loading)GS.loading=import(`/js/firebase-game.js?v=${FBV}`).then(m=>{const app=m.initializeApp(GAMECFG.firebase),auth=m.getAuth(app),db=m.getFirestore(app);
    if(GAMECFG.emulator&&/^(localhost|127\.0\.0\.1)$/.test(location.hostname)){m.connectAuthEmulator(auth,"http://127.0.0.1:9099",{disableWarnings:true});m.connectFirestoreEmulator(db,"127.0.0.1",8080);}
    GS.fb={m,auth,db};
    m.onAuthStateChanged(auth,async u=>{if(!u||!GS.user||u.uid!==GS.user.uid){GS.stand=undefined;GS._standFor=null;}
      GS.user=u||null;GS.profile=undefined;GS.amode="in";if(u){try{const s=await m.getDoc(m.doc(db,"users",u.uid));GS.profile=s.exists()?s.data():null;}catch(e){GS.profile=null;}}else GS.profile=null;
      /* signed in from the Predictor's front page: straight to My picks */
      if(u&&GS.profile&&GS.goPicks&&curKey()==="game"){GS.goPicks=0;GS.msg="";return go("game-picks");}
      gRerender();if(u&&GS.profile){gLoadStand();gAfterReady();}});
    m.getRedirectResult(auth).catch(e=>{GS.msg=gErr(e);gRerender();});
    return GS.fb;}).catch(e=>{GS.loading=null;throw e;});
  return GS.loading;}
/* account kinds: guest (Firebase anonymous sign-in), Google, email + password (must confirm the address to appear on the leaderboard) */
const gIsGuest=u=>!!(u&&u.isAnonymous);
const gProv=u=>((u&&u.providerData)||[]).map(p=>p.providerId);
const gNeedsVerify=u=>!!(u&&!u.isAnonymous&&!u.emailVerified&&gProv(u).includes("password")&&!gProv(u).includes("google.com"));
const GSVG=`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.7V6.6H1.4a12 12 0 0 0 0 10.9z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"/></svg>`;
const GWARN="Playing as a guest: your picks are saved on this device only. Clearing your browser or switching devices will lose them. Save your account to keep them.";
/* picks made before signing in are kept here until the player has an account, then saved */
function gPendKeep(){try{sessionStorage.setItem("ta-pend",JSON.stringify({r:GS.round.r,p:{top5:GS.pick.top5,pole:GS.pick.pole}}));}catch(e){}}
function gPendTake(r){try{const j=JSON.parse(sessionStorage.getItem("ta-pend")||"null");if(j&&j.r===r)return j.p;}catch(e){}return null;}
function gPendClear(){try{sessionStorage.removeItem("ta-pend");}catch(e){}}
function gAfterReady(){if(GS.pend&&curKey()==="game-picks"&&GS.pick){GS.pend=0;GS.ask=0;gSave();}}
function gErr(e){const c=(e&&e.code)||"";return ({"auth/popup-closed-by-user":"Sign-in was cancelled.","auth/cancelled-popup-request":"Sign-in was cancelled.","auth/invalid-email":"That email address doesn't look right.",
  "auth/invalid-credential":"Wrong email or password.","auth/wrong-password":"Wrong email or password.","auth/user-not-found":"Wrong email or password.","auth/invalid-login-credentials":"Wrong email or password.",
  "auth/email-already-in-use":"There is already an account with that email. Sign in instead, or reset the password.","auth/weak-password":"Choose a longer password: at least 8 characters.",
  "auth/missing-password":"Enter your password.","auth/too-many-requests":"Too many attempts. Wait a few minutes and try again.","auth/network-request-failed":"No connection. Check your internet and try again.",
  "auth/operation-not-allowed":"That sign-in option isn't switched on yet.","auth/user-disabled":"This account has been disabled.",
  "permission-denied":"Not allowed. If the picks deadline has passed, picks can no longer be changed.","auth/requires-recent-login":"For your safety, sign in again and then repeat this.","auth/unauthorized-domain":"Sign-in is not enabled on this address."})[c]||("Something went wrong"+(c?` (${c})`:"")+". Please try again.");}
const gKeys=["game","game-picks","game-lb","game-leagues","game-account"];
function gRerender(){const k=curKey();if(gKeys.includes(k))gameRoute(k,true);}
/* ---- rounds, deadlines, drivers ---- */
function gLock(r){const s=SCHED[String(r)];if(!s)return null;const q=s[1].find(x=>x[0]==="Qualifying");return q?new Date(q[1]):null;}
function gRounds(){return RACES.map(r=>({r:r.r,gp:r.gp.replace(" (Sepang)",""),short:r.short,days:r.days,lock:gLock(r.r),done:!!(SEASON[String(r.r)]&&(SEASON[String(r.r)].race||[]).length)})).filter(x=>x.lock);}
function gNext(){const now=Date.now();return gRounds().find(x=>x.lock.getTime()>now)||null;}
const gKey=n=>String(n).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function gCars(){const m={},full=n=>DRIVERS.find(x=>gKey(sur(x[0]))===gKey(n));
  Object.values(BIO).forEach(b=>{if(b.num!=null&&!b.standin){const d=full(b.last);m[b.num]={n:b.num,name:d?d[0]:b.name,last:b.last,team:d?d[2]:"",iso:b.iso2,pos:d?DRIVERS.indexOf(d):99};}});
  /* stand-ins (e.g. a driver who replaced someone for a few rounds): after the 22 regulars, full name from DRIVERS */
  /* a planned stand-in (STANDINS, not an FP1 outing) counts from his first practice session, so he can be picked before qualifying;
     scripts/gamelib.py cars() does the same, and the latest round wins if a stand-in number is used again */
  Object.keys(SEASON).sort((a,b)=>a-b).forEach(r=>{const S=SEASON[r],sub=SUBS[r]||{},planned=k=>sub[k]&&!/fp1/i.test(sub[k][2]);
    const rows=[...(S.race||[]),...(S.quali||[]),...["fp1","fp2","fp3","sq","sprint"].flatMap(k=>(S[k]||[]).filter(row=>planned(norm(String(row[2]).split(" ").pop()))))];
    rows.forEach(row=>{const n=+row[1];if(!n||(m[n]&&!m[n].standin))return;const last=String(row[2]).split(" ").pop(),d=full(last),sb=sub[norm(last)];
    m[n]={n,name:d?d[0]:sb?sb[0]:String(row[2]),last,team:d?d[2]:sb?sb[1]:"",pos:1000+n,standin:true};});});
  return Object.values(m).sort((a,b)=>a.pos-b.pos||a.n-b.n);}
/* constructors' standings order, teammates together (better placed driver first), stand-ins at the end */
const gTeamKey=c=>c.standin?"~":c.team;
function gTeamSort(cars){const ti=t=>{const i=CONSTRUCTORS.findIndex(x=>x[0]===t);return i<0?99:i;};return [...cars].sort((a,b)=>(!!a.standin-!!b.standin)||(ti(a.team)-ti(b.team))||(a.pos-b.pos)||(a.n-b.n));}
function gCar(n){return gCars().find(c=>c.n===n)||{n,name:"#"+n,last:"#"+n,team:""};}
const gTime=d=>d.toLocaleString(undefined,{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hour12:CLOCK==="12"});
function gLeft(d){let s=Math.max(0,Math.floor((d.getTime()-Date.now())/1000));const dd=Math.floor(s/86400);s%=86400;const h=Math.floor(s/3600);s%=3600;const m=Math.floor(s/60),x=s%60;
  return dd?`${dd}d ${h}h ${m}m`:h?`${h}h ${m}m ${String(x).padStart(2,"0")}s`:`${m}m ${String(x).padStart(2,"0")}s`;}
function gTick(){clearInterval(GS.tick);GS.tick=setInterval(()=>{document.querySelectorAll("[data-lockseg]").forEach(el=>{const d=new Date(+el.dataset.lockseg);el.innerHTML=gSeg(d);if(d.getTime()<=Date.now()&&!el._re){el._re=1;setTimeout(gRerender,600);}});document.querySelectorAll("[data-lockcd]").forEach(el=>{const d=new Date(+el.dataset.lockcd);if(d.getTime()<=Date.now()){el.textContent="Locked";if(!el._re){el._re=1;setTimeout(gRerender,600);}}else el.textContent=gLeft(d);});},1000);}
/* ---- Predictor look: its own theme (body.pzmode), header with the big wordmark and the player menu ---- */
const GSLOT=["Pole","1st","2nd","3rd","4th","5th"];
const gUi=(P,i)=>i===0?P.pole:P.top5[i-1];
function gUiSet(P,i,n){if(i===0)P.pole=n;else P.top5[i-1]=n;}
const gEmptyPick=()=>({top5:[null,null,null,null,null],pole:null});
const gNextEmpty=P=>{for(let i=0;i<6;i++)if(!gUi(P,i))return i;return -1;};
function gSeg(d){let s=Math.max(0,Math.floor((d.getTime()-Date.now())/1000));const v=[Math.floor(s/86400),Math.floor(s%86400/3600),Math.floor(s%3600/60),s%60];
  return ["days","hrs","min","sec"].map((l,i)=>`<span><b>${String(v[i]).padStart(2,"0")}</b><i>${l}</i></span>`).join("");}
function gMe(){if(!gameOn())return "";
  if(!GS.user||!GS.profile)return `<a class="pzsignin" href="${H("game")}" data-go="game">Sign in</a>`;
  const n=GS.profile.displayName||"Player",g=gIsGuest(GS.user);
  const item=(k,t)=>`<a role="menuitem" href="${H(k)}" data-go="${k}">${t}</a>`;
  return `<div class="pzme"><button class="pzmeb" data-gme aria-haspopup="menu" aria-expanded="false" aria-controls="pzmenu"><span class="pzav" aria-hidden="true">${esc(n.slice(0,1).toUpperCase())}</span><span class="pzmen">${esc(n)}</span>${g?'<small class="gguesttag">Guest</small>':""}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button>
    <div class="pzmenu" id="pzmenu" role="menu" hidden><div class="pzmh"><b>${esc(n)}</b><span>${g?"Guest · this device only":esc(GS.user.email||"")}</span></div>
      ${item("game-picks","My picks")}${item("game-lb","Leaderboard")}${item("game-leagues","Leagues")}${item("game-account",g?"Account · Save my account":"Account")}${item("game","How it works &amp; rules")}
      <button role="menuitem" class="pzout" data-gout>Sign out</button></div></div>`;}
function gTop(k){const nav=[["game","Play"],["game-picks","My picks"],["game-lb","Leaderboard"],["game-leagues","Leagues"]];
  const land=k==="game";
  return `<header class="pzh${land?" pzhl":""}"><a class="pzbrand" href="${H("game")}" data-go="game" aria-label="Track Almanac Predictor"><${land?"h1":"span"} class="pzwm"><span class="pzw1">Track Almanac</span><span class="pzw2">Predictor</span></${land?"h1":"span"}></a>
    <div class="pzhr">${gMe()}</div></header>
    <div class="pznavw"><nav class="pznav" aria-label="Predictor">${nav.map(([x,n])=>`<a href="${H(x)}" data-go="${x}"${x===k?' aria-current="page"':""}>${n}</a>`).join("")}</nav></div>`;}
function gFitWm(){document.querySelectorAll(".pznav").forEach(n=>{const c=n.querySelector("[aria-current]");if(c&&n.scrollWidth>n.clientWidth){const l=c.offsetLeft-n.offsetLeft,r=l+c.offsetWidth;if(r>n.scrollLeft+n.clientWidth)n.scrollLeft=r-n.clientWidth+4;else if(l<n.scrollLeft)n.scrollLeft=l-4;}});document.querySelectorAll(".pzwm").forEach(w=>{[...w.children].forEach(el=>{el.style.fontSize="";let f=parseFloat(getComputedStyle(el).fontSize),n=0;const W=w.parentElement.clientWidth;while(el.scrollWidth>W&&f>12&&n++<60){f*=.95;el.style.fontSize=f.toFixed(1)+"px";}});});}
try{document.fonts&&document.fonts.ready.then(()=>{if($(".pz"))gFitWm();});}catch(e){}
addEventListener("resize",()=>{if($(".pz"))gFitWm();});
const gWrap=(k,body)=>`<div class="pz${GS.anim?" pzin":""}" data-k="${k}">${gTop(k)}${gGuestBar()}<div class="pzbody">${body}</div></div>`;
const gTitle=(t,sub)=>`<div class="pzph" data-r style="--i:1"><h${curKey()==="game"?2:1} class="pzt">${t}</h${curKey()==="game"?2:1}>${sub?`<p>${sub}</p>`:""}</div>`;
/* ---- the sign-in panel: sign in / create account / guest (with what a guest gives up) / choose a name / signed in ---- */
function gAuthPanel(why){
  if(!gameOn())return `<div class="pzauth"><div class="pzauthi"><h3>The Predictor is being set up</h3><p>Sign-in opens soon. The rules are below.</p></div></div>`;
  let inner;
  if(GS.user===undefined&&GS.fb)inner=`<p class="pzload">Loading…</p>`;
  else if(GS.user&&GS.profile===null)inner=gProfileForm(null);
  else if(GS.user&&GS.profile)inner=`<span class="pzkick">Signed in</span><h3>Hi ${esc(GS.profile.displayName)}</h3>${gIsGuest(GS.user)?`<p class="pzwarnline">${GWARN}</p>`:""}
    <a class="gbtn gpri gbig" href="${H("game-picks")}" data-go="game-picks">Go to my picks <span aria-hidden="true">→</span></a><p class="pzsmall"><a href="${H("game-lb")}" data-go="game-lb">Leaderboard</a> · <a href="${H("game-leagues")}" data-go="game-leagues">Leagues</a> · <a href="${H("game-account")}" data-go="game-account">Account</a></p>`;
  else if(GS.amode==="guest")inner=`<span class="pzkick">Play as a guest</span><h3>Before you start</h3>
    <p>Guest play is quick: pick a nickname and go. But a guest account has limits:</p>
    <ul class="pzcons"><li>Your picks are saved <b>on this device only</b>.</li><li>Clearing your browser, signing out or switching devices <b>loses them for good</b>.</li><li>You can't sign in on your phone and your laptop with the same guest account.</li><li>You show on the leaderboard with a <b>Guest</b> tag.</li></ul>
    <p>You can fix all of this later with <b>Save my account</b> (Google or email), and keep your points.</p>
    <div class="pzbtns"><button class="gbtn gpri gbig" data-gsign="guest">I understand, play as a guest</button><button class="gbtn gghost" data-gmode="in">Back to sign in</button></div>`;
  else{const up=GS.amode==="up",eo=!!GS.eopen;
    inner=`${why?`<p class="pzwhy">${why}</p>`:""}
    <div class="pzopts" role="group" aria-label="How do you want to play?">
      <button class="gbtn pzopt" data-gmode="guest"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span>Play as a guest</span></button>
      <button class="gbtn pzopt gg" data-gsign="google"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.7V6.6H1.4a12 12 0 0 0 0 10.9z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"/></svg><span>Sign in with Google</span></button>
      <button class="gbtn pzopt${eo?" on":""}" data-gemail aria-expanded="${eo}" aria-controls="gemail"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg><span>Use email</span></button>
    </div>
    <p class="pzoptn">Guest needs no account. Google or email keeps your picks on every device.</p>
    ${eo?`<div class="pzemail" id="gemail"><div class="pztabs" role="tablist"><button role="tab" data-gmode="in" aria-selected="${!up}">Sign in</button><button role="tab" data-gmode="up" aria-selected="${up}">Create account</button></div>
    <form class="pzform" data-gform="${up?"emailup":"emailin"}">
      <label><span>Email</span><input type="email" name="email" required autocomplete="email" placeholder="you@example.com" value="${esc(GS.email||"")}"></label>
      <label><span>Password${up?" · 8 characters or more":""}</span><input type="password" name="password" required minlength="${up?8:1}" autocomplete="${up?"new-password":"current-password"}"></label>
      <button class="gbtn gpri gwide gbig" type="submit">${up?"Create account":"Sign in"}</button>
      ${up?"":`<button class="pzlink" type="button" data-gforgot>Forgot password?</button>`}</form></div>`:""}`;}
  return `<div class="pzauth" id="gsign"><div class="pzauthi">${inner}${GS.msg?`<p class="gmsg" role="status">${esc(GS.msg)}</p>`:""}
    ${GS.user&&GS.profile?"":`<p class="pzfine">Free, no prizes, no money. By continuing you agree to the rules and the <a href="${H("privacy")}" data-go="privacy">Privacy Policy</a>.</p>`}</div></div>`;}
function gProfileForm(p){const dn=(()=>{try{return new Intl.DisplayNames([navigator.language||"en"],{type:"region"});}catch(e){return null;}})();const g=gIsGuest(GS.user);
  return `${!p?`<span class="pzkick">${g?"Guest":"Almost there"}</span>`:""}<form class="pzform gprof" data-gform="${p?"rename":"profile"}"><h3>${p?(g?"Your nickname":"Your display name"):(g?"Choose a nickname":"Choose your display name")}</h3>
   ${!p&&g?`<p class="pzwarnline">${GWARN}</p>`:""}
   <p class="pzsmall">Shown on leaderboards and in leagues${g?", with a small Guest tag":""}. 3 to 20 letters, numbers, spaces, dots, dashes or underscores.</p>
   <label><span>${g?"Nickname":"Display name"}</span><input name="name" required minlength="3" maxlength="20" pattern="[A-Za-z0-9 _.\\-]{3,20}" value="${esc(p?p.displayName:"")}" autocomplete="nickname"></label>
   <label><span>Country (optional)</span><select name="country"><option value="">Not shown</option>${GCC.map(c=>`<option value="${c}"${p&&p.country===c?" selected":""}>${esc(dn?dn.of(c):c)}</option>`).join("")}</select></label>
   ${p?"":`<label class="gtick"><input type="checkbox" name="age" required> <span>I am 13 or older (16 or older if I live in the EEA or the UK).</span></label>`}
   <button class="gbtn gpri ${p?"":"gwide gbig"}" type="submit">${p?"Save":GS.pend?"Start playing and save my picks":"Start playing"}</button>
   ${p?"":`<button type="button" class="gbtn gghost gwide" data-gback>${g?"Back: sign in with Google or email instead":"Back: use a different account"}</button>`}</form>`;}
const GCC="AE AR AT AU AZ BE BH BR CA CH CL CN CO CZ DE DK EG ES FI FR GB GR HK HU ID IE IL IN IT JP KR KW KZ LB LU MA MC MX MY NG NL NO NZ OM PE PH PK PL PT QA RO RS RU SA SE SG SI SK TH TR TW UA US UY VN ZA".split(" ");
const GBLOCK=["fuck","shit","cunt","bitch","nigg","fag","rape","nazi","hitler","whore","slut","porn","dick","pussy","wank","twat","retard","kys","admin","moderator","official","trackalmanac"];
function gNameOk(n){if(!/^[A-Za-z0-9 _.\-]{3,20}$/.test(n))return "Use 3 to 20 letters, numbers, spaces, dots, dashes or underscores.";
  if(/(www|https?|\.com|\.net|\.org|\.io)/i.test(n))return "No links, please.";const low=n.toLowerCase().replace(/[^a-z0-9]/g,"");if(GBLOCK.some(w=>low.includes(w)))return "Please choose a different name.";
  if(n.trim()!==n||/\s{2}/.test(n))return "No spaces at the start or end, and no double spaces.";return "";}
function gGuestBox(here){return `<div class="pznote" data-r style="--i:2"><p><b>${GWARN}</b></p>${here?"":`<a class="gbtn gpri" href="${H("game-account")}" data-go="game-account">Save my account</a>`}</div>`;}
function gVerifyBox(){return `<div class="pznote" data-r style="--i:2"><p><b>Confirm your email address to appear on the leaderboard.</b> We sent a link to ${esc(GS.user.email||"your inbox")}. Can't find it? Check the spam or junk folder. Your picks are saved and scored in the meantime.</p>
  <div class="gacts"><button class="gbtn gsm" data-gverify>Send the email again</button><button class="gbtn gsm" data-greload>I've confirmed it</button></div></div>`;}
/* ---- your season position, big (from standings/{uid}, written by the scorer) ---- */
function gRankCard(big){const s=GS.stand,ready=GS.user&&GS.profile;let n="–",sub="";
  if(!gameOn())sub="Opens soon";
  else if(!ready)sub=`<a href="${H("game")}" data-go="game">Sign in</a> to get on the board`;
  else if(s===undefined)sub="Loading…";
  else if(!s)sub=(()=>{const nx=gNext();return "No races scored yet"+(nx?`: your first position comes after the ${esc(nx.gp)}`:"");})();
  else if(!s.pos)sub=`${s.points} points · confirm your email to get a position`;
  else{n=s.pos;sub=`of ${s.players} · ${s.points} point${s.points===1?"":"s"}`;}
  return `<div class="pzrank${big?" pzrankbig":""}" data-pzrank><span class="pzkick">Your season position</span><b class="pzrankn">${typeof n==="number"?`<small>P</small><span data-count="${n}">${n}</span>`:n}</b><span class="pzranks">${sub}</span></div>`;}
async function gLoadStand(){if(!GS.fb||!GS.user||GS._standFor===GS.user.uid)return;GS._standFor=GS.user.uid;const {m,db}=GS.fb;
  try{const s=await m.getDoc(m.doc(db,"standings",GS.user.uid));GS.stand=s.exists()?s.data():null;}catch(e){GS.stand=null;}
  document.querySelectorAll("[data-pzrank]").forEach(el=>{const big=el.classList.contains("pzrankbig");el.outerHTML=gRankCard(big);});gCountUp();}
function gCountUp(){if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;document.querySelectorAll("[data-count]:not([data-counted])").forEach(el=>{el.dataset.counted=1;const to=+el.dataset.count,t0=performance.now();
  const f=t=>{const k=Math.min(1,(t-t0)/900),e=1-Math.pow(1-k,3);el.textContent=Math.max(1,Math.round(to*e));if(k<1)requestAnimationFrame(f);};requestAnimationFrame(f);});}
/* ---- landing: sign in, next deadline, how it works, points, rules ---- */
function gHow(){const nx=gNext(),last=[...gRounds()].reverse().find(x=>x.done);
  const pts=[["Pole",GPOLE],["1st",GPTS[0]],["2nd",GPTS[1]],["3rd",GPTS[2]],["4th",GPTS[3]],["5th",GPTS[4]]];
  return gWrap("game",`
  <section class="pzhero">
    <div class="pzheroL" data-r style="--i:1">
      <p class="pzlede">Pick the top five and the pole sitter for every Grand Prix. Every exact hit scores. <b>15 points</b> for a perfect weekend.</p>
      ${nx?`<div class="pzdead"><span class="pzkick">Next deadline · Round ${nx.r}</span><h2>${esc(nx.gp)}</h2>
        <div class="pzseg" data-lockseg="${nx.lock.getTime()}" aria-label="Time left to pick">${gSeg(nx.lock)}</div>
        <p class="pzsmall">Picks lock when qualifying starts: <b>${esc(gTime(nx.lock))}</b>, your time.</p>
        ${GS.user&&GS.profile?`<a class="gbtn gpri gbig" href="${H("game-picks")}" data-go="game-picks">Make your picks <span aria-hidden="true">→</span></a>`:""}</div>`
      :`<div class="pzdead"><h2>The season is over</h2><p>See the final <a href="${H("game-lb")}" data-go="game-lb">leaderboard</a>.</p></div>`}
    </div>
    <div class="pzheroR" data-r style="--i:2">${gAuthPanel()}</div>
  </section>
  <section class="pzsec" data-r style="--i:3"><h2 class="pzst">How it works</h2><ol class="pzsteps">
    <li><b>01</b><h3>Sign in</h3><p>With Google or email, or play as a guest straight away. Choose a display name.</p></li>
    <li><b>02</b><h3>Pick</h3><p>Who takes pole, and who finishes 1st to 5th, in order. Change your mind as often as you like until qualifying starts.</p></li>
    <li><b>03</b><h3>Score</h3><p>Points arrive when the result is official, and tables update on their own, even if the stewards change the result later.</p></li></ol></section>
  <section class="pzsec" data-r style="--i:4"><h2 class="pzst">Points</h2><div class="pzpts">${pts.map(([l,v],i)=>`<div style="--v:${v};--i:${i}"><i></i><b>${v}</b><span>${l}</span></div>`).join("")}<div class="pzpt15"><b>15</b><span>Perfect weekend</span></div></div>
    <p class="pzsmall">Exact matches only: a driver in the wrong position scores nothing for that slot. No bonuses.</p></section>
  <section class="pzsec pzrules" data-r style="--i:5"><h2 class="pzst">Rules</h2><ul>
   <li>One set of picks per Grand Prix (sprints are not part of the game): the pole sitter and the top five finishers in order.</li>
   <li>Picks lock when qualifying is scheduled to start. Until then you can edit them freely; after that they are read-only. If a session is moved, the deadline moves with it.</li>
   <li>Pole means P1 in the qualifying classification, before any grid penalties.</li>
   <li>The race result is the official classification as published on this site. If it changes later (stewards' penalties, corrections), that round is scored again automatically.</li>
   <li>No picks before the deadline means 0 points for that round. Use <b>Copy my last picks</b> to start from your previous ones.</li>
   <li>A picked driver who doesn't start simply scores 0 for that slot.</li>
   <li>Ties, for the season and for each race, are split by: most correct race winners, then most exact positions, then the earliest final submission (for the season: earliest on average before each deadline).</li>
   <li>Free to play. There are no prizes and no money involved.</li>
   <li>You must be 13 or older (16 or older in the EEA or the UK). Display names must be decent: offensive names, emails and links are not allowed and may be renamed or removed.</li>
   <li>Your data: see the Predictor section of the <a href="${H("privacy")}" data-go="privacy">Privacy Policy</a>. You can delete your account at any time from <a href="${H("game-account")}" data-go="game-account">Account</a>.</li>
   <li>Questions about the game: <a href="mailto:${esc(GMAIL())}">${esc(GMAIL())}</a>.</li></ul></section>
  <section class="pzsec" data-r style="--i:6"><div id="glbmini"><h2 class="pzst">Season leaders</h2><p class="pzsmall">Loading…</p></div>${last?`<p class="pzsmall">Last scored round: ${esc(last.gp)}. <a href="${H("game-lb")}" data-go="game-lb">Full tables</a></p>`:""}</section>`);}
/* ---- my picks: pole and 1st-5th on the left, every driver on the right ---- */
function gPickRound(){const R=gRounds(),q=new URLSearchParams(location.search).get("round");const pick=q?R.find(x=>x.r===+q):null;return pick||gNext()||R[R.length-1];}
function gPicksView(){
  if(GS.user&&GS.profile===null)return gWrap("game-picks",gTitle("My picks")+`<div class="pzsolo" data-r style="--i:2">${gAuthPanel()}</div>`);
  const R=gRounds(),rd=GS.round;if(!rd)return gWrap("game-picks",gTitle("My picks","No rounds left this season."));
  const ready=!!(GS.user&&GS.profile),note=ready?(gIsGuest(GS.user)?"":gNeedsVerify(GS.user)?gVerifyBox():""):"";
  const locked=rd.lock.getTime()<=Date.now(),P=GS.pick||gEmptyPick(),cars=gCars();
  const where=n=>{const o=[];if(P.pole===n)o.push("Pole");const k=P.top5.indexOf(n);if(k>=0)o.push(GSLOT[k+1]);return o;};
  const slot=i=>{const n=gUi(P,i),c=n?gCar(n):null,first=c&&c.name!==c.last?c.name.slice(0,c.name.length-c.last.length).trim():"";
    return `<div class="pzs${c?" full":""}${!locked&&GS.sel===i?" sel":""}${GS.flash===i?" pzpop":""}${i===0?" pzpole":""}" data-gslot="${i}" role="button" tabindex="${locked?-1:0}" aria-label="${GSLOT[i]}${i?" place":""}: ${c?esc(c.name):"empty"}" style="--i:${i}${c?`;--tc:${tcol(c.team)}`:""}">
      <span class="pzl">${GSLOT[i]}${i?"<small>place</small>":""}</span>
      <span class="pzsd">${c?`<small>${esc(first)}</small><b>${esc(c.last)}</b><em>${esc(c.team)}</em>`:`<em>${locked?"No pick":GS.sel===i?"Tap a driver →":"Empty"}</em>`}</span>${c?`<span class="pznum" aria-hidden="true">${c.n}</span>`:""}
      ${c&&!locked?`<button class="pzx" data-gx="${i}" aria-label="Remove ${esc(c.name)} from ${GSLOT[i]}">×</button>`:""}</div>`;};
  const opts=R.filter(x=>x.lock.getTime()>Date.now()||x.r===rd.r||x.done).slice(-12);
  const done=6-[0,1,2,3,4,5].filter(i=>!gUi(P,i)).length;
  const saveLbl=GS.pick&&GS.pick._saved&&!GS.dirty?"Saved ✓":"Save picks";
  return gWrap("game-picks",`${gTitle("My picks")}${note}
   <div class="pzbar" data-r style="--i:2">
     <div class="pzround"><label class="pzkick" for="grsel">Grand Prix</label><select id="grsel">${opts.map(x=>`<option value="${x.r}"${x.r===rd.r?" selected":""}>R${x.r} · ${esc(x.gp)}</option>`).join("")}</select>
       ${locked?`<p class="pzlocked"><b>Picks locked</b> · qualifying started ${esc(gTime(rd.lock))}</p>`:`<div class="pzseg pzsegs" data-lockseg="${rd.lock.getTime()}" aria-label="Time left">${gSeg(rd.lock)}</div><p class="pzsmall">Locks ${esc(gTime(rd.lock))}, your time</p>`}</div>
     ${gRankCard(false)}</div>
   <div class="pzpick${locked?" locked":""}" data-r style="--i:3">
    <div class="pzcols">
     <div class="pzleft">${locked?"":`<div class="pzlh"><b>My picks</b><span>Pole, then 1st to 5th</span></div>`}<div class="pzslots" role="group" aria-label="Your picks">${[0,1,2,3,4,5].map(slot).join("")}</div>
      ${locked?`<div class="pznote" id="gmyscore"><p>${!ready?"Sign in to see your picks and score for this round.":GS.pick?"":"You didn't make picks for this round, so it scores 0."}</p></div>`:`
      <div class="pzprog" aria-hidden="true"><div class="pzprogt"><i style="--p:${done/6}"></i></div><span>${done} of 6</span></div>
      <div class="pzacts"><button class="gbtn gpri gbig gwide" data-gsave ${GS.dirty?"":"disabled"}>${saveLbl}</button>
        <div class="pzacts2">${ready?`<button class="gbtn gsm" data-gcopy>Copy my last picks</button>`:""}<button class="gbtn gsm gghost" data-gclear ${done?"":"disabled"}>Clear all</button></div>
        <p class="gmsg" role="status">${esc(GS.ask?"":GS.msg||(GS.pick&&GS.pick._saved?"Saved "+(GS.pick._savedAt||""):""))}</p></div>`}</div>
     ${locked?"":`<div class="pzright"><div class="pzlh"><b>Drivers</b><span>${GS.sel>=0?`Tap to set <em>${GSLOT[GS.sel]}</em>`:"All set · tap a place to change"}</span></div>
      <div class="pzlistw"><div class="pzlist" role="listbox" aria-label="Drivers">${gTeamSort(cars).map((c,k,a)=>{const w=where(c.n),head=k===0||gTeamKey(a[k-1])!==gTeamKey(c)?`<div class="pzteam" style="--tc:${tcol(c.team)}">${c.standin?"Stand-ins":esc(c.team)}</div>`:"";return `${head}<button type="button" class="pzd${w.length?" used":""}" data-gcar="${c.n}" role="option" aria-selected="${!!w.length}" title="${esc(c.name)}${c.standin?" (stand-in)":""}" style="--tc:${tcol(c.team)}"><span class="pznum">${c.n}</span><span class="pzdn"><b>${esc(c.last)}</b>${c.standin?`<small>${esc(c.team)}</small>`:""}</span>${w.length?`<span class="pzbdg">${w.map(x=>`<i>${x}</i>`).join("")}</span>`:""}</button>`;}).join("")}</div></div>
      <p class="pzsmall pzhint">Tap a driver to fill the highlighted place, or drag one onto any place (on a phone: press, hold, then drag).</p></div>`}
    </div>
    ${!ready&&GS.ask?`<div class="pzsolo">${gAuthPanel("Sign in, or play as a guest, to save these picks.")}</div>`:""}
    ${!ready&&!GS.ask&&!locked?`<p class="pzsmall">You can make your picks now and sign in when you save them.</p>`:""}
   </div>
   <section class="pzpast" data-r style="--i:4"><div class="pzpasth"><h2 class="pzst">The last five here</h2><span class="pzsmall">Pole and top five at this circuit before ${GAMECFG.season||2026}</span></div><div id="gpast">${gPastHtml(rd.r)}</div></section>`);}
/* the last five World Championship races at the selected round's circuit (data/game-history.json, built from F1DB) */
const gSur=n=>{const w=String(n).replace(/\s+(Jr\.?|Sr\.?|II|III)$/i,"").split(" ");return w[w.length-1];};
function gPastHtml(r){if(!GS.ph){gPastLoad();return `<p class="pzsmall">Loading…</p>`;}
  const L=GS.ph[String(r)]||[];if(!L.length)return `<p class="pzsmall">No earlier Grands Prix at this circuit: it's new to the calendar.</p>`;
  return `<div class="pzpastw">${L.map(([y,gp,pole,top])=>`<article class="pzpc"><header><b>${y}</b><span>${esc(gp)}</span></header>
    <p class="pzpp"><i>Pole</i><span>${pole?esc(gSur(pole)):"–"}</span></p>
    <ol>${top.map(([n,t],k)=>`<li><i>${k+1}</i><b title="${esc(n)}">${esc(gSur(n))}</b><small>${esc(t)}</small></li>`).join("")}</ol></article>`).join("")}</div>`;}
async function gPastLoad(){if(GS._phl)return;GS._phl=1;try{GS.ph=await gJSON(`/data/game-history.json?v=${typeof GHV!=="undefined"?GHV:""}`);}catch(e){GS.ph={};}
  const el=$("#gpast");if(el&&GS.round)el.innerHTML=gPastHtml(GS.round.r);}
function gLbView(){return gWrap("game-lb",`${gTitle("Leaderboard","Season standings and every race. Tables update after each Grand Prix.")}
  <div class="pzlbtop" data-r style="--i:2">${gRankCard(true)}</div>
  <div class="pzcard" data-r style="--i:3"><div class="glbsel"><label class="pzkick" for="glbr">Table</label><select id="glbr"><option value="">Season ${GAMECFG.season||2026}</option>${gRounds().filter(x=>x.done).reverse().map(x=>`<option value="${x.r}">R${x.r} · ${esc(x.gp)}</option>`).join("")}</select></div><div id="glbt"><p class="pzsmall">Loading…</p></div></div>
  <p class="pzsmall">Names that break the rules can be reported: use the flag next to a name, or write to <a href="mailto:${esc(GMAIL())}">${esc(GMAIL())}</a>.</p>`);}
function gLeaguesView(){const t=gTitle("Leagues","Play against friends, colleagues or your group chat. Up to 50 players per league.");
  if(!GS.user||!GS.profile)return gWrap("game-leagues",t+`<div class="pzsolo" data-r style="--i:2">${gAuthPanel("Sign in to create or join a league.")}</div>`);
  return gWrap("game-leagues",`${t}<div class="pzgrid2" data-r style="--i:2"><form class="pzcard pzform" data-gform="lcreate"><h3>Create a league</h3><label><span>League name</span><input name="name" required minlength="3" maxlength="20" pattern="[A-Za-z0-9 _.\\-]{3,20}"></label><button class="gbtn gpri" type="submit">Create</button></form>
   <form class="pzcard pzform" data-gform="ljoin"><h3>Join a league</h3><label><span>Join code (8 characters)</span><input name="code" required minlength="8" maxlength="8" autocapitalize="characters" autocomplete="off" spellcheck="false" style="text-transform:uppercase"></label><button class="gbtn gpri" type="submit">Join</button></form></div>
   ${GS.msg?`<p class="gmsg" role="status">${esc(GS.msg)}</p>`:""}<div id="gleagues" data-r style="--i:3"><p class="pzsmall">Loading your leagues…</p></div>`);}
function gAccountView(){const t=gTitle("Account");
  if(!GS.user||GS.profile===null)return gWrap("game-account",t+`<div class="pzsolo" data-r style="--i:2">${gAuthPanel()}</div>`);
  if(!GS.profile)return gWrap("game-account",t+`<p class="pzload">Loading…</p>`);
  const u=GS.user,g=gIsGuest(u),pw=gProv(u).includes("password");
  const save=g?`<section class="pzcard pzsave" id="save"><h3>Save my account</h3><p class="pzwarnline">${GWARN}</p><p class="pzsmall">Saving keeps your nickname, picks, points and leagues, and lets you sign in on any device.</p>
    <button class="gbtn gwide gg" data-glink="google">Save with Google</button>
    <div class="pzor"><span>or with email</span></div>
    <form class="pzform" data-gform="linkemail"><label><span>Email</span><input type="email" name="email" required autocomplete="email"></label>
      <label><span>Password · 8 characters or more</span><input type="password" name="password" required minlength="8" autocomplete="new-password"></label><button class="gbtn gpri gwide" type="submit">Save with email</button></form>
    ${GS.linkMsg?`<div class="gwarnmsg" role="alert"><p>${esc(GS.linkMsg)}</p><button class="gbtn gsm gred" data-gswitch="${GS.linkAlt}">Delete this guest account and switch</button></div>`:""}</section>`:"";
  return gWrap("game-account",`${t}${g?"":gNeedsVerify(u)?gVerifyBox():""}<div class="pzgrid2" data-r style="--i:2">${save}<div class="pzcard">${gProfileForm(GS.profile)}</div>
   <div class="pzcard"><h3>Signed in</h3><p>${g?"As a guest (this device only)":esc(u.email||"")}${gProv(u).includes("google.com")?" · Google":pw?" · email and password":""}</p><button class="gbtn" data-gout>Sign out</button>${g?`<p class="pzsmall">Signing out of a guest account loses it for good. Save it first.</p>`:""}</div>
   <form class="pzcard pzform gdanger" data-gform="delete"><h3>Delete my account</h3><p class="pzsmall">Removes your profile, display name, all your picks and your league memberships (leagues you own are deleted), then your sign-in. Your scores disappear from the tables at the next update. This can't be undone.</p>
   ${pw&&!g?`<label><span>Your password</span><input type="password" name="password" required autocomplete="current-password"></label>`:""}<label><span>Type DELETE to confirm</span><input name="confirm" required pattern="DELETE" autocomplete="off"></label><button class="gbtn gred" type="submit">Delete my account</button></form></div>
   ${GS.msg?`<p class="gmsg" role="status">${esc(GS.msg)}</p>`:""}`);}
/* ---- route ---- */
function gameRoute(k,re){clearInterval(GS.tick);document.body.classList.add("pzmode");
  if(!re){GS.msg="";GS.linkMsg="";GS.anim=1;GS.amode="in";GS.eopen=0;if(k==="game-picks"){GS.round=gPickRound();GS.pick=null;GS.sel=0;GS.dirty=false;GS.ask=0;
    const pp=GS.round&&gPendTake(GS.round.r);if(pp){GS.pick=pp;GS.dirty=true;GS.pend=1;GS.sel=gNextEmpty(pp);}}}
  const v={"game":gHow,"game-picks":gPicksView,"game-lb":gLbView,"game-leagues":gLeaguesView,"game-account":gAccountView}[k];
  if(k==="game-picks"&&re)gPaintPicks();else $("#app").innerHTML=v();GS.anim=0;gFitWm();
  $("#sheetname").textContent="PREDICTOR";setNav("game");document.title=pageTitle(k);gTick();gCountUp();
  if(k==="game")gMini();if(k==="game-lb")gLb($("#glbr")?$("#glbr").value:"");
  if(gameOn())gFB().then(()=>{if(GS.user&&GS.profile)gLoadStand();if(k==="game-picks"&&GS.user&&GS.profile){if(GS.pend)gAfterReady();else if(!GS.pick&&!GS._loadingPick)gLoadPick();}if(k==="game-leagues"&&GS.user&&GS.profile)gLeagues();}).catch(()=>{});}
function gPaintPicks(){const y=scrollY,l=$(".pzlist"),ly=l?l.scrollTop:0;$("#app").innerHTML=gPicksView();GS.flash=-1;gFitWm();window.scrollTo(0,y);const l2=$(".pzlist");if(l2)l2.scrollTop=ly;
  gCountUp();if(GS.round&&GS.round.lock.getTime()<=Date.now())gMyScore();}
async function gLoadPick(){const {m,db}=GS.fb,rd=GS.round;GS._loadingPick=1;try{const s=await m.getDoc(m.doc(db,"picks",`${rd.r}_${GS.user.uid}`));
  GS.pick=s.exists()?Object.assign({},s.data(),{_saved:1}):null;GS.sel=GS.pick?gNextEmpty(GS.pick):0;}catch(e){GS.pick=null;}GS._loadingPick=0;if(curKey()==="game-picks")gPaintPicks();}
async function gMyScore(){const el=$("#gmyscore");if(!el||!GS.fb||!GS.user)return;const {m,db}=GS.fb;try{const s=await m.getDoc(m.doc(db,"scores",`${GS.round.r}_${GS.user.uid}`));
  if(s.exists()){const d=s.data();el.innerHTML=`<div class="gscore"><b>${d.points}</b><span>points · ${d.pos?`P${d.pos} of the round`:"confirm your email address to appear on the leaderboard"}</span></div><p class="pzsmall">Exact positions: ${d.exact} of 5 · pole ${d.pole?"right":"wrong"}.</p>`;}
  else if(GS.pick)el.innerHTML=`<p>${GS.round.done?"Scores are added at the next update.":"Your picks are locked in. Scores appear after the race."}</p>`;}catch(e){}}
/* tap a driver: he goes into the highlighted place (moving from another place if needed), then the next empty place is highlighted */
function gPlace(n){const P=GS.pick=GS.pick||gEmptyPick();let t=GS.sel;if(t<0)t=gNextEmpty(P);if(t<0)t=0;
  if(t===0)P.pole=n;else{const was=P.top5.indexOf(n),i=t-1;if(was>=0&&was!==i)P.top5[was]=P.top5[i];P.top5[i]=n;}
  GS.flash=t;const nx=gNextEmpty(P);GS.sel=nx;GS.dirty=true;GS.msg="";gPaintPicks();}
async function gSave(){const P=GS.pick,rd=GS.round;if(!P||P.top5.some(x=>!x)||!P.pole){GS.msg="Fill the pole and all five places first.";return gPaintPicks();}
  if(!GS.user||!GS.profile){GS.pend=1;GS.ask=1;gPendKeep();if(gameOn())gFB().catch(()=>{});gPaintPicks();const s=$("#gsign");if(s)s.scrollIntoView({block:"start",behavior:"smooth"});return;}
  const {m,db}=GS.fb;try{await m.setDoc(m.doc(db,"picks",`${rd.r}_${GS.user.uid}`),{uid:GS.user.uid,round:rd.r,top5:P.top5.map(Number),pole:Number(P.pole),updatedAt:m.serverTimestamp()});
    P._saved=1;P._savedAt=new Date().toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit",hour12:CLOCK==="12"});GS.dirty=false;GS.msg="";GS.pend=0;gPendClear();}catch(e){GS.msg=gErr(e);}gPaintPicks();}
async function gCopy(){const {m,db}=GS.fb;try{const q=await m.getDocs(m.query(m.collection(db,"picks"),m.where("uid","==",GS.user.uid)));
  const L=q.docs.map(d=>d.data()).filter(d=>d.round!==GS.round.r).sort((a,b)=>b.round-a.round);if(!L.length){GS.msg="You have no earlier picks to copy.";return gPaintPicks();}
  const allowed=new Set(gCars().map(c=>c.n));const src=L[0];GS.pick={top5:src.top5.map(n=>allowed.has(n)?n:null),pole:allowed.has(src.pole)?src.pole:null};GS.dirty=true;GS.sel=gNextEmpty(GS.pick);GS.msg=`Copied from round ${src.round}. Remember to save.`;}catch(e){GS.msg=gErr(e);}gPaintPicks();}
/* drag a driver (or a filled place) onto a place. Mouse: drag after a few pixels. Touch: press and hold briefly, then drag. */
function gDragInit(){let D=null,timer=0;
  const start=(e,src)=>{D={src,x:e.clientX,y:e.clientY,on:false,id:e.pointerId,touch:e.pointerType!=="mouse"};if(D.touch)timer=setTimeout(()=>{if(D){D.on=true;ghost(e);}},220);};
  const ghost=e=>{const P=GS.pick||gEmptyPick(),n=+(D.src.dataset.gcar||gUi(P,+D.src.dataset.gslot));if(!n){D=null;return;}D.n=n;const c=gCar(n);
    const g=document.createElement("div");g.className="gghostd";g.style.setProperty("--tc",tcol(c.team));g.innerHTML=`<span class="pznum">${c.n}</span><b>${esc(c.last)}</b>`;document.body.appendChild(g);D.g=g;move(e);document.body.classList.add("gdragging");};
  const move=e=>{if(!D||!D.g)return;D.g.style.transform=`translate(${e.clientX-44}px,${e.clientY-26}px)`;const t=document.elementFromPoint(e.clientX,e.clientY);document.querySelectorAll(".pzs.over").forEach(s=>s.classList.remove("over"));const s=t&&t.closest(".pzs");if(s)s.classList.add("over");};
  document.addEventListener("pointerdown",e=>{if(!$(".pzpick:not(.locked)")||e.target.closest(".pzx"))return;const src=e.target.closest(".pzd,.pzs.full");if(!src)return;start(e,src);});
  document.addEventListener("pointermove",e=>{if(!D||e.pointerId!==D.id)return;const dx=e.clientX-D.x,dy=e.clientY-D.y;
    if(!D.on){if(Math.hypot(dx,dy)>8){if(D.touch){clearTimeout(timer);D=null;return;}D.on=true;ghost(e);}return;}e.preventDefault();move(e);},{passive:false});
  const end=e=>{clearTimeout(timer);if(!D)return;const d=D;D=null;if(!d.on||!d.g)return;d.g.remove();document.body.classList.remove("gdragging");document.querySelectorAll(".pzs.over").forEach(s=>s.classList.remove("over"));
    const t=document.elementFromPoint(e.clientX,e.clientY),s=t&&t.closest(".pzs");GS._nodrop=Date.now();if(!s)return;const to=+s.dataset.gslot;
    const P=GS.pick=GS.pick||gEmptyPick();
    if(d.src.dataset.gslot!=null){const from=+d.src.dataset.gslot;if(from===to)return;
      if(from>0&&to>0){[P.top5[from-1],P.top5[to-1]]=[P.top5[to-1],P.top5[from-1]];GS.flash=to;GS.dirty=true;GS.sel=gNextEmpty(P);gPaintPicks();return;}}
    GS.sel=to;gPlace(d.n);};
  document.addEventListener("pointerup",end);document.addEventListener("pointercancel",e=>{clearTimeout(timer);if(D&&D.g){D.g.remove();document.body.classList.remove("gdragging");}D=null;});
  document.addEventListener("contextmenu",e=>{if(e.target.closest&&e.target.closest(".pzd,.pzs"))e.preventDefault();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){const m=$("#pzmenu");if(m&&!m.hidden)gMenu(false);}
    const s=e.target.closest&&e.target.closest(".pzs[data-gslot]");if(s&&(e.key==="Enter"||e.key===" ")&&!e.target.closest(".pzx")){e.preventDefault();s.click();}});}
gDragInit();
function gMenu(open){const m=$("#pzmenu"),b=$("[data-gme]");if(!m||!b)return;m.hidden=!open;b.setAttribute("aria-expanded",String(open));if(open){const a=m.querySelector("a");a&&a.focus({preventScroll:true});}}

/* ---- leaderboards (static JSON) ---- */
async function gJSON(u){const r=await fetch(u,{cache:"no-cache"});if(!r.ok)throw new Error(r.status);return r.json();}
function gTable(rows,round){if(!rows.length)return `<p class="note2">No scores yet.</p>`;const me=GS.profile&&GS.profile.displayName;
  return `<div class="tw"><table class="t gtab"><thead><tr><th class="n">Pos</th><th>Player</th><th class="n">Pts</th><th class="n" title="Correct winners">Wins</th><th class="n" title="Exact positions">Exact</th>${round?`<th class="n">Pole</th>`:`<th class="n">Races</th>`}<th></th></tr></thead><tbody>
   ${rows.map(r=>`<tr${me&&r.name===me?' class="gme"':""}><td class="n">${r.pos}</td><td><b>${esc(r.name)}</b>${r.guest?' <small class="gguesttag">Guest</small>':""}</td><td class="n"><b>${r.points}</b></td><td class="n">${r.winners}</td><td class="n">${r.exact}</td><td class="n">${round?(r.pole?"✓":"–"):r.races}</td><td><a class="grep" href="mailto:${esc(GMAIL())}?subject=${encodeURIComponent("Report Predictor name: "+r.name)}" title="Report this name" aria-label="Report the name ${esc(r.name)}">⚑</a></td></tr>`).join("")}</tbody></table></div>`;}
async function gLb(r){const box=$("#glbt");if(!box)return;try{if(!r){const j=GS.lb||(GS.lb=await gJSON(`/data/game/leaderboard-${GAMECFG.season||2026}.json`));box.innerHTML=`<p class="note2">${j.players} players · ${j.rounds.length} race${j.rounds.length===1?"":"s"} scored · top 100</p>`+gTable(j.top,false);}
  else{const j=GS.lbr[r]||(GS.lbr[r]=await gJSON(`/data/game/round-${r}.json`));const o=j.official;box.innerHTML=`<p class="note2">Official result: ${o.top5.map((n,i)=>`P${i+1} ${esc(gCar(n).last)}`).join(" · ")} · pole ${esc(gCar(o.pole).last)} · ${j.players} players</p>`+gTable(j.top,true);}}
  catch(e){box.innerHTML=`<p class="note2">No scores yet. Tables appear after the first scored Grand Prix.</p>`;}}
async function gMini(){const el=$("#glbmini");if(!el)return;try{const j=GS.lb||(GS.lb=await gJSON(`/data/game/leaderboard-${GAMECFG.season||2026}.json`));el.innerHTML=`<h2 class="pzst">Season leaders</h2>${gTable(j.top.slice(0,10),false)}<p><a href="${H("game-lb")}" data-go="game-lb">Full leaderboard →</a></p>`;}catch(e){el.innerHTML=`<h2 class="pzst">Season leaders</h2><p class="pzsmall">No scores yet: the table starts after the first Grand Prix of the game.</p>`;}}
/* ---- leagues ---- */
const GCODE="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function gCodeNew(){const a=new Uint32Array(8);crypto.getRandomValues(a);return [...a].map(x=>GCODE[x%GCODE.length]).join("");}
async function gLeagues(){const el=$("#gleagues");if(!el)return;const {m,db}=GS.fb;try{const q=await m.getDocs(m.query(m.collection(db,"leagues"),m.where("members","array-contains",GS.user.uid)));
  GS.leagues=q.docs.map(d=>Object.assign({id:d.id},d.data()));if(!GS.leagues.length){el.innerHTML=`<p class="note2">You're not in any league yet.</p>`;return;}
  el.innerHTML=GS.leagues.map(L=>`<section class="pzcard glg" data-glg="${L.id}"><div class="glgh"><h3>${esc(L.name)}</h3><span class="lbl">${L.members.length} of 50 · code <b class="gcode">${esc(L.joinCode)}</b> <button class="gbtn gsm" data-gcopycode="${esc(L.joinCode)}">Copy</button></span></div><div class="glgt"><p class="note2">Loading table…</p></div>
    <div class="gacts">${L.ownerUid===GS.user.uid?`<button class="gbtn gsm" data-glrename="${L.id}">Rename</button><button class="gbtn gsm gred" data-gldel="${L.id}">Delete league</button>`:`<button class="gbtn gsm" data-glleave="${L.id}">Leave</button>`}</div></section>`).join("");
  GS.leagues.forEach(gLeagueTable);}catch(e){el.innerHTML=`<p class="gmsg">${esc(gErr(e))}</p>`;}}
async function gLeagueTable(L){const box=document.querySelector(`[data-glg="${L.id}"] .glgt`);if(!box)return;const {m,db}=GS.fb;try{
  const names={},guest={};await Promise.all(L.members.map(async u=>{try{const s=await m.getDoc(m.doc(db,"pub",u));names[u]=s.exists()?s.data().name:"(left)";guest[u]=s.exists()&&!!s.data().guest;}catch(e){names[u]="—";}}));
  const T={};L.members.forEach(u=>T[u]={uid:u,name:names[u],points:0,winners:0,exact:0,races:0,lead:0});
  for(let i=0;i<L.members.length;i+=30){const q=await m.getDocs(m.query(m.collection(db,"scores"),m.where("uid","in",L.members.slice(i,i+30))));q.docs.forEach(d=>{const s=d.data(),t=T[s.uid];if(!t)return;t.points+=s.points;t.winners+=s.winners;t.exact+=s.exact;t.races++;t.lead+=s.lead||0;});}
  const rows=Object.values(T).map(t=>Object.assign(t,{lead:t.races?t.lead/t.races:0})).sort((a,b)=>b.points-a.points||b.winners-a.winners||b.exact-a.exact||b.lead-a.lead||a.name.localeCompare(b.name));
  let pos=0,prev=null;rows.forEach((r,i)=>{const k=[r.points,r.winners,r.exact,r.lead].join();if(k!==prev){pos=i+1;prev=k;}r.pos=pos;});
  const own=L.ownerUid===GS.user.uid;
  box.innerHTML=`<div class="tw"><table class="t gtab"><thead><tr><th class="n">Pos</th><th>Player</th><th class="n">Pts</th><th class="n">Wins</th><th class="n">Exact</th><th class="n">Races</th>${own?"<th></th>":""}</tr></thead><tbody>${rows.map(r=>`<tr${r.uid===GS.user.uid?' class="gme"':""}><td class="n">${r.pos}</td><td><b>${esc(r.name)}</b>${guest[r.uid]?' <small class="gguesttag">Guest</small>':""}${r.uid===L.ownerUid?' <small class="lbl">owner</small>':""}</td><td class="n"><b>${r.points}</b></td><td class="n">${r.winners}</td><td class="n">${r.exact}</td><td class="n">${r.races}</td>${own?`<td>${r.uid!==L.ownerUid?`<button class="gbtn gsm" data-glkick="${L.id}|${r.uid}">Remove</button>`:""}</td>`:""}</tr>`).join("")}</tbody></table></div>`;}catch(e){box.innerHTML=`<p class="gmsg">${esc(gErr(e))}</p>`;}}
/* ---- actions ---- */
async function gSignGoogle(){const {m,auth}=await gFB();try{await m.signInWithPopup(auth,new m.GoogleAuthProvider());}catch(e){if(e&&e.code==="auth/popup-blocked"){return m.signInWithRedirect(auth,new m.GoogleAuthProvider());}GS.msg=gErr(e);gRerender();}}
async function gSignGuest(){const {m,auth}=await gFB();try{await m.signInAnonymously(auth);GS.msg="";}catch(e){GS.msg=gErr(e);gRerender();}}
async function gEmail(f,up){const email=f.email.value.trim(),pw=f.password.value;GS.email=email;if(curKey()==="game")GS.goPicks=1;const {m,auth}=await gFB();GS.msg="";
  try{if(up){const c=await m.createUserWithEmailAndPassword(auth,email,pw);try{await m.sendEmailVerification(c.user);}catch(e){}GS.msg="Account created. We've emailed you a link: confirm your address to appear on the leaderboard. If it isn't in your inbox, check the spam or junk folder.";}
    else await m.signInWithEmailAndPassword(auth,email,pw);}catch(e){GS.msg=gErr(e);}gRerender();}
async function gForgot(){const i=document.querySelector("#gsign input[name=email]"),email=(i&&i.value.trim())||GS.email||"";GS.email=email;if(!email){GS.msg="Type your email address above, then choose Forgot password.";return gRerender();}
  const {m,auth}=await gFB();try{await m.sendPasswordResetEmail(auth,email);GS.msg=`If there is an account for ${email}, we've sent it a link to reset the password. Check the spam folder if it doesn't arrive.`;}catch(e){GS.msg=gErr(e);}gRerender();}
async function gPubSync(){const {m,db}=GS.fb,u=GS.fb.auth.currentUser;if(!u||!GS.profile)return;await u.getIdToken(true);await m.setDoc(m.doc(db,"pub",u.uid),{name:GS.profile.displayName,guest:gIsGuest(u)});}
/* "Save my account": link the guest to Google or email + password, so the same account (picks, points, leagues) carries on */
async function gLink(kind,f){const {m,auth}=GS.fb,u=auth.currentUser;GS.msg="";GS.linkMsg="";GS.linkAlt=null;const email=f?f.email.value.trim():"",pw=f?f.password.value:"";
  try{if(kind==="google")await m.linkWithPopup(u,new m.GoogleAuthProvider());else await m.linkWithCredential(u,m.EmailAuthProvider.credential(email,pw));
    GS.user=auth.currentUser;await gPubSync();
    if(kind==="email"){try{await m.sendEmailVerification(auth.currentUser);}catch(e){}GS.msg="Account saved. We've emailed you a link (check the spam folder if you can't see it): confirm your address to appear on the leaderboard. Sign in with your email and password on any device.";}
    else GS.msg="Account saved. Sign in with Google on any device to carry on.";}
  catch(e){const c=(e&&e.code)||"";
    if(["auth/credential-already-in-use","auth/email-already-in-use","auth/account-exists-with-different-credential","auth/provider-already-linked"].includes(c)){
      const what=kind==="google"?"That Google account":"That email address";
      GS.linkMsg=`${what} already belongs to another Track Almanac account, so nothing has been merged. Your guest picks are still here. You can save this guest account with a different ${kind==="google"?"Google account, or with email":"email address, or with Google"} instead. Or switch to the existing account: that deletes this guest account and its picks, and the existing account keeps its own.`;GS.linkAlt=kind;}
    else GS.msg=gErr(e);}
  gRerender();}
async function gWipe(u){const {m,db}=GS.fb;
  const picks=await m.getDocs(m.query(m.collection(db,"picks"),m.where("uid","==",u.uid)));for(const d of picks.docs)await m.deleteDoc(d.ref);
  const lg=await m.getDocs(m.query(m.collection(db,"leagues"),m.where("members","array-contains",u.uid)));
  for(const d of lg.docs){if(d.data().ownerUid===u.uid)await m.deleteDoc(d.ref);else await m.updateDoc(d.ref,{members:m.arrayRemove(u.uid)});}
  const b=m.writeBatch(db);if(GS.profile&&GS.profile.displayName)b.delete(m.doc(db,"names",GS.profile.displayName.toLowerCase()));b.delete(m.doc(db,"pub",u.uid));b.delete(m.doc(db,"users",u.uid));await b.commit();}
/* In-page confirm / prompt / notice in the Predictor's style. Browser pop-ups (confirm, alert, prompt) are often blocked
   inside the WhatsApp and Instagram in-app browsers, where the button then silently does nothing. Resolves true/false, or the typed text / null. */
function gAsk(o){document.querySelectorAll(".pzdlg").forEach(d=>d._close&&d._close(null));
  return new Promise(res=>{const prev=document.activeElement,w=document.createElement("div"),inp=o.input!=null;
  w.className="pz pzdlg";
  w.innerHTML=`<div class="pzdlgb" role="${o.notice?"dialog":"alertdialog"}" aria-modal="true" aria-labelledby="pzdlgt"${o.text?' aria-describedby="pzdlgx"':""}>
    <h3 id="pzdlgt">${esc(o.title)}</h3>${o.text?`<p id="pzdlgx">${esc(o.text)}</p>`:""}
    ${inp?`<label class="pzdlgl"><span>${esc(o.label||"")}</span><input name="dlg" value="${esc(o.input)}" maxlength="${o.max||40}" autocomplete="off" spellcheck="false"></label><p class="gmsg pzdlge" role="alert"></p>`:""}
    <div class="pzdlga">${o.notice?"":`<button type="button" class="gbtn" data-dlg="0">${esc(o.cancel||"Cancel")}</button>`}<button type="button" class="gbtn ${o.danger?"gred gredf":"gpri"}" data-dlg="1">${esc(o.ok||"OK")}</button></div></div>`;
  const done=v=>{if(!w.isConnected)return;w.remove();document.documentElement.classList.remove("pzdlgon");removeEventListener("popstate",pop);try{prev&&prev.focus&&prev.focus({preventScroll:true});}catch(e){}res(v);};
  const pop=()=>done(o.notice?true:null);w._close=done;
  const ok=()=>{if(!inp)return done(true);const i=w.querySelector("input"),v=i.value.trim(),bad=o.check?o.check(v):"";if(bad){w.querySelector(".pzdlge").textContent=bad;i.focus();return;}done(v);};
  const no=()=>done(o.notice?true:inp?null:false);
  w.addEventListener("click",e=>{const b=e.target.closest("[data-dlg]");if(b)return b.dataset.dlg==="1"?ok():no();if(!e.target.closest(".pzdlgb"))no();});
  w.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();no();}
    else if(e.key==="Enter"&&e.target.name==="dlg"){e.preventDefault();ok();}
    else if(e.key==="Tab"){const f=[...w.querySelectorAll("input,button")],a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus();}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus();}}});
  addEventListener("popstate",pop);
  document.body.appendChild(w);document.documentElement.classList.add("pzdlgon");
  const f=inp?w.querySelector("input"):w.querySelector(o.danger||o.notice?'[data-dlg="'+(o.notice?1:0)+'"]':'[data-dlg="1"]');f.focus({preventScroll:true});if(inp)f.select();});}
const gNotice=(text,title)=>gAsk({title:title||"Something went wrong",text,notice:1});
/* Guest bar on every game page while playing as a guest: collapsible, not dismissable */
function gGuestBar(){if(!(GS.user&&GS.profile&&gIsGuest(GS.user)))return "";let c=false;try{c=localStorage.getItem("ta-gbar")==="0";}catch(e){}
  return `<div class="pzgbar${c?" closed":""}"><button class="pzgbt" type="button" data-gbar aria-expanded="${!c}" aria-controls="pzgbarb"><span class="pzgbi" aria-hidden="true">!</span><span class="pzgbtx"><b>Playing as a guest</b><span><i class="pzgbd"> · </i>picks saved on this device only</span></span><svg class="pzgbc" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="sr">${c?"Show":"Hide"} save options</span></button>
    <div class="pzgbb" id="pzgbarb"${c?" hidden":""}><button class="gbtn gsm gg" type="button" data-glink="google">${GSVG}Save with Google</button><a class="gbtn gsm" href="${H("game-account")}" data-go="game-account" data-gbaremail>Save with email</a></div></div>`;}
async function gSwitch(kind){if(!await gAsk({title:"Switch accounts?",text:"This deletes this guest account and its picks, then switches to your existing account. The existing account keeps its own picks.",ok:"Delete guest and switch",cancel:"Keep playing as guest",danger:1}))return;const {m,auth}=GS.fb,u=auth.currentUser;
  try{await gWipe(u);try{await m.deleteUser(u);}catch(e){await m.signOut(auth);}GS.linkMsg="";GS.amode="in";GS.eopen=kind!=="google";GS.msg="Guest account deleted. Sign in to your existing account.";if(kind==="google")await gSignGoogle();else gRerender();}catch(e){GS.msg=gErr(e);gRerender();}}
async function gSaveProfile(f,isNew){const {m,db}=GS.fb,u=GS.user,name=f.name.value.trim(),country=f.country.value;const bad=gNameOk(name);if(bad){GS.msg=bad;return gRerender();}
  if(isNew&&!f.age.checked){GS.msg="Please confirm your age.";return gRerender();}
  let step="checking the name";
  try{if(isNew){step="reading your profile";const ex=await m.getDoc(m.doc(db,"users",u.uid));
      if(ex.exists()){GS.profile=ex.data();GS.msg="";gRerender();gLoadStand();gAfterReady();return;}}   /* a profile that was there all along (it failed to load earlier) */
    step="checking the name";const low=name.toLowerCase(),old=GS.profile&&GS.profile.displayName,taken=await m.getDoc(m.doc(db,"names",low));
    if(taken.exists()&&taken.data().uid!==u.uid){GS.msg="That name is taken. Try another.";return gRerender();}
    const b=m.writeBatch(db);if(!taken.exists())b.set(m.doc(db,"names",low),{uid:u.uid});
    if(old&&old.toLowerCase()!==low)b.delete(m.doc(db,"names",old.toLowerCase()));
    const prof=isNew?{displayName:name,createdAt:m.serverTimestamp(),ageOk:true}:{displayName:name};if(country)prof.country=country;
    if(isNew)b.set(m.doc(db,"users",u.uid),prof);else b.update(m.doc(db,"users",u.uid),Object.assign({country:country||""},prof));
    b.set(m.doc(db,"pub",u.uid),{name,guest:gIsGuest(u)});step="saving your profile";await b.commit();step="loading your profile";const s=await m.getDoc(m.doc(db,"users",u.uid));GS.profile=s.data();GS.msg=isNew&&!gNeedsVerify(u)?"":isNew?GS.msg:"Saved.";}
  catch(e){console.warn("Predictor profile:",step,e);GS.msg=(e&&e.code==="permission-denied"?"That didn't work":gErr(e).replace(/\.$/,""))+` (while ${step}${e&&e.code?": "+e.code:""}). Please try again, and if it keeps happening, email ${GMAIL()}.`;}
  if(isNew&&GS.profile&&curKey()==="game"&&!GS.pend){GS.goPicks=0;GS.msg="";gLoadStand();return go("game-picks");}
  gRerender();if(isNew&&GS.profile){gLoadStand();gAfterReady();}}
async function gDelete(f){const {m,auth}=GS.fb,u=auth.currentUser,pv=gProv(u),pw=f.password?f.password.value:"";
  try{/* confirm who it is first (while the click still counts as the user's action, so a Google window may open) */
    if(!u.isAnonymous&&pv.includes("password")&&pw)await m.reauthenticateWithCredential(u,m.EmailAuthProvider.credential(u.email,pw));
    else if(!u.isAnonymous&&pv.includes("google.com")&&Date.now()-Date.parse(u.metadata&&u.metadata.lastSignInTime||0)>240e3)await m.reauthenticateWithPopup(u,new m.GoogleAuthProvider());
    GS.msg="Deleting…";gRerender();await gWipe(u);
    try{await m.deleteUser(u);}catch(e){if(e.code==="auth/requires-recent-login"){await m.signOut(auth);GS.msg="Your game data is deleted. Your sign-in couldn't be removed this time: sign in again and delete the account once more.";return go("game");}throw e;}
    gPendClear();GS.msg="Your account and game data are deleted.";go("game");}catch(e){GS.msg=gErr(e);gRerender();}}
async function gVerifyAgain(){const {m,auth}=GS.fb;try{await m.sendEmailVerification(auth.currentUser);GS.msg="Sent. Check your inbox (and the spam folder).";}catch(e){GS.msg=gErr(e);}gRerender();}
async function gVerifyCheck(){const {m,auth}=GS.fb;try{await m.reload(auth.currentUser);await auth.currentUser.getIdToken(true);GS.user=auth.currentUser;
  GS.msg=GS.user.emailVerified?"Thanks, your email address is confirmed. You'll appear on the leaderboard from the next table update.":"Not confirmed yet. Open the link in the email first, then try again.";}catch(e){GS.msg=gErr(e);}gRerender();}
document.addEventListener("submit",e=>{const f=e.target.closest("form[data-gform]");if(!f)return;e.preventDefault();const k=f.dataset.gform;
  if(k==="emailin"||k==="emailup")return gEmail(f,k==="emailup");if(!GS.fb)return;
  if(k==="profile")return gSaveProfile(f,true);if(k==="rename")return gSaveProfile(f,false);if(k==="delete")return f.confirm.value==="DELETE"&&gDelete(f);
  if(k==="linkemail")return gLink("email",f);
  const {m,db}=GS.fb;
  if(k==="lcreate"){const name=f.name.value.trim(),bad=gNameOk(name);if(bad){GS.msg=bad;return gRerender();}
    (async()=>{for(let i=0;i<4;i++){const code=gCodeNew();try{await m.setDoc(m.doc(db,"leagues",code),{name,ownerUid:GS.user.uid,joinCode:code,members:[GS.user.uid],createdAt:m.serverTimestamp()});GS.msg=`League created. Share the code ${code} with your friends.`;break;}catch(e){if(i===3)GS.msg=gErr(e);}}gRerender();})();}
  if(k==="ljoin"){const code=f.code.value.trim().toUpperCase();if(!/^[A-HJ-NP-Z2-9]{8}$/.test(code)){GS.msg="That code isn't valid: 8 letters and numbers.";return gRerender();}
    m.updateDoc(m.doc(db,"leagues",code),{members:m.arrayUnion(GS.user.uid)}).then(()=>{GS.msg="You've joined the league.";gRerender();}).catch(e=>{GS.msg=e.code==="not-found"?"No league has that code.":e.code==="permission-denied"?"You can't join that league: you may already be in it, or it is full.":gErr(e);gRerender();});}});
document.addEventListener("change",e=>{if(e.target.id==="grsel"){const r=gRounds().find(x=>x.r===+e.target.value);GS.round=r;GS.pick=null;GS.sel=0;GS.dirty=false;GS.msg="";history.replaceState(null,"",PATHMODE?keyToPath("game-picks")+"?round="+r.r:location.hash);gPaintPicks();if(GS.fb&&GS.user)gLoadPick();}
  if(e.target.id==="glbr")gLb(e.target.value);});
function gClick(e){if(!$(".pz"))return false;
  const mb=e.target.closest("[data-gme]"),menu=$("#pzmenu");if(mb){gMenu(menu&&menu.hidden);return true;}
  if(menu&&!menu.hidden&&!e.target.closest(".pzmenu"))gMenu(false);
  const gs=e.target.closest("[data-gsign]");if(gs){if(curKey()==="game")GS.goPicks=1;if(gs.dataset.gsign==="guest")gSignGuest();else gSignGoogle();return true;}
  const ge=e.target.closest("[data-gemail]");if(ge){GS.eopen=!GS.eopen;GS.msg="";gRerender();if(GS.eopen){const i=document.querySelector("#gemail input[name=email]");if(i)i.focus({preventScroll:true});const f=$("#gemail");if(f)f.scrollIntoView({block:"nearest",behavior:"smooth"});}return true;}
  const gm=e.target.closest("[data-gmode]");if(gm){GS.amode=gm.dataset.gmode;GS.msg="";gRerender();const p=$("#gsign");if(p&&gm.dataset.gmode==="guest")p.scrollIntoView({block:"nearest",behavior:"smooth"});return true;}
  if(e.target.closest("[data-gforgot]")){gForgot();return true;}
  /* back out of the nickname step: a guest with no nickname yet has nothing saved, so the half-made guest account is deleted */
  if(e.target.closest("[data-gback]")&&GS.fb){const {m,auth}=GS.fb,u=auth.currentUser;GS.amode="in";GS.eopen=false;GS.msg="";
    (async()=>{try{if(u&&u.isAnonymous&&!GS.profile)await m.deleteUser(u);else await m.signOut(auth);}catch(err){try{await m.signOut(auth);}catch(e2){}}gRerender();})();return true;}
  if(e.target.closest("[data-gout]")){gMenu(false);if(!GS.fb)return true;
    (async()=>{if(gIsGuest(GS.user)&&!await gAsk({title:"Sign out of this guest account?",text:"A guest account lives on this device only. If you sign out, it and its picks can't be recovered. Save your account first to keep them.",ok:"Sign out anyway",cancel:"Stay signed in",danger:1}))return;
      GS.stand=undefined;GS._standFor=null;GS.fb.m.signOut(GS.fb.auth);})();return true;}
  const gb=e.target.closest("[data-gbar]");if(gb){const bar=gb.closest(".pzgbar"),open=bar.classList.contains("closed");bar.classList.toggle("closed",!open);gb.setAttribute("aria-expanded",String(open));bar.querySelector(".pzgbb").hidden=!open;gb.querySelector(".sr").textContent=(open?"Hide":"Show")+" save options";try{localStorage.setItem("ta-gbar",open?"1":"0");}catch(err){}return true;}
  if(e.target.closest("[data-gbaremail]")){const fe=()=>{const i=document.querySelector('form[data-gform="linkemail"] input[name=email]');if(i){i.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});i.focus({preventScroll:true});}return !!i;};
    if(curKey()==="game-account"){e.preventDefault();fe();return true;}let n=0;const t=setInterval(()=>{if(fe()||++n>20)clearInterval(t);},150);return false;}
  if(e.target.closest("[data-glink]")&&GS.fb){gLink("google");return true;}
  const sw=e.target.closest("[data-gswitch]");if(sw&&GS.fb){gSwitch(sw.dataset.gswitch);return true;}
  if(e.target.closest("[data-gverify]")&&GS.fb){gVerifyAgain();return true;}
  if(e.target.closest("[data-greload]")&&GS.fb){gVerifyCheck();return true;}
  const gx=e.target.closest("[data-gx]");if(gx&&GS.pick){const i=+gx.dataset.gx;gUiSet(GS.pick,i,null);GS.sel=i;GS.dirty=true;GS.msg="";gPaintPicks();return true;}
  const sl=e.target.closest("[data-gslot]");if(sl&&!sl.closest(".locked")){if(GS._nodrop&&Date.now()-GS._nodrop<350)return true;GS.sel=+sl.dataset.gslot;gPaintPicks();return true;}
  const dc=e.target.closest("[data-gcar]");if(dc){if(GS._nodrop&&Date.now()-GS._nodrop<350)return true;gPlace(+dc.dataset.gcar);return true;}
  if(e.target.closest("[data-gsave]")){gSave();return true;}
  if(e.target.closest("[data-gcopy]")){gCopy();return true;}
  if(e.target.closest("[data-gclear]")){GS.pick=gEmptyPick();GS.sel=0;GS.dirty=true;GS.msg="";gPaintPicks();return true;}
  const cc=e.target.closest("[data-gcopycode]");if(cc){navigator.clipboard&&navigator.clipboard.writeText(cc.dataset.gcopycode).then(()=>{cc.textContent="Copied";});return true;}
  if(!GS.fb)return false;const {m,db}=GS.fb;
  const lr=e.target.closest("[data-glrename]");if(lr){const L=GS.leagues.find(x=>x.id===lr.dataset.glrename);gAsk({title:"Rename league",label:"League name",input:L.name,max:20,ok:"Rename",check:v=>gNameOk(v)}).then(n=>{if(n&&n!==L.name)m.updateDoc(m.doc(db,"leagues",L.id),{name:n}).then(gLeagues).catch(err=>gNotice(gErr(err)));});return true;}
  const ld=e.target.closest("[data-gldel]");if(ld){gAsk({title:"Delete this league?",text:"It is deleted for every member. Their own picks and points are not affected.",ok:"Delete league",danger:1}).then(y=>{if(y)m.deleteDoc(m.doc(db,"leagues",ld.dataset.gldel)).then(gLeagues).catch(err=>gNotice(gErr(err)));});return true;}
  const ll=e.target.closest("[data-glleave]");if(ll){gAsk({title:"Leave this league?",text:"You can rejoin later with its join code.",ok:"Leave league",danger:1}).then(y=>{if(y)m.updateDoc(m.doc(db,"leagues",ll.dataset.glleave),{members:m.arrayRemove(GS.user.uid)}).then(gLeagues).catch(err=>gNotice(gErr(err)));});return true;}
  const lk=e.target.closest("[data-glkick]");if(lk){const [id,u]=lk.dataset.glkick.split("|");gAsk({title:"Remove this player?",text:"They leave the league. They can rejoin with the join code unless you change it.",ok:"Remove player",danger:1}).then(y=>{if(y)m.updateDoc(m.doc(db,"leagues",id),{members:m.arrayRemove(u)}).then(gLeagues).catch(err=>gNotice(gErr(err)));});return true;}
  return false;}
/* ---------- HISTORY · REGULATIONS: every rules era 1946→future, with stats from the results (data/regulations.json) ---------- */
let REGS=null,REGLOAD=null;
function loadRegs(){if(REGS)return Promise.resolve(REGS);if(!REGLOAD)REGLOAD=fetch(`/data/regulations.json?v=${REGV}`).then(r=>{if(!r.ok)throw new Error(r.status);return r.json();}).then(j=>(REGS=j)).catch(e=>{REGLOAD=null;throw e;});return REGLOAD;}
const RTC={"ferrari":"#e8002d","mclaren":"#ff8000","williams":"#2f6fe0","mercedes":"#00c8b4","red-bull":"#3a5bd9","lotus":"#2e9e4f","brabham":"#7fb3e6","cooper":"#1f6f3f","maserati":"#a33","alfa-romeo":"#b5121b","renault":"#ffd23f","benetton":"#46c3a5","tyrrell":"#5b7fbf","brm":"#6a7f2a","vanwall":"#0b6b4f","brawn":"#d6f23c","matra":"#2a52be","ligier":"#4aa3df","kurtis-kraft":"#8a8a8a"};
const RAREA={engine:"#ff8a3d",aero:"#3d8bff",tyres:"#ff4d5e",safety:"#43c56b",sport:"#c06bff",money:"#e8c45a"};
const rtcol=i=>{const t=HIST.tby[i];return (t&&RTC[t.id])||"#6b7a8f";};
const regEra=y=>REGS.eras.find(e=>y>=e.y[0]&&y<=e.y[1]&&e.id!=="1946")||null;
function regYear(y){const Y=HIST.yw[String(y)];if(!Y)return null;const c=Object.entries(Y.c).map(([k,v])=>[+k,v]).sort((a,b)=>b[1]-a[1]);
  const ch=HIST.champs.find(x=>x.y===y),cc=HIST.cchamps.find(x=>x.y===y);
  return {n:Y.n,c,ch:ch?[(HIST.by[ch.top[0][0]]||{}).n,ch.done]:null,cc:cc?[cc.top[0][1],cc.done]:null};}
function regStats(e){const ys=[];for(let y=Math.max(1950,e.y[0]);y<=Math.min(HIST.now,e.y[1]);y++)if(HIST.yw[String(y)])ys.push(y);if(!ys.length)return null;
  const W={};let n=0;ys.forEach(y=>{const Y=HIST.yw[String(y)];n+=Y.n;Object.entries(Y.c).forEach(([k,v])=>W[k]=(W[k]||0)+v);});
  const top=Object.entries(W).map(([k,v])=>[+k,v]).sort((a,b)=>b[1]-a[1]);
  const dch=ys.map(y=>{const c=HIST.champs.find(x=>x.y===y);return c&&c.done?[y,(HIST.by[c.top[0][0]]||{}).n]:null;}).filter(Boolean);
  const cch={};ys.forEach(y=>{const c=HIST.cchamps.find(x=>x.y===y);if(c&&c.done){const t=c.top[0][1].split("-")[0];cch[t]=(cch[t]||[]).concat(y);}});
  return {ys,n,top,dch,cch};}
function regStatsBox(e){const S=regStats(e);if(!S)return "";const max=S.top[0][1];
  const yr=S.ys[0]===S.ys[S.ys.length-1]?String(S.ys[0]):`${S.ys[0]}–${S.ys[S.ys.length-1]}`;
  return `<div class="rgst" data-rv><div class="rgsh"><span class="lbl">The results, ${yr}</span><b><span data-count="${S.n}">${S.n}</span> races</b></div>
    <div class="rgbars">${S.top.slice(0,5).map(([i,w])=>`<div class="rgbar"><span>${esc(HIST.tby[i].n)}</span><i><em style="--w:${(100*w/max).toFixed(1)}%;background:${rtcol(i)}"></em></i><b data-count="${w}">${w}</b><small>${Math.round(100*w/S.n)}%</small></div>`).join("")}</div>
    ${Object.keys(S.cch).length?`<p><span class="lbl">Constructors' titles</span> ${Object.entries(S.cch).sort((a,b)=>b[1].length-a[1].length).map(([t,ys])=>`<b>${esc(t)}</b> ${ys.length}`).join(" · ")}</p>`:""}
    ${S.dch.length?`<p><span class="lbl">Drivers' champions</span> ${S.dch.map(([y,n])=>`${y} ${esc(n||"")}`).join(" · ")}</p>`:""}</div>`;}
function viewRegs(){const R=REGS,A=R.areas;
  const eras=R.eras;
  const split=t=>[...t].map((c,i)=>c===" "?`<span class="sp"> </span>`:`<span class="ch" style="--i:${i}">${esc(c)}</span>`).join("");
  const words=["Ground effect","Turbo","Halo","Slicks","DRS","Active aero","Refuelling","Grooved tyres","KERS","Cost cap","V10","Fan car","Hybrid","Sustainable fuel"];
  const mq=words.map(w=>`<span>${esc(w)}</span><i>✦</i>`).join("");
  return `<div class="hist regs" data-mode="g">
    <header class="rghero" id="rghero"><div class="rghl"><span class="lbl">Formula 1 history · Regulations</span>
      <h1 class="rgtitle" aria-label="The rulebook"><span class="rgw">${split("THE")}</span><span class="rgw rgw2">${split("RULEBOOK")}</span></h1>
      <p class="rgsub dlink">${esc(R.intro[0])}</p>${htabs("g")}</div>
      <div class="rghn" aria-hidden="true"><b id="rgcount">1946</b><span>${eras.length} eras · ${HIST.races} Grands Prix · one rulebook rewritten again and again</span></div>
      <div class="rgmq" aria-hidden="true"><div class="rgmqi">${mq}${mq}</div></div></header>
    <nav class="rgrail" aria-label="Eras on this page">${eras.map(e=>`<a href="#era-${e.id}" data-rgj="${e.id}" data-rail="${e.id}"><i></i><span>${e.y[0]}</span></a>`).join("")}<b class="rgrf"></b></nav>
    <div class="rgintro dlink">${R.intro.slice(1).map(p=>`<p>${esc(p)}</p>`).join("")}<p class="note2">Words with a dotted underline are in the <a href="${H("dictionary")}" data-go="dictionary">F1 dictionary</a>: hover or tap one for a short explanation.</p></div>
    <nav class="rgnav" aria-label="Eras">${eras.map(e=>`<a href="#era-${e.id}" data-rgj="${e.id}"><b>${e.y[0]===e.y[1]?e.y[0]:e.y[0]+"–"+String(e.y[1]).slice(-2)}</b><span>${esc(e.name)}</span></a>`).join("")}</nav>
    <section class="dsec"><div class="sec"><h2>Who won, year by year</h2><span class="lbl">Share of race wins per team · 1950–60 include the Indianapolis 500 · select a year</span></div>${regStrip()}</section>
    <section class="dsec"><div class="sec"><h2>Explore a season</h2><span class="lbl">The rules in force and how it went</span></div>${regExplorer()}</section>
    ${eras.map(e=>{const S=e.stats===false?null:regStats(e),tc=S&&S.top[0]?rtcol(S.top[0][0]):"var(--signal)";return `<section class="rgera" id="era-${e.id}" style="--tc:${tc}"><span class="rgghost" aria-hidden="true">${e.y[0]}</span><div class="rgeh" data-rv><span class="rgy">${e.y[0]===e.y[1]?e.y[0]:e.y[0]+"–"+e.y[1]}</span><div><h2>${esc(e.name)}</h2><span class="lbl">${esc(e.tag)}</span></div></div>
      <div class="rgbody"><div class="rgtext dlink"><p class="rgplain" data-rv>${esc(e.plain)}</p>
        <h3>What changed</h3><ul class="rgch">${e.changes.map(([a,t],i)=>`<li data-rv style="--ac:${RAREA[a]};--i:${i}"><span class="rga">${esc(A[a])}</span>${esc(t)}</li>`).join("")}</ul>
        <h3>What it meant</h3><p>${esc(e.meant)}</p>${e.nailed?`<p class="rgnail"><b>Who got it right</b> ${esc(e.nailed)}</p>`:""}</div>
        ${e.stats===false?"":regStatsBox(e)}</div></section>`;}).join("")}
    <section class="dsec"><div class="sec"><h2>Engines over the years</h2><span class="lbl">Engine size allowed</span></div>${regEngChart()}</section>
    <section class="dsec"><div class="sec"><h2>Minimum weight</h2><span class="lbl">Lightest a car may be · includes the driver from 1995</span></div>${regWeightChart()}</section>
    <section class="dsec"><div class="sec"><h2>Points systems</h2><span class="lbl">For the top finishers of a Grand Prix</span></div>${regPoints()}</section>
    <p class="note2">Race and title figures come from this site's results (F1DB and the 2026 season). Sources for the rules: ${R.sources.map(([t,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(" · ")}.</p></div>`;}
function regStrip(){const y0=1950,y1=HIST.now,N=y1-y0+1,W=1000,Hh=150,bw=W/N;let bars="";
  for(let y=y0;y<=y1;y++){const Y=regYear(y);if(!Y)continue;let acc=0;const x=(y-y0)*bw;
    Y.c.forEach(([i,w])=>{const h=Hh*w/Y.n;bars+=`<rect class="rgsb" style="--d:${((y-y0)*12)}ms" x="${(x+.5).toFixed(2)}" y="${(Hh-acc-h).toFixed(2)}" width="${(bw-1).toFixed(2)}" height="${h.toFixed(2)}" fill="${rtcol(i)}"/>`;acc+=h;});
    bars+=`<rect class="rghit" data-ry="${y}" x="${x.toFixed(2)}" y="0" width="${bw.toFixed(2)}" height="${Hh+20}" fill="transparent"/>`;}
  const marks=REGS.eras.filter(e=>e.y[0]>=1950&&e.y[0]<=y1).map(e=>{const x=(e.y[0]-y0)*bw;return `<line x1="${x}" x2="${x}" y1="-6" y2="${Hh}" class="rgmk"/><text x="${x+3}" y="${Hh+14}" class="rgml">${e.y[0]}</text>`;}).join("");
  return `<div class="rgstrip" data-rv><svg viewBox="0 -8 ${W} ${Hh+24}" preserveAspectRatio="none" role="img" aria-label="Share of wins per team in every season since 1950">${bars}${marks}<rect class="rgsel" x="0" y="-8" width="${bw}" height="${Hh+8}"/></svg></div><div class="rgread" id="rgread" aria-live="polite">${regReadout(1988)}</div>`;}
function regReadout(y){const Y=regYear(y);if(!Y)return "";const e=regEra(y);
  return `<b>${y}</b> <span class="lbl">${e?esc(e.name):""}</span> ${Y.c.slice(0,3).map(([i,w])=>`<span class="rgk"><i style="background:${rtcol(i)}"></i>${esc(HIST.tby[i].n)} ${w}</span>`).join("")}<span class="rgk">of ${Y.n} races</span>${Y.ch?`<span class="rgk">Champion: <b>${esc(Y.ch[0]||"")}</b>${Y.ch[1]?"":" (leading)"}</span>`:""}`;}
function regRules(y){const R=REGS;const en=R.engines.filter(x=>y>=x[0]&&y<=x[1]).pop();const wt=R.weight.filter(x=>x[0]<=y).pop();const pt=R.points.find(x=>y>=x[0]&&y<=x[1]);return {en,wt,pt};}
function regExplorer(){return `<div class="rgx"><div class="rgxs"><input type="range" id="rgy" min="1950" max="${HIST.now}" value="1988" aria-label="Season"><div class="rgxy" id="rgxy"></div></div><div id="rgxo">${regExplore(1988)}</div></div>`;}
function regExplore(y){const {en,wt,pt}=regRules(y),Y=regYear(y),e=regEra(y);
  const box=(l,v,s)=>`<div><span class="lbl">${l}</span><b>${v}</b>${s?`<small>${s}</small>`:""}</div>`;
  return `<div class="rgxh"><b>${y}</b>${e?`<a href="#era-${e.id}" data-rgj="${e.id}">${esc(e.name)} →</a>`:""}</div>
   <div class="rgxg dlink">${box("Engine",en?esc(en[2]):"—","")}${box("Minimum weight",wt?wt[1]+" kg":"None","")}${box("Points for 1st to last scorer",pt?pt[2].join(" · "):"—",pt&&pt[4]?esc(pt[4]):"")}
   ${box("Drivers' champion",Y&&Y.ch?esc(Y.ch[0]||""):"—",Y&&Y.ch&&!Y.ch[1]?"Leading, season under way":"")}${box("Constructors' champion",Y&&Y.cc?esc(Y.cc[0]):(y<1958?"No title before 1958":"—"),"")}${box("Most wins",Y&&Y.c[0]?`${esc(HIST.tby[Y.c[0][0]].n)} ${Y.c[0][1]} of ${Y.n}`:"—","")}</div>`;}
function regEngChart(){const E=REGS.engines,W=1000,Hh=200,x0=1946,x1=2030,X=y=>(y-x0)/(x1-x0+1)*W,Y=v=>Hh-v/5*Hh;
  const bars=E.map(([a,b,l,v])=>`<g class="rgeb" style="--d:${(a-x0)*14}ms"><rect x="${X(a).toFixed(1)}" y="${Y(v).toFixed(1)}" width="${(X(b+1)-X(a)-2).toFixed(1)}" height="${(Hh-Y(v)).toFixed(1)}" rx="2"/><text x="${(X(a)+4).toFixed(1)}" y="${(Y(v)-6).toFixed(1)}">${v} L</text><title>${a}–${b}: ${esc(l)}</title></g>`).join("");
  const ax=[1950,1960,1970,1980,1990,2000,2010,2020,2030].map(y=>`<text class="rgax" x="${X(y)}" y="${Hh+16}" text-anchor="middle">${y}</text>`).join("");
  return `<div class="rgchart" data-rv><svg viewBox="0 -24 ${W} ${Hh+44}" role="img" aria-label="Maximum engine size from 1946 to 2030">${bars}${ax}</svg><p class="note2 dlink">Turbo or supercharged engines were allowed a smaller size: 1.5 litres supercharged until 1953 and turbo engines of 1.5 litres from 1977 to 1988. Today's engines are 1.6-litre turbo V6s with hybrid systems.</p></div>`;}
function regWeightChart(){const P=REGS.weight,W=1000,Hh=200,x0=1958,x1=2028,X=y=>(y-x0)/(x1-x0)*W,lo=400,hi=850,Y=v=>Hh-(v-lo)/(hi-lo)*Hh;
  let d="";P.forEach(([y,v],k)=>{const nx=k<P.length-1?P[k+1][0]:HIST.now+1;d+=`${k?"L":"M"}${X(y).toFixed(1)} ${Y(v).toFixed(1)} L${X(nx).toFixed(1)} ${Y(v).toFixed(1)} `;});
  const pts=P.map(([y,v])=>`<g class="rgwp"><circle cx="${X(y).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="4"/><title>${y}: ${v} kg</title></g>`).join("");
  const gy=[450,550,650,750,850].map(v=>`<line class="rgg" x1="0" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/><text class="rgax" x="4" y="${Y(v)-4}">${v} kg</text>`).join("");
  const ax=[1960,1970,1980,1990,2000,2010,2020].map(y=>`<text class="rgax" x="${X(y)}" y="${Hh+16}" text-anchor="middle">${y}</text>`).join("");
  return `<div class="rgchart" data-rv><svg viewBox="0 -10 ${W} ${Hh+30}" role="img" aria-label="Minimum car weight since 1961">${gy}<path class="rgwl" pathLength="1" d="${d}"/>${pts}${ax}</svg><p class="note2 dlink">Weight limits stop teams building flimsy, ultra-light cars. Cars got much heavier in the hybrid era because of batteries, motors and safety structures such as the halo; the 2026 rules cut 32 kg.</p></div>`;}
function regPoints(){return `<div class="tw"><table class="t" data-fz="1"><thead><tr><th>Years</th>${[1,2,3,4,5,6,7,8,9,10].map(n=>`<th class="n">${ordinal(n)}</th>`).join("")}<th>Notes</th></tr></thead><tbody>${REGS.points.map(([a,b,p,fl,note])=>`<tr><td class="m"><b>${a===b?a:a+"–"+b}</b></td>${[0,1,2,3,4,5,6,7,8,9].map(k=>`<td class="n">${p[k]!=null?p[k]:'<span style="color:var(--ink-3)">–</span>'}</td>`).join("")}<td class="dlink" style="color:var(--ink-2)">${esc(note)}</td></tr>`).join("")}</tbody></table></div>`;}
function regsInit(){dictLink($(".regs"));regsMotion();const sv=$(".rgstrip svg");if(sv){const pick=e=>{const b=sv.getBoundingClientRect();const y=1950+Math.floor((e.clientX-b.left)/b.width*(HIST.now-1950+1));if(y>=1950&&y<=HIST.now&&y!==sv._y){sv._y=y;regSel(y);}};sv.addEventListener("pointermove",pick);sv.addEventListener("pointerdown",pick);}const r=$("#rgy");if(r){const f=()=>{const y=+r.value;$("#rgxo").innerHTML=regExplore(y);dictLink($("#rgxo"));regSel(y);};r.addEventListener("input",f);regSel(+r.value);}}
/* motion: reveal on scroll, counters, hero year counter, scroll-linked era fill, ghost-year parallax, era rail, pointer spotlight.
   Everything is skipped (content shown as is) when the reader prefers reduced motion. */
const RM=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
function countUp(el,dur){const to=+el.dataset.count;if(el._c)return;el._c=1;if(RM()){el.textContent=to;return;}const t0=performance.now(),from=0;
  const step=t=>{const k=Math.min(1,(t-t0)/(dur||900)),v=Math.round(from+(to-from)*(1-Math.pow(1-k,3)));el.textContent=v.toLocaleString();if(k<1)requestAnimationFrame(step);};requestAnimationFrame(step);}
function regsMotion(){const root=$(".regs");if(!root)return;root.classList.add("mo");
  if(RM()){root.classList.add("still");root.querySelectorAll("[data-rv]").forEach(e=>e.classList.add("in"));}
  else{const io=new IntersectionObserver(es=>es.forEach(x=>{if(!x.isIntersecting)return;x.target.classList.add("in");x.target.querySelectorAll("[data-count]").forEach(c=>countUp(c));io.unobserve(x.target);}),{rootMargin:"0px 0px -8% 0px",threshold:.08});
    root.querySelectorAll("[data-rv]").forEach(e=>io.observe(e));}
  /* hero: year ticks from 1946 to now */
  const hc=$("#rgcount");if(hc){if(RM())hc.textContent=HIST.now;else{const t0=performance.now()+500,d=2200;const f=t=>{const k=Math.max(0,Math.min(1,(t-t0)/d));hc.textContent=Math.round(1946+(HIST.now-1946)*(1-Math.pow(1-k,4)));if(k<1&&hc.isConnected)requestAnimationFrame(f);};requestAnimationFrame(f);}}
  /* pointer spotlight in the hero */
  const hero=$("#rghero");if(hero&&!RM())hero.addEventListener("pointermove",e=>{const r=hero.getBoundingClientRect();hero.style.setProperty("--mx",((e.clientX-r.left)/r.width*100).toFixed(1)+"%");hero.style.setProperty("--my",((e.clientY-r.top)/r.height*100).toFixed(1)+"%");},{passive:true});
  const eras=[...root.querySelectorAll(".rgera")],rail=[...root.querySelectorAll("[data-rail]")],rf=$(".rgrf"),mq=$(".rgmqi");let lastY=scrollY,vel=0,q=0;
  const tick=()=>{q=0;if(!root.isConnected)return;const vh=innerHeight;let cur=-1;
    eras.forEach((s,k)=>{const r=s.getBoundingClientRect();if(r.top<vh*.45)cur=k;if(r.bottom<0||r.top>vh)return;
      const p=Math.max(0,Math.min(1,(vh*.85-r.top)/(vh*.6)));s.style.setProperty("--p",p.toFixed(3));
      const g=s.querySelector(".rgghost");if(g&&!RM())g.style.transform=`translate3d(0,${((r.top-vh/2)*-.18).toFixed(1)}px,0)`;});
    rail.forEach((a,k)=>a.classList.toggle("on",k===cur));
    if(rf&&eras.length){const a=eras[0].getBoundingClientRect().top+scrollY,b=eras[eras.length-1].getBoundingClientRect().bottom+scrollY;rf.style.transform=`scaleY(${Math.max(0,Math.min(1,(scrollY+vh*.45-a)/(b-a))).toFixed(3)})`;}
    root.classList.toggle("railon",cur>=0&&eras[eras.length-1].getBoundingClientRect().bottom>vh*.3);
    vel=vel*.85+(scrollY-lastY)*.15;lastY=scrollY;if(mq&&!RM())mq.style.setProperty("--sk",Math.max(-12,Math.min(12,vel*.4)).toFixed(2)+"deg");};
  const on=()=>{if(!q)q=requestAnimationFrame(tick);};addEventListener("scroll",on,{passive:true});addEventListener("resize",on,{passive:true});tick();}
function regSel(y){const sel=$(".rgsel"),hit=$(`.rghit[data-ry="${y}"]`);if(sel&&hit){sel.setAttribute("x",hit.getAttribute("x"));}const rd=$("#rgread");if(rd)rd.innerHTML=regReadout(y);const r=$("#rgy");if(r&&+r.value!==y){r.value=y;$("#rgxo").innerHTML=regExplore(y);dictLink($("#rgxo"));}}
/* dictionary words: underline them in a block of text and show the definition in a small box on hover, focus or tap */
const DSTOP=new Set(["pace","grid","points","podium","garage","balance","bite","lapped","wear","sector","debrief","stall","drift","pits","box","engine","grand prix","gp","position","testing","practice","race pace","data","body","g","retired","ret","drivers' championship","constructors' championship","p1, p2…","copy","understood","push","loose","snap","the plan","helmet","gloves","cockpit","grip","handling","traction","torque","lap record","sprint","qualifying","quali","pole","pit stop","team orders","constructor","chassis","circuit","track","delta","boost"]);
let DRX=null;
function dictRx(){if(DRX)return DRX;const map=new Map();DICT.terms.forEach(x=>[x.t,...x.a].forEach(p=>{const k=p.toLowerCase();if(k.length<2||DSTOP.has(k)||/[/…]/.test(p))return;if(!map.has(k))map.set(k,x);}));
  const keys=[...map.keys()].sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
  DRX={map,rx:new RegExp(`(^|[^\\p{L}\\p{N}-])(${keys.join("|")})(?=$|[^\\p{L}\\p{N}-])`,"giu")};return DRX;}
function dictLink(root){if(!root||!DICT)return;const {map,rx}=dictRx();
  root.querySelectorAll(".dlink").forEach(block=>{const used=new Set();
    const walk=document.createTreeWalker(block,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement.closest("a,button,.dword,b.no,.rga,h2,h3,.lbl")?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
    const nodes=[];while(walk.nextNode())nodes.push(walk.currentNode);
    nodes.forEach(n=>{const t=n.nodeValue;rx.lastIndex=0;let m,last=0,frag=null;
      while((m=rx.exec(t))){const word=m[2],x=map.get(word.toLowerCase());if(!x||used.has(x.i))continue;
        if(word.length<=3&&word!==[x.t,...x.a].find(p=>p.toLowerCase()===word.toLowerCase()))continue;
        used.add(x.i);frag=frag||document.createDocumentFragment();const st=m.index+m[1].length;
        frag.appendChild(document.createTextNode(t.slice(last,st)));const b=document.createElement("button");b.type="button";b.className="dword";b.dataset.di=x.i;b.textContent=word;frag.appendChild(b);last=st+word.length;}
      if(frag){frag.appendChild(document.createTextNode(t.slice(last)));n.parentNode.replaceChild(frag,n);}});});}
let DTIP=null,DTIPT=0;
function dtipShow(el){if(!DICT)return;if(DTIP&&DTIP._for===el&&!DTIP.hidden)return;const x=DICT.terms.find(z=>z.i===+el.dataset.di);if(!x)return;clearTimeout(DTIPT);
  if(!DTIP){DTIP=document.createElement("div");DTIP.className="dtip";DTIP.setAttribute("role","tooltip");document.body.appendChild(DTIP);
    DTIP.addEventListener("pointerenter",()=>clearTimeout(DTIPT));DTIP.addEventListener("pointerleave",()=>dtipHide(150));}
  DTIP._at=Date.now();DTIP.style.setProperty("--dc",DCOL[x.c]||"var(--ink-3)");
  DTIP.innerHTML=`<div class="dth"><b>${esc(x.t)}</b><span>${esc(DICT.cn[x.c])}</span></div>${x.a.length?`<p class="aka">Also: ${x.a.map(esc).join(", ")}</p>`:""}<p>${esc(x.d)}</p><a href="${H("dictionary")}${PATHMODE?"?q="+encodeURIComponent(x.t):""}" data-dq="${esc(x.t)}">Open in the F1 dictionary →</a>`;
  DTIP.hidden=false;DTIP.classList.add("on");const r=el.getBoundingClientRect(),w=Math.min(340,innerWidth-24);DTIP.style.width=w+"px";
  let left=Math.max(12,Math.min(innerWidth-w-12,r.left+r.width/2-w/2));DTIP.style.left=left+"px";
  const h=DTIP.offsetHeight;let top=r.bottom+8;if(top+h>innerHeight-8)top=Math.max(8,r.top-h-8);DTIP.style.top=top+"px";DTIP._for=el;}
function dtipHide(ms){clearTimeout(DTIPT);DTIPT=setTimeout(()=>{if(DTIP){DTIP.classList.remove("on");DTIP.hidden=true;DTIP._for=null;}},ms||0);}
document.addEventListener("pointerover",e=>{if(e.pointerType!=="mouse")return;const w=e.target.closest&&e.target.closest(".dword");if(w)dtipShow(w);});
document.addEventListener("pointerout",e=>{if(e.pointerType!=="mouse")return;const w=e.target.closest&&e.target.closest(".dword");if(w&&!(e.relatedTarget&&e.relatedTarget.closest&&e.relatedTarget.closest(".dtip")))dtipHide(200);});
document.addEventListener("focusin",e=>{const w=e.target.closest&&e.target.closest(".dword");if(w)dtipShow(w);});
document.addEventListener("keydown",e=>{if(e.key==="Escape")dtipHide();});
addEventListener("scroll",()=>{if(DTIP&&DTIP._for)dtipHide();},{passive:true});
/* ---------- F1 DICTIONARY: every term A to Z or by topic, with search (data/dictionary.json, loaded on demand) ---------- */
let DICT=null,DICTLOAD=null;const DS={q:"",cat:"",view:"topic"};
/* one quiet accent colour per topic */
const DCOL={aero:"#3d8bff",pu:"#ffd23f",tyre:"#ff4d5e",race:"#43c56b",wknd:"#c06bff",rules:"#ff8a3d",team:"#2ec4c4",radio:"#ff6fb5",fan:"#e8c45a",hist:"#d08f55"};
const dc=k=>`--dc:${DCOL[k]||"var(--ink-3)"}`;
const dnorm=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
const dkey=t=>dnorm(t).replace(/^[^a-z0-9]+/,"");
function loadDict(){if(DICT)return Promise.resolve(DICT);if(!DICTLOAD)DICTLOAD=fetch(`/data/dictionary.json?v=${DICTV}`).then(r=>{if(!r.ok)throw new Error(r.status);return r.json();}).then(j=>{
    DICT=j;DICT.cn=Object.fromEntries(j.cats);DICT.terms=j.terms.map(([t,c,d,a],i)=>({i,t,c,d,a:a||[],k:dkey(t),q:dnorm([t,...(a||[]),d].join(" "))})).sort((x,y)=>x.k.localeCompare(y.k));return DICT;})
    .catch(e=>{DICTLOAD=null;const n=$(".dload");if(n)n.textContent="The dictionary could not be loaded. Check your connection and reload the page.";throw e;});return DICTLOAD;}
function dLetter(x){const c=x.k[0]||"#";return /[a-z]/.test(c)?c.toUpperCase():"#";}
function dFiltered(){const q=dnorm(DS.q.trim());const words=q.split(/\s+/).filter(Boolean);
  let L=DICT.terms.filter(x=>(!DS.cat||x.c===DS.cat)&&words.every(w=>x.q.includes(w)));
  if(words.length){const sc=x=>(x.k.startsWith(q)?0:dnorm(x.t).includes(q)||x.a.some(a=>dnorm(a).includes(q))?1:2);L=L.slice().sort((a,b)=>sc(a)-sc(b)||a.k.localeCompare(b.k));}
  return L;}
function dHi(s){const q=DS.q.trim();if(!q)return esc(s);const words=dnorm(q).split(/\s+/).filter(w=>w.length>1);if(!words.length)return esc(s);
  const n=dnorm(s);const marks=new Array(s.length).fill(false);words.forEach(w=>{let i=0;while((i=n.indexOf(w,i))>=0){for(let k=i;k<i+w.length;k++)marks[k]=true;i+=w.length;}});
  let out="",on=false;for(let i=0;i<s.length;i++){if(marks[i]!==on){out+=on?"</mark>":"<mark>";on=marks[i];}out+=esc(s[i]);}return out+(on?"</mark>":"");}
function dCard(x){return `<article class="dterm" id="t-${x.i}" style="${dc(x.c)}"><h3>${dHi(x.t)}</h3>${x.a.length?`<p class="aka">Also: ${x.a.map(dHi).join(", ")}</p>`:""}<p>${dHi(x.d)}</p><button class="dcat" data-dcat="${x.c}">${esc(DICT.cn[x.c])}</button></article>`;}
function dList(){const L=dFiltered(),cnt=$("#d-count");if(cnt)cnt.textContent=`${L.length} term${L.length===1?"":"s"}`;
  if(!L.length)return `<p class="note2">No term matches “${esc(DS.q)}”. <button class="hmore" data-dreset>Clear the search</button></p>`;
  if(DS.q.trim())return `<div class="dgrid">${L.map(dCard).join("")}</div>`;
  if(DS.view==="topic"&&!DS.cat)return DICT.cats.map(([k,n])=>{const g=L.filter(x=>x.c===k);return g.length?`<section class="dgrp" id="g-${k}" style="${dc(k)}"><h2 class="dlh dlt">${esc(n)} <small>${g.length}</small></h2><div class="dgrid">${g.map(dCard).join("")}</div></section>`:"";}).join("");
  const by={};L.forEach(x=>(by[dLetter(x)]=by[dLetter(x)]||[]).push(x));
  return Object.keys(by).sort((a,b)=>a==="#"?-1:b==="#"?1:a.localeCompare(b)).map(l=>`<section class="dgrp" id="l-${l==="#"?"num":l.toLowerCase()}"><h2 class="dlh">${l}</h2><div class="dgrid">${by[l].map(dCard).join("")}</div></section>`).join("");}
function dLetters(){const L=dFiltered(),have=new Set(L.map(dLetter));
  return ["#",..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map(l=>have.has(l)?`<a href="#l-${l==="#"?"num":l.toLowerCase()}" data-dl="${l}">${l}</a>`:`<span>${l}</span>`).join("");}
function viewDict(){const n=DICT.terms.length;
  return `<div class="dict"><div class="pagehead"><div><span class="lbl">Formula 1 A to Z</span><h2 class="h1">F1 dictionary</h2>
    <p>${n} words you hear from commentators, engineers, drivers and fans: the technical terms, the rules and flags, the radio codes and the slang. Search, browse A to Z, or by topic.</p></div></div>
    <div class="dbar"><label class="dsearch"><span class="lbl">Search</span><input id="dq" type="search" placeholder="Try “undercut”, “porpoising” or “box”" value="${esc(DS.q)}" autocomplete="off" spellcheck="false"></label>
      <div><span class="lbl">Order</span><div class="dsort" role="group" aria-label="Order"><button data-dview="az" aria-pressed="${DS.view==="az"}">A to Z</button><button data-dview="topic" aria-pressed="${DS.view==="topic"}">By topic</button></div></div>
      <span class="lbl" id="d-count" aria-live="polite">${dFiltered().length} terms</span></div>
    <div class="dchips" role="group" aria-label="Topic"><button data-dcat="" aria-pressed="${!DS.cat}">All</button>${DICT.cats.map(([k,nm])=>`<button data-dcat="${k}" style="${dc(k)}" aria-pressed="${DS.cat===k}"><i></i>${esc(nm)} <small>${DICT.terms.filter(x=>x.c===k).length}</small></button>`).join("")}</div>
    <nav class="dletters" aria-label="Jump to letter" ${DS.view==="topic"&&!DS.cat||DS.q.trim()?"hidden":""}>${dLetters()}</nav>
    <div id="d-list">${dList()}</div>
    <p class="note2">Definitions written for Track Almanac from FIA regulations, Pirelli, Formula1.com and long-standing paddock usage. Rule details are current for ${new Date().getFullYear()}; where a rule changed over the years the entry says so. Missing a word? Use the contact page.</p></div>`;}
function dRefresh(){const l=$("#d-list");if(l)l.innerHTML=dList();const nav=$(".dletters");if(nav){nav.innerHTML=dLetters();nav.hidden=(DS.view==="topic"&&!DS.cat)||!!DS.q.trim();}
  document.querySelectorAll("[data-dcat]").forEach(b=>{if(b.closest(".dchips"))b.setAttribute("aria-pressed",String(b.dataset.dcat===DS.cat));});
  document.querySelectorAll("[data-dview]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.dview===DS.view)));}
/* ---------- HISTORY · CIRCUITS: every circuit since 1950, calendar changes, records, track maps (F1DB / Jules Roy) ---------- */
let CMAPS=null,CMAPLOAD=null;
const RS={q:"",cc:"",type:"",era:"",show:"all",sort:"r",dir:-1,limit:100};
function loadMaps(){if(CMAPS)return Promise.resolve(CMAPS);if(!CMAPLOAD)CMAPLOAD=fetch(`/data/circuitmaps.json?v=${CMAPV}`).then(r=>r.json()).then(j=>{CMAPS=j;document.querySelectorAll("svg.cmap[data-lay]").forEach(fillMap);return j;}).catch(()=>{CMAPLOAD=null;});return CMAPLOAD;}
const cmapSvg=(lay,cls="")=>`<svg class="cmap ${cls}" viewBox="0 0 500 500" data-lay="${esc(lay||"")}" role="img" aria-label="Track map">${CMAPS&&CMAPS[lay]?`<path d="${CMAPS[lay]}"/>`:""}</svg>`;
function fillMap(el){const d=CMAPS&&CMAPS[el.dataset.lay];if(d&&!el.firstChild)el.innerHTML=`<path d="${d}"/>`;}
function histIndexCirc(){if(HIST.cby)return;HIST.cby={};HIST.cbyid={};HIST.circuits.forEach(c=>{HIST.cby[c.i]=c;HIST.cbyid[c.id]=c;c._q=(c.n+" "+c.full+" "+c.place+" "+(c.prev||"")).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");});}
const ccl=i=>{const c=HIST.cby[i];return c?`<button class="hdl" data-hc="${c.i}">${flagOf(c.cc)} ${esc(c.n)}</button>`:"";};
const ctype=t=>({RACE:"Race circuit",STREET:"Street circuit",ROAD:"Road course"})[t]||t||"";
const cdir=d=>({CLOCKWISE:"Clockwise",ANTI_CLOCKWISE:"Anticlockwise"})[d]||"";
const klen=v=>v?dist(v,3):"—";
function viewCirc(){histIndexTeams();histIndexCirc();
  const now=HIST.now;
  const jump=[["r-changes","Calendar changes"],["r-map","Map"],["r-all","All circuits"],["r-cty","By country"],["r-flow","Speed vs corners"],["r-lists","Firsts & one-offs"],["r-rec","Records"]];
  return `<div class="hist" data-mode="r"><div class="pagehead"><div><span class="lbl">Formula 1 history</span><h2 class="h1">Circuits</h2>
    <p>Every circuit to host a World Championship race since 1950. Select a circuit for its card, with track map, records and every race held there.</p>${htabs("r")}</div></div>
  ${circHero()}
  <nav class="jump hjump" aria-label="Sections">${jump.map(([id,t])=>`<a href="#${id}" data-hj="${id}">${t}</a>`).join("")}</nav>
  <section class="dsec" id="r-changes"><div class="sec"><h2>Calendar changes</h2><span class="lbl">${now+1} back to 1950 · circuits in and out each season</span></div>${circChanges()}</section>
  <section class="dsec" id="r-map"><div class="sec"><h2>Where F1 has raced</h2><span class="lbl">Every circuit · select one for its card</span></div>${circMap()}</section>
  <section class="dsec" id="r-all"><div class="sec"><h2>All circuits</h2><span class="lbl" id="r-count">${circFiltered().length} circuits</span></div>${circControls()}<div id="r-list">${circList()}</div></section>
  <section class="dsec" id="r-cty"><div class="sec"><h2>By country</h2><span class="lbl">Select one to list its circuits</span></div>${circCountries()}</section>
  <section class="dsec" id="r-flow"><div class="sec"><h2>Fast and flowing, or tight and technical</h2><span class="lbl">${now} and ${now+1} circuits · lap record speed against corners per km</span></div>${circFlow()}</section>
  <section class="dsec" id="r-lists"><div class="sec"><h2>Firsts and one-offs</h2></div>${circLists()}</section>
  <section class="dsec" id="r-rec"><div class="sec"><h2>Records</h2><span class="lbl">World Championship races</span></div><div id="r-recs">${circRecords()}</div></section>
  <p class="note2">Data: <a href="https://github.com/f1db/f1db" target="_blank" rel="noopener">F1DB</a> (CC BY 4.0) up to ${HIST.upto[0]} round ${HIST.upto[1]}, with later ${now} rounds from this site's results. Track outlines: F1DB circuit outlines by Jules Roy (CC BY 4.0). Detailed track maps on the cards: redrawn for this site from F1DB outlines and Wikimedia Commons circuit diagrams (CC BY-SA), with turn numbers and corner names from those diagrams. Altitude: SRTM 90 m elevation model via Open Topo Data, taken at one point on each circuit, so it is approximate. Length and corners are for the latest layout used; the lap record is the fastest race lap on that layout. Pole laps come from qualifying. Future circuits: sources linked on each.</p></div>`;}
function circHero(){const h=HIST.chero,still=h.first.filter(x=>x[1]).length;
  const box=(n,t,s)=>`<div class="chb"><b>${n}</b><span>${t}</span>${s?`<small>${s}</small>`:""}</div>`;
  return `<div class="chero2">${box(h.n,"circuits","since 1950")}${box(h.countries,"countries",`on ${h.continents.length} continents`)}${box(h.cw,"run clockwise",`${h.acw} anticlockwise`)}${box(h.one,"hosted one race","and never again")}${box(`${still} of ${h.first.length}`,"1950 circuits","still on the calendar")}</div>
  <p class="note2">A Grand Prix covers the fewest whole laps that add up to more than 305 km, so the lap count changes from track to track. Monaco is the exception, at about 260 km.</p>`;}
function circChanges(){const ch=HIST.calchanges||{},yrs=Object.keys(ch).sort((a,b)=>b-a);
  const chip=(i,tag,io)=>{const c=HIST.cby[i];if(!c)return "";return `<button class="cchip ${io}" data-hc="${c.i}">${cmapSvg(c.lay,"xs")}<span><b>${flagOf(c.cc)} ${esc(c.n)}</b><small>${esc(c.place)}${tag?` · ${tag}`:""}</small></span></button>`;};
  const fut=(typeof FUTURECIRC!=="undefined"?FUTURECIRC:[]);
  const decs=[];for(let d=Math.floor(+yrs[0]/10)*10;d>=1950;d-=10)decs.push([Math.min(d+9,+yrs[0]),d]);
  const boxes=yrs.map(y=>{const v=ch[y];
    const ins=v.add.map(([i,back,gp])=>chip(i,[back==="new"?(+y===1950?"":"first time"):`back after ${back}`,gp?`as the ${esc(gp)}`:""].filter(Boolean).join(" · "),"in")).join("");
    const outs=v.drop.map(i=>chip(i,"","out")).join("");
    return `<div class="cyear" data-cy="${y}"><h3>${y} season<small>${v.n} circuits</small></h3>
      <div class="cio"><span class="lbl in">In</span>${ins||`<span class="none">${+y===1950?"":"No new circuits"}</span>`}</div>
      <div class="cio"><span class="lbl out">Out</span>${outs||'<span class="none">None dropped</span>'}</div></div>`;}).join("");
  return `<div class="decs" role="group" aria-label="Jump to decade">${decs.map(([a,b],k)=>`<button type="button" data-cdec="${a}" aria-pressed="${k===0}">${a}–${b}</button>`).join("")}</div>
    <div class="cchgw"><button type="button" class="cnav l" data-cnav="-1" aria-label="Newer seasons" disabled>‹</button><div class="cchg" id="cchg" tabindex="0" aria-label="Calendar changes by season, newest first">${boxes}</div><button type="button" class="cnav r" data-cnav="1" aria-label="Older seasons">›</button></div>
    ${fut.length?`<div class="cyear cfut"><h3>Planned and future circuits</h3>${fut.map(f=>`<div class="cplan"><div class="ph"><b>${flagOf(f.cc)} ${esc(f.n)}</b><span class="tag${f.status==="Confirmed"?" sig":""}" style="margin:0">${esc(f.status)}</span></div><small>${esc(f.place)} · ${esc(f.when)}</small><p>${esc(f.note)}</p><a href="${esc(f.src[1])}" target="_blank" rel="noopener">${esc(f.src[0])} ↗</a></div>`).join("")}</div>`:""}`;}
function circDec(y){const box=$("#cchg"),t=box&&box.querySelector(`[data-cy="${y}"]`);if(!t)return;box.scrollTo({left:t.offsetLeft-box.offsetLeft-box.clientLeft,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});}
const TMC={};
function loadTrackMap(){const el=$(".modal .ctrack[data-tmap]");if(!el)return;const u=el.dataset.tmap;
  (TMC[u]||(TMC[u]=fetch(u).then(r=>{if(!r.ok)throw 0;return r.text();}))).then(t=>{if(el.isConnected&&el.dataset.tmap===u)el.innerHTML=t;}).catch(()=>{delete TMC[u];el.innerHTML='<p class="note2">The track map could not be loaded.</p>';});}
function circMore(){document.querySelectorAll("#cchg .cyear").forEach(b=>{b.classList.toggle("more",b.scrollHeight-b.clientHeight-b.scrollTop>6);});}
function circNav(d){const box=$("#cchg");if(!box)return;const w=(box.querySelector(".cyear")||{}).offsetWidth||300;const n=Math.max(1,Math.floor(box.clientWidth/(w+12)));box.scrollBy({left:d*n*(w+12),behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});}
function circDecSync(){const box=$("#cchg");if(!box)return;const l=$(".cnav.l"),r=$(".cnav.r");if(l)l.disabled=box.scrollLeft<4;if(r)r.disabled=box.scrollLeft+box.clientWidth>=box.scrollWidth-4;const x=box.scrollLeft+8;let cur=null;
  box.querySelectorAll("[data-cy]").forEach(b=>{if(b.offsetLeft-box.offsetLeft<=x)cur=+b.dataset.cy;});if(cur==null)return;
  document.querySelectorAll("[data-cdec]").forEach(b=>{const a=+b.dataset.cdec;b.setAttribute("aria-pressed",String(cur<=a&&cur>=Math.floor(a/10)*10));});}
const gmap=c=>`https://www.google.com/maps/search/?api=1&query=${c.lat.toFixed(5)},${c.lon.toFixed(5)}`;
const gcoord=c=>`${Math.abs(c.lat).toFixed(4)}° ${c.lat>=0?"N":"S"}, ${Math.abs(c.lon).toFixed(4)}° ${c.lon>=0?"E":"W"}`;
/* world map of every circuit (current, next season, past) */
const CWV=[-20,10,1040,465],CEU=[[35,-12],[57,32]];
function circMap(){const pts=HIST.circuits.map(c=>{const [x,y]=NE1(c.lat,c.lon);return {c,x,y};}).sort((a,b)=>a.c.r-b.c.r);
  const cls=c=>c.cal.includes(HIST.now)?"now":c.cal.includes(HIST.now+1)?"next":"past";
  return `<div class="rmap cwmap"><div class="rbar"><div class="rzoom" role="group" aria-label="Map area"><button type="button" data-cwz="w" aria-pressed="true">World</button><button type="button" data-cwz="e" aria-pressed="false">Europe</button></div>
    <div class="cwkey"><span><i class="now"></i>${HIST.now} calendar</span><span><i class="next"></i>${HIST.now+1} only</span><span><i class="past"></i>No longer used</span></div></div>
    <div class="rwrap"><svg id="cwsvg" viewBox="${CWV.join(" ")}" style="aspect-ratio:${CWV[2]}/${CWV[3]}" role="img" aria-label="World map of every Formula 1 circuit"><g class="cwland"></g>
    ${pts.map(({c,x,y})=>`<circle class="cwd ${cls(c)}" data-hc="${c.i}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" data-r="${(2.6+Math.sqrt(c.r||1)*.55).toFixed(2)}" r="${(2.6+Math.sqrt(c.r||1)*.55).toFixed(2)}"><title>${esc(c.n)} · ${esc(c.place)} · ${c.r?`${c.r} GP${c.r>1?"s":""}, ${c.y[0]===c.y[1]?c.y[0]:c.y[0]+"–"+c.y[1]}`:"new"}</title></circle>`).join("")}</svg>
    <div class="rzbtn" role="group" aria-label="Zoom"><button type="button" data-cwzb="in" aria-label="Zoom in">+</button><button type="button" data-cwzb="out" aria-label="Zoom out">−</button></div></div>
    <p class="note2" style="margin:6px 10px 8px">Pinch or use + and − to zoom; drag to move around.</p></div>`;}
let CWZ=null;
function circMapInit(){const svg=$("#cwsvg");if(!svg)return;loadWorld().then(w=>{const g=svg.querySelector(".cwland");if(g&&!g.firstChild)g.innerHTML=`<path class="rland" d="${w.land}"/><path class="rbord" d="${w.borders}"/>`;}).catch(()=>{});
  const FULL=CWV,AR=FULL[2]/FULL[3],MINW=FULL[2]/14;const Z={vb:FULL.slice()};CWZ=Z;
  const clamp=(x,y,w)=>{w=Math.max(MINW,Math.min(FULL[2],w));const h=w/AR;return [Math.max(FULL[0],Math.min(FULL[0]+FULL[2]-w,x)),Math.max(FULL[1],Math.min(FULL[1]+FULL[3]-h,y)),w,h];};
  const apply=()=>{svg.setAttribute("viewBox",Z.vb.map(v=>v.toFixed(2)).join(" "));const f=Z.vb[2]/FULL[2],k=f<1?Math.max(Math.pow(f,.8),.12):1;
    svg.querySelectorAll(".cwd").forEach(d=>d.setAttribute("r",(+d.dataset.r*k).toFixed(2)));svg.classList.toggle("zoomed",Z.vb[2]<FULL[2]-.5);
    const zb=svg.parentNode.querySelector(".rzbtn");if(zb){zb.querySelector('[data-cwzb="in"]').disabled=Z.vb[2]<=MINW+.5;zb.querySelector('[data-cwzb="out"]').disabled=Z.vb[2]>=FULL[2]-.5;}};
  const toMap=(cx,cy,v=Z.vb)=>{const b=svg.getBoundingClientRect();return [v[0]+(cx-b.left)/b.width*v[2],v[1]+(cy-b.top)/b.height*v[3],(cx-b.left)/b.width,(cy-b.top)/b.height];};
  const manual=()=>document.querySelectorAll("[data-cwz]").forEach(b=>b.setAttribute("aria-pressed","false"));
  Z.set=vb=>{Z.vb=clamp(vb[0],vb[1],vb[2]);apply();};
  Z.zoomBy=(f,cx,cy)=>{const b=svg.getBoundingClientRect();if(cx==null){cx=b.left+b.width/2;cy=b.top+b.height/2;}const [mx,my,fx,fy]=toMap(cx,cy),w=Math.max(MINW,Math.min(FULL[2],Z.vb[2]*f));Z.vb=clamp(mx-fx*w,my-fy*w/AR,w);manual();apply();};
  const pts=new Map();let g0=null,drag=null;
  svg.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&e.button!==0)return;pts.set(e.pointerId,[e.clientX,e.clientY]);
    if(pts.size===2){const [a,b]=[...pts.values()];g0={d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,v:Z.vb.slice(),m:toMap((a[0]+b[0])/2,(a[1]+b[1])/2)};drag=null;}
    else if(pts.size===1&&(Z.vb[2]<FULL[2]-.5||e.pointerType==="mouse"))drag={x:e.clientX,y:e.clientY,v:Z.vb.slice(),moved:false,id:e.pointerId};});
  svg.addEventListener("pointermove",e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,[e.clientX,e.clientY]);
    if(g0&&pts.size>=2){const [a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1])||1,bx=svg.getBoundingClientRect(),w=Math.max(MINW,Math.min(FULL[2],g0.v[2]*g0.d/d)),mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
      Z.vb=clamp(g0.m[0]-(mx-bx.left)/bx.width*w,g0.m[1]-(my-bx.top)/bx.height*w/AR,w);manual();apply();e.preventDefault();return;}
    if(drag&&drag.id===e.pointerId){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<5)return;
      if(!drag.moved){drag.moved=true;try{svg.setPointerCapture(e.pointerId)}catch(err){}svg.classList.add("dragging");}
      const bx=svg.getBoundingClientRect(),u=drag.v[2]/bx.width;Z.vb=clamp(drag.v[0]-dx*u,drag.v[1]-dy*u,drag.v[2]);manual();apply();e.preventDefault();}});
  const up=e=>{if(!pts.has(e.pointerId))return;pts.delete(e.pointerId);if(pts.size<2)g0=null;if(drag&&drag.id===e.pointerId){if(drag.moved){Z.dragged=true;setTimeout(()=>Z.dragged=false,0);}drag=null;svg.classList.remove("dragging");}};
  ["pointerup","pointercancel"].forEach(t=>svg.addEventListener(t,up));
  svg.addEventListener("click",e=>{if(Z.dragged){e.stopPropagation();e.preventDefault();Z.dragged=false;}},true);
  svg.addEventListener("wheel",e=>{if(!e.ctrlKey)return;e.preventDefault();Z.zoomBy(Math.exp(e.deltaY*.01),e.clientX,e.clientY);},{passive:false});
  apply();}
function circMapZoom(k){if(!CWZ)return;let vb=CWV;
  if(k==="e"){const a=NE1(CEU[0][0],CEU[0][1]),b=NE1(CEU[1][0],CEU[1][1]);const x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),y0=Math.min(a[1],b[1]),y1=Math.max(a[1],b[1]);const w=x1-x0+20,h=w*CWV[3]/CWV[2];vb=[x0-10,(y0+y1)/2-h/2,w,h];}
  CWZ.set(vb);document.querySelectorAll("[data-cwz]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.cwz===k)));}
/* scatter: average speed of the lap record against corners per km */
function circFlow(){const L=HIST.circuits.filter(c=>(c.cal.includes(HIST.now)||c.cal.includes(HIST.now+1))&&c.rec&&c.rec[5]&&c.len&&c.turns);
  if(!L.length)return "";const W=760,H=420,P={l:56,r:16,t:16,b:44};
  const xs=L.map(c=>c.turns/c.len),ys=L.map(c=>c.rec[5]);const x0=Math.floor(Math.min(...xs)*2)/2,x1=Math.ceil(Math.max(...xs)*2)/2,y0=Math.floor(Math.min(...ys)/10)*10,y1=Math.ceil(Math.max(...ys)/10)*10;
  const X=v=>P.l+(v-x0)/(x1-x0)*(W-P.l-P.r),Y=v=>H-P.b-(v-y0)/(y1-y0)*(H-P.t-P.b);
  const gx=[];for(let v=x0;v<=x1+1e-9;v+=.5)gx.push(v);const gy=[];for(let v=y0;v<=y1;v+=10)gy.push(v);
  const placed=[];const lab=(c,x,y)=>{let dy=-8;for(const p of placed)if(Math.abs(p[0]-x)<62&&Math.abs(p[1]-(y+dy))<11)dy+=dy<0?22:12;placed.push([x,y+dy]);const SH={"Gilles Villeneuve":"Montreal","Hermanos Rodríguez":"Mexico City","Circuit of the Americas":"Austin","José Carlos Pace":"Interlagos","Americas":"Austin"};const nm=SH[c.n]||(c.n.length>14?c.n.split(/[ -]/)[0]:c.n);
    return `<text x="${x.toFixed(1)}" y="${(y+dy).toFixed(1)}" text-anchor="middle">${esc(nm)}</text>`;};
  return `<div class="tw cflow"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Lap record speed against corners per kilometre">
    ${gx.map(v=>`<line class="g" x1="${X(v)}" x2="${X(v)}" y1="${P.t}" y2="${H-P.b}"/><text class="ax" x="${X(v)}" y="${H-P.b+16}" text-anchor="middle">${v.toFixed(1)}</text>`).join("")}
    ${gy.map(v=>`<line class="g" x1="${P.l}" x2="${W-P.r}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${P.l-8}" y="${Y(v)+4}" text-anchor="end">${UNIT==="mi"?Math.round(v*KM2MI):v}</text>`).join("")}
    <text class="axt" x="${(P.l+W-P.r)/2}" y="${H-6}" text-anchor="middle">Corners per km</text><text class="axt" transform="translate(14 ${(P.t+H-P.b)/2}) rotate(-90)" text-anchor="middle">Lap record average, ${UNIT==="mi"?"mph":"km/h"}</text>
    <text class="axq" x="${P.l+8}" y="${P.t+14}">Fast and flowing</text><text class="axq" x="${W-P.r-8}" y="${H-P.b-8}" text-anchor="end">Tight and technical</text>
    ${L.map(c=>{const x=X(c.turns/c.len),y=Y(c.rec[5]);return `<g class="fp" data-hc="${c.i}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5"/>${lab(c,x,y)}<title>${esc(c.n)}: ${c.turns} corners in ${klen(c.len)}, lap record ${c.rec[1]} (${spd(c.rec[5],1)})</title></g>`;}).join("")}</svg></div>`;}
function circLists(){const h=HIST.chero,l=HIST.clists;
  const row=(i,t)=>{const c=HIST.cby[i];return c?`<li><button class="hdl" data-hc="${c.i}">${flagOf(c.cc)} ${esc(c.n)}</button><small>${t}</small></li>`:"";};
  return `<div class="hrecs">
    <div class="hrec"><h3>The 1950 circuits</h3><ol class="plain">${h.first.map(([i,a])=>row(i,a?`still raced · ${HIST.cby[i].r} GPs`:`last used ${HIST.cby[i].y[1]}`)).join("")}</ol></div>
    <div class="hrec"><h3>One race and never again</h3><ol class="plain">${l.one.map(([i,y])=>row(i,String(y)+(HIST.cby[i].cal.length?" · on the calendar again":""))).join("")}</ol></div>
    <div class="hrec"><h3>Two races in one season</h3><ol class="plain">${l.dbl.map(([i,ys])=>row(i,ys.join(", "))).join("")}</ol></div></div>`;}
function circRecords(){const it=HIST.crecords[0].items;const lapf=v=>{const m=Math.floor(v/60),r=v-m*60;return m?`${m}:${r.toFixed(3).padStart(6,"0")}`:r.toFixed(3);};
  const val=(v,u)=>typeof v==="string"?esc(v):u==="%"?hn(v)+"%":u==="km"?klen(v):u==="km/h"?spd(v,1):u==="s"?v.toFixed(3)+" s":u==="lap"?lapf(v):u==="m"?(UNIT==="mi"?hn(Math.round(v*3.28084))+" ft":hn(v)+" m"):hn(v);
  return `<div class="hrecs">${it.map((x,k)=>{const more=RS["rm"+k],rows=x.rows.slice(0,more?10:5);let rank=0,prev=null;
    return `<div class="hrec"><h3>${esc(x.t)}</h3><ol>${rows.map((r,j)=>{if(r[1]!==prev){rank=j+1;prev=r[1];}return `<li><span class="rk">${rank}</span><span class="who">${ccl(r[0])}${r[2]?`<small>${esc(r[2])}</small>`:""}</span><b class="v">${val(r[1],x.u)}</b></li>`;}).join("")}</ol>
    ${x.rows.length>5?`<button class="hmore" data-rrm="${k}">${more?"Show top 5":"Show top 10"}</button>`:""}</div>`;}).join("")}</div>`;}
const RCOLS=[["map",""],["n","Circuit"],["place","Location"],["type","Type"],["y","Years"],["r","Grands Prix"],["len","Length"],["turns","Corners"],["rec","Lap record"],["w","Most wins"]];
function circControls(){const ccs=[...new Map(HIST.circuits.map(c=>[c.cc,hcc(c.cc)])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));const eras=[];for(let y=1950;y<=HIST.now;y+=10)eras.push(y);
  return `<div class="hctl"><label class="hsearch"><span class="lbl">Search</span><input id="rq" type="search" placeholder="Circuit or place…" autocomplete="off" value="${esc(RS.q)}"></label>
   <label><span class="lbl">Country</span><select id="rcc"><option value="">All countries</option>${ccs.map(([cc,n])=>`<option value="${cc}"${RS.cc===cc?" selected":""}>${esc(n)} (${HIST.circuits.filter(c=>c.cc===cc).length})</option>`).join("")}</select></label>
   <label><span class="lbl">Type</span><select id="rtype"><option value="">Any type</option>${["RACE","STREET","ROAD"].map(t=>`<option value="${t}"${RS.type===t?" selected":""}>${ctype(t)}</option>`).join("")}</select></label>
   <label><span class="lbl">Direction</span><select id="rdir"><option value="">Either</option><option value="CLOCKWISE"${RS.dir2==="CLOCKWISE"?" selected":""}>Clockwise</option><option value="ANTI_CLOCKWISE"${RS.dir2==="ANTI_CLOCKWISE"?" selected":""}>Anticlockwise</option></select></label>
   <label><span class="lbl">Raced in</span><select id="rera"><option value="">Any decade</option>${eras.map(y=>`<option value="${y}"${String(RS.era)===String(y)?" selected":""}>${y}s</option>`).join("")}</select></label>
   <div><span class="lbl">Show</span><div class="dsort hshow" role="group">${[["all","All"],["cur",HIST.now+" calendar"],["next",(HIST.now+1)+" calendar"],["gone","Not used now"]].map(([k,n])=>`<button data-rshow="${k}" aria-pressed="${RS.show===k}">${n}</button>`).join("")}</div></div></div>`;}
function circFiltered(){histIndexCirc();const q=RS.q.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
  const L=HIST.circuits.filter(c=>(!q||c._q.includes(q))&&(!RS.cc||c.cc===RS.cc)&&(!RS.type||c.type===RS.type)&&(!RS.dir2||c.dir===RS.dir2)&&(!RS.era||c.races.some(r=>r[0]>=+RS.era&&r[0]<=+RS.era+9))&&(RS.show==="all"||(RS.show==="cur"&&c.cal.includes(HIST.now))||(RS.show==="next"&&c.cal.includes(HIST.now+1))||(RS.show==="gone"&&!c.cal.length)));
  const k=RS.sort,dir=RS.dir,get=c=>k==="y"?(c.y?c.y[0]:9999):k==="rec"?(c.rec?c.rec[5]:0):k==="w"?(c.wins[0]?c.wins[0][1]:0):k==="type"?ctype(c.type):c[k];
  return L.sort((a,b)=>{const x=get(a),y=get(b);const r=typeof x==="string"?x.localeCompare(y):(x||0)-(y||0);return r*dir||b.r-a.r||a.n.localeCompare(b.n);});}
function circList(){const L=circFiltered(),shown=L.slice(0,RS.limit),cn=$("#r-count");if(cn)cn.textContent=`${L.length} circuit${L.length===1?"":"s"}`;
  const th=RCOLS.map(([k,n])=>k==="map"?`<th class="cm"></th>`:`<th${["n","place","type","y","rec","w"].includes(k)?"":` class="n"`}><button data-rsort="${k}" aria-sort="${RS.sort===k?(RS.dir<0?"descending":"ascending"):"none"}">${n}${RS.sort===k?(RS.dir<0?" ↓":" ↑"):""}</button></th>`).join("");
  const rows=shown.map(c=>`<tr data-hc="${c.i}" class="go"><td class="cm">${cmapSvg(c.lay,"xs")}</td><td>${flagOf(c.cc)} <b>${esc(c.n)}</b>${c.cal.includes(HIST.now)?` <span class="hnow">${HIST.now}</span>`:c.cal.includes(HIST.now+1)?` <span class="hnow">${HIST.now+1}</span>`:""}</td><td><a class="gmap" href="${gmap(c)}" target="_blank" rel="noopener" title="Open in Google Maps">${esc(c.place)}</a></td><td style="color:var(--ink-2)">${ctype(c.type)}</td>
    <td class="m">${c.y?(c.y[0]===c.y[1]?c.y[0]:c.y[0]+"–"+String(c.y[1]).slice(-2)):"—"}</td><td class="n"><b>${c.r}</b></td><td class="n">${klen(c.len)}</td><td class="n">${c.turns||"—"}</td>
    <td class="m">${c.rec?`${c.rec[1]} <small style="color:var(--ink-3)">${esc((HIST.by[c.rec[2]]||{}).n||"")} ${c.rec[4]}</small>`:"—"}</td><td>${c.wins[0]?`${esc(HIST.by[c.wins[0][0]].n)} <small style="color:var(--ink-3)">${c.wins[0][1]}</small>`:"—"}</td></tr>`).join("");
  return L.length?`<div class="tw"><table class="t htab hdrv hcirc" data-fz="2"><thead><tr>${th}</tr></thead><tbody>${rows}</tbody></table></div>${L.length>RS.limit?`<div class="hmorebar"><span>Showing ${RS.limit} of ${L.length}</span><button class="navbtn" data-rlimit="99999">Show all</button></div>`:""}`
    :`<p class="note2">No circuit matches. <button class="hmore" data-rreset>Clear the search and filters</button></p>`;}
function circCountries(){return `<div class="tw"><table class="t htab"><thead><tr><th>Country</th><th class="n">Circuits</th><th class="n">Grands Prix</th><th>Circuits</th></tr></thead><tbody>
  ${HIST.ccountries.map(k=>`<tr class="go" data-rcty="${k.cc}"><td>${flagOf(k.cc)} <b>${esc(k.n)}</b></td><td class="n">${k.c}</td><td class="n"><b>${k.r}</b></td><td class="hcn">${HIST.circuits.filter(c=>c.cc===k.cc).sort((a,b)=>b.r-a.r).map(c=>esc(c.n)).join(", ")}</td></tr>`).join("")}</tbody></table></div>`;}
function circRefresh(){const l=$("#r-list");if(l)l.innerHTML=circList();loadMaps();}
/* circuit card */
function openHCirc(i){histIndexCirc();histIndexTeams();const c=HIST.cby[i];if(!c)return;
  const seq=[...document.querySelectorAll("#r-list tr[data-hc]")].map(x=>+x.dataset.hc),k=seq.indexOf(c.i);
  const pv=k>0?`<button class="navbtn" data-hc="${seq[k-1]}">← ${esc(HIST.cby[seq[k-1]].n)}</button>`:`<span></span>`;
  const nx=k>=0&&k<seq.length-1?`<button class="navbtn" data-hc="${seq[k+1]}">${esc(HIST.cby[seq[k+1]].n)} →</button>`:`<span></span>`;
  const D=i=>(HIST.by[i]||{}),T=i=>(HIST.tby[i]||{});
  const S=[["Grands Prix",c.r,c.y?(c.y[0]===c.y[1]?String(c.y[0]):c.y[0]+"–"+c.y[1]):""],["Seasons",c.ns,""],["Length",klen(c.len),"latest layout"],["Corners",c.turns||"—",""],["Direction",cdir(c.dir)||"—",""],["Type",ctype(c.type),""],
    ["Different winners",c.nw,""],["Won from pole",c.r?`${c.pw} of ${c.r}`:"—",c.r?Math.round(100*c.pw/c.r)+"%":""],["Layouts",c.layouts.length||1,""]];
  if(c.dist)S.splice(4,0,["Race distance",`${c.dist[0]} laps`,`${klen(c.dist[1])} · ${c.dist[2]}`]);
  if(c.el!=null)S.push(["Altitude",UNIT==="mi"?`${hn(Math.round(c.el*3.28084))} ft`:`${hn(c.el)} m`,"above sea level, approx."]);
  const note=(typeof CIRCNOTES!=="undefined"&&CIRCNOTES[c.id])||{};if(note.corner)S.push(["Signature corner",note.corner,""]);
  const chips=(L,f)=>L.map(([i,n])=>f(i,n)).join("");
  const inner=`<div class="mhero hhero chero"><div class="cbig">${cmapSvg(c.lay,"lg")}</div><div class="tx"><span class="lbl">${flagOf(c.cc)} ${esc(hcc(c.cc))} · <a class="gmap" href="${gmap(c)}" target="_blank" rel="noopener" title="Open in Google Maps">${esc(c.place)} ↗</a></span><h2>${esc(c.n)}</h2>
    <div>${esc(c.full)}</div><a class="gmap gco" href="${gmap(c)}" target="_blank" rel="noopener" title="Open in Google Maps"><span aria-hidden="true">⌖</span> ${gcoord(c)}</a><div style="margin-top:6px">${c.cal.includes(HIST.now)?`<span class="tag sig" style="margin:0 6px 0 0">${HIST.now} calendar</span>`:""}${c.cal.includes(HIST.now+1)?`<span class="tag" style="margin:0">${HIST.now+1} calendar</span>`:""}</div></div></div>
  <div class="mb">
   <div><div class="mh"><h3>Circuit</h3><span class="lbl">World Championship races</span></div><div class="facts hstats">${S.map(([l,v,s])=>`<div><span class="lbl">${l}</span><b>${typeof v==="number"?hn(v):esc(v)}</b>${s?`<small>${esc(s)}</small>`:""}</div>`).join("")}</div></div>
   ${(typeof TRACKIMG!=="undefined"&&TRACKIMG[c.id])?`<div><div class="mh"><h3>Track map</h3><span class="lbl">${TRACKIMG[c.id][1]?esc(TRACKIMG[c.id][1])+" · ":""}Turns, corner names, start line and direction</span></div><div class="ctrack" data-tmap="${TRACKIMG[c.id][0]}" role="img" aria-label="Track map of ${esc(c.full)} with turn numbers and corner names"></div></div>`:""}
   ${c.rec?`<div><div class="mh"><h3>Lap record</h3><span class="lbl">Fastest race lap, current layout</span></div><div class="crec"><b class="t">${c.rec[1]}</b><span>${hdl(c.rec[2])} ${c.rec[3]!=null?`· ${tcl(c.rec[3])}`:""} · ${c.rec[4]}</span>${c.rec[5]?`<small>${spd(c.rec[5],1)} average</small>`:""}</div></div>`:""}
   ${c.wins.length?`<div><div class="mh"><h3>Most wins</h3></div><div class="hchips">${chips(c.wins,(i,n)=>`<button class="hchip" data-hd="${i}">${flagOf(D(i).cc)} ${esc(D(i).n||"")} <b>${n}</b></button>`)}</div></div>`:""}
   ${c.cwins.length?`<div><div class="mh"><h3>Most successful teams</h3></div><div class="hchips">${chips(c.cwins,(i,n)=>`<button class="hchip" data-ht="${i}">${esc(T(i).n2||T(i).n||"")} <b>${n}</b></button>`)}</div></div>`:""}
   ${c.poles.length?`<div><div class="mh"><h3>Most poles</h3></div><div class="hchips">${chips(c.poles,(i,n)=>`<button class="hchip" data-hd="${i}">${flagOf(D(i).cc)} ${esc(D(i).n||"")} <b>${n}</b></button>`)}</div></div>`:""}
   ${c.layouts.length>1?`<div><div class="mh"><h3>Layouts</h3><span class="lbl">${c.layouts.length} versions</span></div><div class="clays">${c.layouts.map(([id,a,b,ln,tn,n])=>`<div class="clay">${cmapSvg(id,"sm")}<b>${a===b?a:a+"–"+b}</b><small>${klen(ln)}${tn?` · ${tn} corners`:""} · ${n} race${n>1?"s":""}</small></div>`).join("")}</div></div>`:""}
   ${(c.facts.length||(note.notes||[]).length)?`<div><div class="mh"><h3>Facts</h3></div><ul class="hfacts">${[...(note.notes||[]),...c.facts].map(f=>`<li>${esc(f)}</li>`).join("")}</ul></div>`:""}
   ${c.races.length?`<div><div class="mh"><h3>Every race here</h3><span class="lbl">${c.races.length}</span></div><div class="tw"><table class="t" style="min-width:0"><thead><tr><th class="n">Year</th><th>Grand Prix</th><th>Winner</th><th>Team</th><th>Pole</th></tr></thead><tbody>
     ${[...c.races].reverse().map(([y,g,w,t,p])=>`<tr><td class="n">${y}</td><td>${esc(g)}</td><td>${w!=null?hdl(w):"—"}</td><td>${t!=null?tcl(t):"—"}</td><td>${p!=null?`<span style="color:var(--ink-2)">${esc(D(p).n||"")}</span>`:"—"}</td></tr>`).join("")}</tbody></table></div></div>`:""}
   <div class="mlinks"><a class="navbtn" href="/history/circuits/${esc(c.id)}/">Full circuit page →</a></div>
  </div>`;
  modalShell("hcirc",inner,"var(--signal)",pv,nx);loadTrackMap();setKey("hcirc-"+c.id);document.title=pageTitle("hcirc-"+c.id);loadMaps().then(()=>document.querySelectorAll(".modal svg.cmap").forEach(fillMap));}
function viewPage(k){const p=PAGES[k];return `<article class="doc"><span class="lbl">${SITE.name}</span><h1>${p.t}</h1>${p.b}</article>`;}
/* cookie consent (replace with a Google-certified CMP when AdSense is live in EEA/UK) */
function consentBanner(force){let c=null;try{c=localStorage.getItem("ta-consent");}catch(e){}
  if(c&&!force)return;const d=document.createElement("div");d.className="consent";d.setAttribute("role","dialog");d.setAttribute("aria-label","Cookie choices");
  d.innerHTML=`<p>We use cookies for essential features and, with your consent, for advertising and analytics. See our <a href="${H("privacy")}" data-go="privacy">Privacy Policy</a>.</p><div><button class="navbtn" data-consent="reject">Essential only</button><button class="navbtn sig" data-consent="accept">Accept all</button></div>`;
  document.querySelectorAll(".consent").forEach(x=>x.remove());document.body.appendChild(d);}


hbBadge();setInterval(hbBadge,20000);
/* ---- first visit: a slim note about the settings in use (never with the cookie banner, never again once closed or changed) ---- */
function setNoteSeen(){try{localStorage.setItem("ta-setnote","1");}catch(e){}document.querySelectorAll(".setnote").forEach(n=>n.remove());}
function maybeSetNote(){let seen=null,any=null;try{seen=localStorage.getItem("ta-setnote");any=localStorage.getItem("ta-clock")||localStorage.getItem("ta-unit")||localStorage.getItem("ta-theme");}catch(e){return;}
  if(seen||any||$(".consent")||$(".setnote"))return;
  const d=document.createElement("div");d.className="setnote";d.setAttribute("role","status");
  d.innerHTML=`<span>Showing times in <b>${CLOCK}h</b>, distances in <b>${UNIT}</b>, <b>${THEME}</b> theme</span><button type="button" data-setnote="change">Change</button><button type="button" data-setnote="close" aria-label="Close">✕</button>`;
  document.body.appendChild(d);}
document.addEventListener("click",e=>{const n=e.target.closest("[data-setnote]");
  if(n){const ch=n.dataset.setnote==="change";setNoteSeen();if(ch){if(hbPhone.matches){hbMob(true);const s=$(".hmobset");s&&s.scrollIntoView({block:"start"});}else{const g=$('[data-dd="ddset"]');g&&setTimeout(()=>hbOpen(g,true),0);}}return;}
  if(e.target.closest("[data-clock],[data-unit],[data-theme-set]"))setNoteSeen();
  if(e.target.closest("[data-consent]"))setTimeout(maybeSetNote,50);},true);

/* ---------- ROUTER ---------- */
let t=null;
/* ---------- HEADER: slim pinned bar, dropdowns, phone menu, Predictor badge ---------- */
const NAVGRP=k=>{if(!k)return "";if(k.startsWith("game"))return "game";if(k==="without-antonelli")return "whatif";if(k==="archive-2027")return "y27";if(k==="news")return "news";
  if(/^(archive|history|hcons|hcirc|heng|hregs|dictionary)/.test(k))return "hist";
  if(/^(overview|ovrace-|race-|detail-|championship|drivers|driver-|teams|team-|calendar)/.test(k))return "y26";return "";};
function setNav(){const k=curKey(),g=NAVGRP(k),here=location.pathname;
  document.querySelectorAll("[data-nav]").forEach(el=>{if(el.dataset.nav===g)el.setAttribute("data-cur","");else el.removeAttribute("data-cur");});
  document.querySelectorAll(".hmenu a,.hmobi a").forEach(a=>{const p=a.getAttribute("href");if(PATHMODE&&p===here||!PATHMODE&&a.dataset.go===k)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});}
/* "Latest race" points at the last race with a result (the build fills it in for the static pages) */
{const L=done[done.length-1];document.querySelectorAll("[data-latest]").forEach(a=>{if(L){a.href=H("detail-"+L.r);a.dataset.detail=L.r;}});}
function hbClose(except){document.querySelectorAll("[data-dd]").forEach(b=>{if(b.dataset.dd===except)return;const m=document.getElementById(b.dataset.dd);if(m&&!m.hidden){m.hidden=true;b.setAttribute("aria-expanded","false");}});}
function hbOpen(b,focusFirst){hbClose(b.dataset.dd);const m=document.getElementById(b.dataset.dd);m.hidden=false;b.setAttribute("aria-expanded","true");if(focusFirst){const f=m.querySelector("a,button");f&&f.focus();}}
function hbMob(open){const m=$("#hmob"),b=$("[data-burger]");if(!m)return;m.hidden=!open;b.setAttribute("aria-expanded",String(open));document.body.classList.toggle("hmob-open",open);
  if(open){hbShow();const c=m.querySelector(".hclose");c&&c.focus();}else b.focus({preventScroll:true});}
document.addEventListener("click",e=>{
  const dd=e.target.closest("[data-dd]");if(dd){const m=document.getElementById(dd.dataset.dd);if(m.hidden)hbOpen(dd,false);else hbClose();return;}
  if(!e.target.closest(".hmenu"))hbClose();else if(e.target.closest("a"))hbClose();
  if(e.target.closest("[data-burger]")){hbMob(true);return;}
  if(e.target.closest("[data-burger-close]")||e.target.id==="hmob"||(e.target.closest(".hmobi a")&&!$("#hmob").hidden)){hbMob(false);}
},true);
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"){if($("#hmob")&&!$("#hmob").hidden){hbMob(false);return;}const open=[...document.querySelectorAll("[data-dd]")].find(b=>b.getAttribute("aria-expanded")==="true");if(open){hbClose();open.focus();}return;}
  const b=e.target.closest&&e.target.closest("[data-dd]");
  if(b&&(e.key==="ArrowDown"||e.key==="Enter"||e.key===" ")&&e.target===b){e.preventDefault();hbOpen(b,true);return;}
  const m=e.target.closest&&e.target.closest(".hmenu:not(.hsetp)");
  if(m&&(e.key==="ArrowDown"||e.key==="ArrowUp")){e.preventDefault();const it=[...m.querySelectorAll("a")],i=it.indexOf(document.activeElement);const n=e.key==="ArrowDown"?Math.min(it.length-1,i+1):i-1;
    if(n<0){hbClose();const bb=m.parentElement.querySelector("[data-dd]");bb&&bb.focus();}else it[n].focus();}
  if(m&&e.key==="Tab"){setTimeout(()=>{if(!m.contains(document.activeElement))hbClose();},0);}
});
/* phones: the bar hides while scrolling down and comes back on a small scroll up (always shown near the top) */
const HB_AUTOHIDE=true;   /* set to false to keep the bar always visible on phones too */
const hbPhone=matchMedia("(max-width:1099px)");let hbY=scrollY,hbQ=0;
function hbShow(){document.documentElement.classList.remove("hb-hidden");}
function hbScroll(){hbQ=0;const y=scrollY,menu=document.querySelector(".hmenu:not([hidden])")||($("#hmob")&&!$("#hmob").hidden);
  if(!HB_AUTOHIDE||!hbPhone.matches||menu||y<120){hbShow();}
  else if(y>hbY+8)document.documentElement.classList.add("hb-hidden");
  else if(y<hbY-8)hbShow();
  if(Math.abs(y-hbY)>8||y<120)hbY=y;}
/* TOP ↑ (bar on desktop, round button on phones): shown after about one screen of scrolling */
function topUpdate(){const on=scrollY>innerHeight*0.9;document.querySelectorAll("[data-totop]").forEach(b=>{if(b.classList.contains("on")!==on){b.classList.toggle("on",on);b.setAttribute("aria-hidden",String(!on));b.tabIndex=on?0:-1;}});
  /* the phone button sits above the cookie banner / first-visit note, never on them */
  const o=[...document.querySelectorAll(".consent,.setnote")].reduce((m,e)=>Math.max(m,innerHeight-e.getBoundingClientRect().top),0);document.documentElement.style.setProperty("--totopb",o?o+"px":"0px");}
document.addEventListener("click",e=>{if(e.target.closest("[data-totop]")){window.scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});const h=$(".hlogo");h&&h.focus({preventScroll:true});}});
new MutationObserver(()=>topUpdate()).observe(document.body,{childList:true});
addEventListener("resize",topUpdate);
addEventListener("scroll",()=>{if(!hbQ)hbQ=requestAnimationFrame(()=>{hbScroll();topUpdate();});},{passive:true});
hbPhone.addEventListener&&hbPhone.addEventListener("change",hbShow);
/* animations wait while the tab is in the background */
document.addEventListener("visibilitychange",()=>document.documentElement.classList.toggle("tab-hidden",document.hidden));
/* ---- the Predictor's state, from the schedule only: picks open / live (locked, no result yet) / results / off-season ---- */
function predState(now=Date.now()){if(typeof gRounds!=="function")return {s:""};const R=gRounds();if(!R.length)return {s:"off"};
  const past=R.filter(x=>x.lock.getTime()<=now),cur=past[past.length-1],nx=R.find(x=>x.lock.getTime()>now);
  if(cur&&!cur.done&&(nx||now<cur.lock.getTime()+14*864e5))return {s:"live",r:cur,next:nx};   /* (a final result that never arrives ends the season after two weeks) */
  const race=cur&&RACES.find(x=>x.r===cur.r),rstart=race?Date.parse(race.start):0;
  if(cur&&cur.done&&now<rstart+48*3600e3)return {s:"results",r:cur,next:nx};
  if(nx)return {s:"open",r:nx,lock:nx.lock,next:nx};
  return {s:"off"};}
function predLeft(ms,short){const m=Math.max(0,Math.floor(ms/60000)),d=Math.floor(m/1440),h=Math.floor(m%1440/60),mm=m%60;
  return d?`${d}d ${h}h`:h?`${h}h ${String(mm).padStart(2,"0")}m`:`${mm}m`;}
function hbBadge(){const el=$("#hbadge");if(!el)return;const st=predState(),narrow=matchMedia("(max-width:380px)").matches,sep=narrow?" ":" · ";
  const t=st.s==="open"?"OPEN"+sep+predLeft(st.lock.getTime()-Date.now()):st.s==="live"?"LIVE":st.s==="results"?"RESULTS":st.s==="off"?"2027":"";
  if(el.textContent!==t)el.textContent=t;el.dataset.s=st.s||"";const a=$(".hpred");if(a)a.setAttribute("aria-label","Predictor"+(t?": "+(st.s==="open"?"picks open, "+predLeft(st.lock.getTime()-Date.now())+" left":t.toLowerCase()):""));}
/* the race bar and section tabs stay pinned: the tabs sit just under the bar */
/* wide tables and charts: a copy of the horizontal scrollbar stays at the bottom of the screen while the table is in view */
const HSEL=".tw,.mx,.tyrechart";
/* long tables: the header row stays at the top of the screen while you scroll down the table
   (a copy, because tables scroll sideways inside their own box, where CSS sticky can't reach the page) */
const SHSEL=".tw>table,.mx>table";
function headTop(){let t=0;
  const hb=$("#hb");if(hb&&!document.documentElement.classList.contains("hb-hidden")){const r=hb.getBoundingClientRect();if(r.bottom>0)t=Math.max(t,r.bottom);}const o=t;
  const p=$(".dnav.pin");if(p){const r=p.getBoundingClientRect();if(r.top<=o+1)t=Math.max(t,r.bottom);}
  const j=$(".jump");if(j&&getComputedStyle(j).position==="sticky"){const r=j.getBoundingClientRect();if(r.top<=parseFloat(getComputedStyle(j).top||0)+1)t=Math.max(t,r.bottom);}
  return t;}
function hsWrap(el){let w=el.parentElement&&el.parentElement.classList.contains("hsw")?el.parentElement:null;
  if(!w){w=document.createElement("div");w.className="hsw";el.parentNode.insertBefore(w,el);w.appendChild(el);}return w;}
function stickyHeads(){document.querySelectorAll(SHSEL).forEach(tb=>{const box=tb.parentElement;if(box.closest(".modal,.drawer,.fsbox.full"))return;
  const th=tb.tHead;if(!th)return;const n=tb.tBodies[0]?tb.tBodies[0].rows.length:0;
  const long=n>=12||tb.offsetHeight>innerHeight*.8;
  let w=box.parentElement&&box.parentElement.classList.contains("hsw")?box.parentElement:null;
  if(!long){if(w){const h=w.querySelector(":scope>.hhead");if(h)h.remove();}return;}
  w=hsWrap(box);let h=w.querySelector(":scope>.hhead");
  if(!h||h._src!==th.innerHTML){if(h)h.remove();h=document.createElement("div");h.className="hhead";h.setAttribute("aria-hidden","true");h._src=th.innerHTML;
    const c=document.createElement("table");c.className=tb.className;c.appendChild(th.cloneNode(true));h.appendChild(c);w.appendChild(h);h._box=box;h._tb=tb;
    if(!box._hs){box._hs=1;box.addEventListener("scroll",()=>placeHeads(),{passive:true});}}
  /* same column widths as the real header */
  const src=th.rows[0]?th.rows[0].cells:[],dst=h.firstChild.tHead.rows[0]?h.firstChild.tHead.rows[0].cells:[];
  h.firstChild.style.width=tb.offsetWidth+"px";h.firstChild.style.minWidth=tb.offsetWidth+"px";
  for(let k=0;k<src.length&&k<dst.length;k++){const wd=src[k].getBoundingClientRect().width;dst[k].style.width=dst[k].style.minWidth=dst[k].style.maxWidth=wd+"px";dst[k]._stick=getComputedStyle(src[k]).position==="sticky";}});
  placeHeads();}
function placeHeads(){const top=headTop();
  document.querySelectorAll(".hsw>.hhead").forEach(h=>{const box=h._box,tb=h._tb;if(!box||!box.isConnected){h.remove();return;}
    const tr=tb.tHead.getBoundingClientRect(),br=box.getBoundingClientRect(),hh=tr.height;
    const show=tr.top<top&&br.bottom>top+hh*2.5;
    h.classList.toggle("on",show);if(!show)return;
    h.style.top=top+"px";h.style.left=br.left+"px";h.style.width=box.clientWidth+"px";
    const sl=box.scrollLeft;h.firstChild.style.transform=`translateX(${-sl}px)`;
    for(const c of h.firstChild.tHead.rows[0].cells)if(c._stick)c.style.transform=`translateX(${sl}px)`;});}
{let pq=0;addEventListener("scroll",()=>{if(!pq)pq=requestAnimationFrame(()=>{pq=0;placeHeads();});},{passive:true});}
/* drawn (not native) so it shows on phones too, where scrollbars only appear while scrolling */
function hbarPaint(el,bar){const tr=bar.firstChild,th=tr.firstChild,max=el.scrollWidth-el.clientWidth,W=tr.clientWidth;
  const tw=Math.max(36,W*el.clientWidth/el.scrollWidth);th.style.width=tw+"px";th.style.transform=`translateX(${max>0?(W-tw)*el.scrollLeft/max:0}px)`;}
function stickyBars(){document.querySelectorAll(HSEL).forEach(el=>{if(el.closest(".fsbox.full"))return;
  let w=el.parentElement&&el.parentElement.classList.contains("hsw")?el.parentElement:null;
  const over=el.scrollWidth>el.clientWidth+2;
  if(!over){if(w){const b0=w.querySelector(":scope>.hbar");if(b0)b0.hidden=true;el.classList.remove("hasbar");}return;}
  if(!w||!w.querySelector(":scope>.hbar")){w=hsWrap(el);
    const bar=document.createElement("div");bar.className="hbar";bar.setAttribute("aria-hidden","true");bar.innerHTML='<div class="htrack"><div class="hthumb"></div></div>';w.appendChild(bar);
    const tr=bar.firstChild,th=tr.firstChild;
    el.addEventListener("scroll",()=>hbarPaint(el,bar),{passive:true});
    let drag=null;
    th.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();drag={x:e.clientX,s:el.scrollLeft};try{th.setPointerCapture(e.pointerId)}catch(err){}th.classList.add("on");});
    th.addEventListener("pointermove",e=>{if(!drag)return;const max=el.scrollWidth-el.clientWidth,room=tr.clientWidth-th.offsetWidth;el.scrollLeft=drag.s+(e.clientX-drag.x)*(room>0?max/room:0);});
    const end=()=>{drag=null;th.classList.remove("on");};th.addEventListener("pointerup",end);th.addEventListener("pointercancel",end);
    /* tap or click the track: jump there */
    tr.addEventListener("pointerdown",e=>{if(e.target===th)return;const r=tr.getBoundingClientRect(),max=el.scrollWidth-el.clientWidth,room=tr.clientWidth-th.offsetWidth;
      el.scrollTo({left:Math.max(0,Math.min(max,(e.clientX-r.left-th.offsetWidth/2)*(room>0?max/room:0))),behavior:"smooth"});});}
  const bar=w.querySelector(":scope>.hbar");bar.hidden=false;el.classList.add("hasbar");hbarPaint(el,bar);});}
/* big display titles: if a word is wider than its box (e.g. the narrow display font didn't load), shrink it until it fits */
const FITSEL="#app :is(h1,.h1),.dhero :is(h1,.h1),.arch .h1,.dcard .ln,.drawer :is(h1,h2,.h1),.sec h2";
function fitTitles(){document.querySelectorAll(FITSEL).forEach(el=>{el.style.fontSize="";if(!el.clientWidth||el.scrollWidth<=el.clientWidth+1)return;
  let f=parseFloat(getComputedStyle(el).fontSize),n=0;while(el.scrollWidth>el.clientWidth+1&&f>14&&n++<40){f*=.94;el.style.fontSize=f.toFixed(1)+"px";}});}
/* wide tables: keep the column(s) that say what each row is in view while scrolling sideways.
   One column normally; two when the first is only a rank, year, number, flag or track icon.
   A table can set data-fz="N" to choose; tables with their own frozen cells (stk0/stk1, matrices) are left alone. */
function freezeCols(){document.querySelectorAll(".tw>table.t").forEach(tb=>{const box=tb.parentElement;
  if(tb.querySelector(".stk0,.stk1")||tb.classList.contains("mxt"))return;
  const wide=box.scrollWidth>box.clientWidth+2;
  const rows=[...(tb.tHead?tb.tHead.rows:[]),...(tb.tBodies[0]?tb.tBodies[0].rows:[])];
  if(!wide){if(tb._fz){rows.forEach(r=>[...r.cells].forEach(c=>{c.classList.remove("fzc","fzl");c.style.left="";}));tb._fz=0;}return;}
  const first=tb.tBodies[0]&&tb.tBodies[0].rows[0];if(!first||first.cells.length<3)return;
  let n=+tb.dataset.fz||0;
  if(!n){const c0=first.cells[0];n=(first.cells.length>3&&(c0.getBoundingClientRect().width<72||c0.innerText.trim().length<=4))?2:1;}
  /* frozen part may take up to 70% of the visible width; a long name column wraps to fit rather than losing the freeze */
  const cap=box.clientWidth*.7,c0s=[...first.cells].slice(0,n);
  let ws=c0s.map(c=>c.getBoundingClientRect().width);
  const fixed=ws.slice(0,n-1).reduce((a,b)=>a+b,0);
  if(fixed+ws[n-1]>cap&&cap-fixed>=96){const mw=Math.floor(cap-fixed);
    rows.forEach(r=>{const c=r.cells[n-1];if(c&&c.colSpan===1){c.style.maxWidth=c.style.width=mw+"px";c.style.whiteSpace="normal";}});
    ws=c0s.map(c=>c.getBoundingClientRect().width);}
  while(n>1&&ws.slice(0,n).reduce((a,b)=>a+b,0)>cap+1)n--;
  if(ws[0]>cap+1)return;
  const left=[0];for(let k=1;k<n;k++)left[k]=left[k-1]+ws[k-1];
  rows.forEach(r=>{let col=0;for(const c of r.cells){if(col<n&&c.colSpan===1){c.classList.add("fzc");c.classList.toggle("fzl",col===n-1);c.style.left=left[col]+"px";}
      else if(c.classList.contains("fzc")){c.classList.remove("fzc","fzl");c.style.left="";}col+=c.colSpan;}});
  tb._fz=n;});}
{let q=0;const run=()=>{if(!q){q=requestAnimationFrame(()=>{q=0;fitTitles();stickyBars();freezeCols();stickyHeads();});}};
  new MutationObserver(run).observe(document.body,{childList:true,subtree:true});addEventListener("resize",run,{passive:true});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(run);if(document.fonts)document.fonts.addEventListener&&document.fonts.addEventListener("loadingdone",run);}
function pinSizes(){const p=$(".dnav.pin"),j=$(".jump"),R=document.documentElement.style;R.setProperty("--pinh",(p?p.offsetHeight:0)+"px");R.setProperty("--jumph",(j?j.offsetHeight:0)+"px");}
window.addEventListener("resize",()=>pinSizes());
/* pages that exist only as served HTML (driver and circuit pages, season review): keep what the server sent; after
   back/forward from another page, fetch the page and show its content */
function showPre(p){const hist=p.startsWith("/history/");setNav(hist?"history":"");$("#sheetname").textContent=hist?"F1 HISTORY":"2026 · SEASON REVIEW";
  const done=()=>{const t=$("#app [data-pre]");document.title=(t&&t.dataset.title)||document.title;};
  if($(`#app [data-pre="${p}"]`)){done();return;}
  $("#app").innerHTML=`<div class="pagehead"><div><p class="dload">Loading…</p></div></div>`;
  fetch(p).then(r=>r.ok?r.text():Promise.reject()).then(t=>{const m=t.match(/<main id="app">([\s\S]*?)<\/main>/);if(curKey()!=="pre:"+p)return;$("#app").innerHTML=m?m[1]:viewNotFound();done();window.scrollTo(0,0);})
    .catch(()=>{location.reload();});}
function route(){const _yr=$(".yrail"),yrX=_yr?_yr.scrollLeft:null;document.body.classList.remove("fs-lock","pzmode");document.title="Track Almanac · Races. Drivers. Teams. Numbers.";
  document.querySelectorAll("[data-clock]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.clock===CLOCK));
  document.querySelectorAll("[data-unit]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.unit===UNIT));
  document.querySelectorAll("[data-theme-set]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.themeSet===THEME));
  clearInterval(t); closeDrawer();
  const h=curKey();
  if(gKeys.includes(h)){gameRoute(h);}
  else if(h.startsWith("pre:")){showPre(h.slice(4));}
  else if(h==="hregs"){if(!$(".regs"))$("#app").innerHTML=`<div class="hist regs" data-mode="g"><div class="pagehead"><div><span class="lbl">Formula 1 history</span><h2 class="h1">Regulations</h2><p class="dload">Loading…</p>${htabs("g")}</div></div></div>`;$("#sheetname").textContent="F1 HISTORY";setNav("history");document.title=pageTitle("hregs");
    Promise.all([loadHist(),loadRegs(),loadDict()]).then(()=>{if(curKey()!=="hregs"||$(".regs .rgera"))return;histIndexTeams();$("#app").innerHTML=viewRegs();pinSizes();regsInit();}).catch(()=>{const n=$(".dload");if(n)n.textContent="This page could not be loaded. Check your connection and reload.";});}
  else if(h==="dictionary"){if(!$(".dict")){const q0=new URLSearchParams(location.search).get("q");if(q0)DS.q=q0;}if(!$(".dict"))$("#app").innerHTML=DICT?viewDict():`<div class="dict"><div class="pagehead"><div><span class="lbl">Formula 1 A to Z</span><h2 class="h1">F1 dictionary</h2><p class="dload">Loading…</p></div></div></div>`;$("#sheetname").textContent="F1 DICTIONARY";setNav("");document.title=pageTitle("dictionary");
    loadDict().then(()=>{if(curKey()==="dictionary"&&!$(".dict .dsearch")){$("#app").innerHTML=viewDict();pinSizes();}}).catch(()=>{});}
  else if(h==="without-antonelli"){$("#app").innerHTML=viewWithoutAntonelli();initWithoutAntonelli();$("#sheetname").textContent="2026 · WHAT IF?";setNav();document.title=pageTitle(h);}
  else if(h==="calendar"){$("#app").innerHTML=viewCalendar();$("#sheetname").textContent="2026 CALENDAR";setNav("");document.title="2026 F1 Calendar · Track Almanac";}
  else if(h==="notfound"){$("#app").innerHTML=viewNotFound();$("#sheetname").textContent="NOT FOUND";setNav("");}
  else if(PAGES[h]){$("#app").innerHTML=viewPage(h);$("#sheetname").textContent=PAGES[h].t.toUpperCase();setNav("");document.title=PAGES[h].t+" · Track Almanac";}
  else if(h==="hcirc"||h.startsWith("hcirc-")){const ck=h.startsWith("hcirc-")?h.slice(6):null,keep=!!$('.hist[data-mode="r"] .hjump');
    if(!keep||!HIST)$("#app").innerHTML=HIST?viewCirc():viewHistory().replace(/<h2 class="h1">Drivers<\/h2>/,'<h2 class="h1">Circuits</h2>');$("#sheetname").textContent="F1 HISTORY";setNav("history");document.title=pageTitle("hcirc");
    loadHist().then(()=>{if(curKey()!==h)return;histIndexCirc();if(!$('.hist[data-mode="r"] .hjump')){$("#app").innerHTML=viewCirc();pinSizes();}loadMaps();circMapInit();{const cb=$("#cchg");if(cb&&!cb._s){cb._s=1;let q=0;cb.addEventListener("scroll",()=>{cancelAnimationFrame(q);q=requestAnimationFrame(circDecSync);},{passive:true});
    cb.addEventListener("scroll",e=>{if(e.target.classList&&e.target.classList.contains("cyear"))e.target.classList.toggle("more",e.target.scrollHeight-e.target.clientHeight-e.target.scrollTop>6);},{passive:true,capture:true});
    requestAnimationFrame(()=>{circMore();circDecSync();});window.addEventListener("resize",()=>{circMore();circDecSync();},{passive:true});}}
      if(ck&&HIST.cbyid[ck])openHCirc(HIST.cbyid[ck].i);document.title=pageTitle(h);}).catch(()=>{});}
  else if(h==="hcons"||h.startsWith("hcons-")||h.startsWith("heng-")){const tk=h.startsWith("hcons-")?h.slice(6):null,ek=h.startsWith("heng-")?h.slice(5):null,keep=!!$('.hist[data-mode="c"] .hjump');
    if(!keep||!HIST)$("#app").innerHTML=HIST?viewCons():viewHistory().replace(/<h2 class="h1">Drivers<\/h2>/,'<h2 class="h1">Constructors</h2>');$("#sheetname").textContent="F1 HISTORY";setNav("history");document.title=pageTitle("hcons");
    loadHist().then(()=>{if(curKey()!==h)return;histIndexTeams();if(!$('.hist[data-mode="c"] .hjump')){$("#app").innerHTML=viewCons();pinSizes();}
      if(tk&&HIST.tbyid[tk])openHTeam(HIST.tbyid[tk].i);else if(ek&&HIST.ebyid[ek])openHEngine(HIST.ebyid[ek].i);document.title=pageTitle(h);}).catch(()=>{});}
  else if(h==="history"||h.startsWith("history-")){const dk=h.startsWith("history-")?h.slice(8):null,keep=!!$('.hist:not([data-mode]) .hjump');
    if(!keep||!HIST){$("#app").innerHTML=viewHistory();}$("#sheetname").textContent="F1 HISTORY";setNav("history");document.title=pageTitle("history");
    const after=()=>{if(curKey()!==h)return;if(!$('.hist:not([data-mode]) .hjump')){$("#app").innerHTML=viewHistory();pinSizes();}if(dk&&HIST.byid[dk])openHDriver(HIST.byid[dk].i);};
    loadHist().then(after).catch(()=>{});}
  else if(h==="archive-1946-1949"){$("#app").innerHTML=viewPrewar();centreYrail(yrX);$("#sheetname").textContent="SEASON ARCHIVE";setNav("archive");}
  else if(h.startsWith("archive")){const y=+h.split("-")[1];const ay=ARCHIVE[y]?y:2025;$("#app").innerHTML=viewArchive(ARCHIVE[y]?y:null);drawArchCharts(ay);centreYrail(yrX);ajumpDo();if((ARCHIVE[ay]||{}).next)initRoute();
    if(ARCHV[ay]&&!ARCHDATA[ay])loadSeason(ay).then(()=>{if(curKey()===h){const r=$(".yrail"),x=r?r.scrollLeft:null;$("#app").innerHTML=viewArchive(ARCHIVE[y]?y:null);drawArchCharts(ay);const r2=$(".yrail");if(r2&&x!=null)r2.scrollLeft=x;ajumpDo();}});$("#sheetname").textContent="SEASON ARCHIVE";setNav("archive");}
  else if(h==="drivers"||h.startsWith("driver-")){$("#app").innerHTML=viewDrivers();$("#sheetname").textContent="2026 DRIVERS";setNav("drivers");document.title="2026 Drivers · Track Almanac";if(h.startsWith("driver-"))openDriver(h.slice(7));}
  else if(h==="teams"||h.startsWith("team-")){$("#app").innerHTML=viewTeams();$("#sheetname").textContent="2026 TEAMS";setNav("teams");document.title="2026 Teams · Track Almanac";if(h.startsWith("team-")){const k=teamByKey(h.slice(5));if(k)openTeam(k);}}
  else if(h==="championship"){$("#app").innerHTML=viewChampionship();drawCharts();{const l=$("#cstl");if(l){const f=()=>l.parentElement.classList.toggle("end",l.scrollTop+l.clientHeight>=l.scrollHeight-4);l.addEventListener("scroll",f,{passive:true});f();}}$("#sheetname").textContent="2026 CHAMPIONSHIP · POINTS";setNav("championship");}
  else if(h.startsWith("detail-")){const [nn,jk]=h.slice(7).split("-");const n=+nn;lapSel=new Set();$("#app").innerHTML=viewDetail(n);drawLapChart();if(jk)jumpTo(jk);const r=RACES.find(x=>x.r===n);$("#sheetname").textContent=r?`R${n} · ${r.gp.toUpperCase()}`:"";setNav("season");}
  else if(h==="overview"||h.startsWith("ovrace-")){PC.sig="";$("#app").innerHTML=viewOverview();tower("d");countdown();pcardFirebase();$("#sheetname").textContent="2026 SEASON OVERVIEW";setNav();document.title=pageTitle("overview");if(h.startsWith("ovrace-"))openRace(+h.slice(7));}
  else if(h==="news"){$("#app").innerHTML=viewNews();$("#sheetname").textContent="F1 NEWS";setNav();document.title=pageTitle(h);}
  else{PC.sig="";$("#app").innerHTML=viewSeason();tower("d");countdown();pcardFirebase();$("#sheetname").textContent="2026 WORLD CHAMPIONSHIP";setNav("season");
    if(h.startsWith("race-"))openRace(+h.slice(5));}
  {const app=$("#app"),t1=h1Text(h);if(t1&&!app.querySelector("h1"))app.insertAdjacentHTML("afterbegin",`<h1 class="sr">${esc(t1)}</h1>`);}
  if(PATHMODE&&NAVD){document.title=pageTitle(h);const c=document.querySelector('link[rel="canonical"]');if(c)c.href=location.origin+location.pathname;}
  /* GA4: the first load is counted by gtag config; count in-app page changes once the new title is set, only when the address changed */
  if(PATHMODE&&window.TA_GA&&window.gtag){const pv=location.pathname+location.search;if(pv!==window.TA_GA_FIRST){window.TA_GA_FIRST=pv;gtag("event","page_view",{page_location:location.href,page_title:document.title});}}
  pinSizes();
  if(!(PATHMODE&&location.hash&&/^detail-/.test(h)))window.scrollTo(0,0);
}
function cdParts(ms,sm){let s=Math.max(0,Math.floor(ms/1000));const v=[Math.floor(s/86400),Math.floor(s%86400/3600),Math.floor(s%3600/60),s%60];
  return v.map((n,i)=>(sm&&i===0&&!n)?"":`<b>${String(n).padStart(2,"0")}</b><i>${["d","h","m","s"][i]}</i>`).join("");}
function countdown(){const feature=homeWeekend(),featureKey=homeWeekendKey(feature);
  const changed=now=>{if(homeWeekendKey(homeWeekend(now))===featureKey)return false;route();return true;};
  if(feature.mode!=="next"){pcardTick(Date.now());t=setInterval(()=>{const now=Date.now();if(!changed(now))pcardTick(now);},1000);return;}
  const box=$("#cdx");if(!box)return;const S=SCHED[feature.race.r]?.[1]||[["Grand Prix",feature.race.start,0]];
  const lab=n=>n==="Grand Prix"?"Race":n;let sig="";
  const lights=on=>`<span class="lgt${on?"":" off"}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>`;
  const tick=()=>{const now=Date.now();if(changed(now))return;const end=x=>Date.parse(x[1])+(x[2]||120)*60000;
    const live=S.find(x=>now>=Date.parse(x[1])&&now<end(x)),nxt=S.find(x=>Date.parse(x[1])>now),gp=S.find(x=>x[0]==="Grand Prix")||S[S.length-1];
    const gs=Date.parse(gp[1]),raceLive=now>=gs&&now<gs+3*3600e3&&!nextRace.res;     /* RACE LIVE until the result is in, 3 h at most */
    const rows=[];
    if(live&&!(raceLive&&live===gp))rows.push(["live",`<div class="cdrow live"><span class="lbl"><span class="pulse"></span>Live now</span><b class="cdname">${esc(lab(live[0]))}</b><span class="when">Ends about ${tfmt(new Date(end(live)).toISOString(),null,{hour:"2-digit",minute:"2-digit"})} your time</span></div>`]);
    if(nxt&&nxt[0]!=="Grand Prix")rows.push(["ses"+nxt[0],`<div class="cdrow ses"><span class="lbl">Next session in</span><b class="cdname">${esc(lab(nxt[0]))}</b><div class="cd" data-cdt="${Date.parse(nxt[1])}" data-sm="1">${cdParts(Date.parse(nxt[1])-now,true)}</div><span class="when">${tfmt(nxt[1],null)} your time</span></div>`]);
    if(now<gs)rows.push(["gp",`<div class="cdrow gp"><div class="lgtrow"><span class="lgo">Lights out in</span>${lights(true)}</div><div class="cd" data-cdt="${gs}">${cdParts(gs-now)}</div><span class="when">${tfmt(gp[1],null)} your time</span></div>`]);
    else if(raceLive)rows.push(["racelive",`<div class="cdrow gp rlive"><div class="lgtrow"><span class="lgo">Race live</span>${lights(false)}</div><span class="when">Lights went out ${tfmt(gp[1],null,{hour:"2-digit",minute:"2-digit"})} your time. Results here after the chequered flag.</span></div>`]);
    else if(!live)rows.push(["flag",`<div class="cdrow gp"><span class="lbl">Grand Prix</span><b class="cdname">Chequered flag</b><span class="when">Results will appear here shortly.</span></div>`]);
    const k=rows.map(r=>r[0]).join("|");
    /* rebuild only when the rows change, so the start lights keep running; otherwise just the numbers */
    if(k!==sig){sig=k;box.innerHTML=rows.map(r=>r[1]).join("");}
    else box.querySelectorAll("[data-cdt]").forEach(el=>{const v=cdParts(+el.dataset.cdt-now,!!el.dataset.sm);if(el.innerHTML!==v)el.innerHTML=v;});
    pcardTick(now);
    document.querySelectorAll(".nxs .nr[data-t]").forEach(r=>{const a=+r.dataset.t,e=a+(+r.dataset.d)*60000;r.classList.toggle("past",now>=e);r.classList.toggle("live",now>=a&&now<e);r.classList.toggle("nextup",!!nxt&&!live&&a===Date.parse(nxt[1]));});};
  tick();t=setInterval(tick,1000);}
/* ---- home: the Predictor card beside the next race ---- */
const PNAME={lusail:"Qatar",miami:"Miami",catalunya:"Barcelona",rbring:"Austria",spa:"Spa",hungaro:"Hungary",sepang:"Sepang",albert:"Melbourne",monaco:"Monaco",yas:"Abu Dhabi",interlagos:"São Paulo",cota:"Austin",mexico:"Mexico City",vegas:"Las Vegas"};
const pName=r=>{const R=RACES.find(x=>x.r===r);return R?(PNAME[R.track]||R.city):"";};
const PC={sig:"",pick:undefined,pts:undefined,uid:null};
const pcard=()=>`<aside class="pcard" data-pcard aria-live="polite"></aside>`;
function homePredictorState(now=Date.now()){const w=homeWeekend(now),rounds=typeof gRounds==="function"?gRounds():[];
  const next=rounds.find(x=>x.r===w.next?.r);
  if(w.mode==="complete")return {s:"off"};
  if(w.mode!=="next")return {s:"results",r:rounds.find(x=>x.r===w.race.r)||{r:w.race.r},next};
  const st=predState(now);
  if(st.s==="results"&&next&&next.lock.getTime()>now)return {s:"open",r:next,lock:next.lock,next};
  return st;}
function pcardBody(now){const st=homePredictorState(now),signed=gameOn()&&GS.user&&GS.profile;
  if(st.s==="off"||!st.s)return ["off",`<span class="lbl">Track Almanac Predictor</span><h3>Predictor returns in 2027</h3><p>Thanks for playing this season. <a href="${H("game-lb")}" data-go="game-lb">Final leaderboard →</a></p>`];
  /* picks locked: the space shows the owner's news lines for this round (NEWS in data.json), newest first; none = empty */
  if(st.s==="live"){const N=((typeof NEWS!=="undefined"&&NEWS[st.r.r])||[]).slice().sort((a,b)=>Date.parse(b[0])-Date.parse(a[0])).slice(0,4);
    if(!N.length)return ["live0",""];
    return ["live"+N.length+N[0][0],`<span class="lbl">Latest from ${esc(pName(st.r.r))}</span><ul class="pnews">${N.map((x,i)=>`<li${i?"":' class="top"'}><time datetime="${esc(x[0])}">${tfmt(x[0],null,{hour:"2-digit",minute:"2-digit"})}</time><span>${esc(x[1])}</span></li>`).join("")}</ul>`];}
  if(st.s==="results")return ["results"+(PC.pts==null?"":PC.pts),`<span class="lbl">Track Almanac Predictor · ${esc(pName(st.r.r))}</span><h3>${esc(pName(st.r.r))}: the scores are in</h3>${signed&&PC.pts!=null?`<p class="pcpts"><b>${PC.pts}</b> point${PC.pts===1?"":"s"} for you</p>`:""}<a class="pcbtn" href="${H("game-lb")}" data-go="game-lb">See how everyone scored →</a>${st.next?`<p class="pcnext">Next: <a href="${H("game-picks")}" data-go="game-picks">make your picks for ${esc(pName(st.next.r))} →</a></p>`:""}`];
  const mine=signed?(PC.pick===true?`<p class="pcst ok">Your picks are in ✓</p>`:PC.pick===false?`<p class="pcst">You haven't picked yet</p>`:""):"";
  return ["open"+(signed?PC.pick:""),`<span class="lbl">Track Almanac Predictor</span><h3>Who wins in ${esc(pName(st.r.r))}? <em>Make your picks</em></h3>
    <p>Pick your top 5 and pole · Picks close in</p><div class="cd" data-pcd="${st.lock.getTime()}">${pcdParts(st.lock.getTime()-now)}</div>${mine}
    <a class="pcbtn" href="${H("game-picks")}" data-go="game-picks">${PC.pick===true&&signed?"Change your picks →":"Make your picks →"}</a>`];}
function pcdParts(ms){let m=Math.max(0,Math.floor(ms/60000));const v=[Math.floor(m/1440),Math.floor(m%1440/60),m%60];return v.map((n,i)=>(i===0&&!n)?"":`<b>${i?String(n).padStart(2,"0"):n}</b><i>${["d","h","m"][i]}</i>`).join("");}
function pcardTick(now){const els=document.querySelectorAll("[data-pcard]");if(!els.length)return;const [k,h]=pcardBody(now);
  {const sh=document.querySelector(".home .sheet");if(sh)sh.toggleAttribute("data-news",k.startsWith("live")&&!!h);}   /* news lines: full-width strip under both columns */
  if(k!==PC.sig){PC.sig=k;els.forEach(el=>el.innerHTML=h);}
  else els.forEach(el=>{const c=el.querySelector("[data-pcd]");if(c){const v=pcdParts(+c.dataset.pcd-now);if(c.innerHTML!==v)c.innerHTML=v;}});}
/* signed-in status: Firebase loads on the home page only, after the page has fully loaded */
function pcardFirebase(){if(!gameOn()||!/^(season|overview|ovrace-)/.test(curKey()))return;
  const go=()=>setTimeout(()=>{if(!/^(season|overview|ovrace-)/.test(curKey()))return;gFB().then(async({m,db})=>{for(let i=0;i<40&&GS.user===undefined;i++)await new Promise(r=>setTimeout(r,150));
    for(let i=0;i<20&&GS.user&&GS.profile===undefined;i++)await new Promise(r=>setTimeout(r,150));
    if(!GS.user||!GS.profile)return;const st=homePredictorState();try{
      if(st.s==="open"||st.s==="live"){const s=await m.getDoc(m.doc(db,"picks",`${st.r.r}_${GS.user.uid}`));PC.pick=s.exists();}
      if(st.s==="results"){const s=await m.getDoc(m.doc(db,"scores",`${st.r.r}_${GS.user.uid}`));PC.pts=s.exists()?s.data().points:null;}}catch(e){}
    PC.sig="";pcardTick(Date.now());}).catch(()=>{});},300);
  if(document.readyState==="complete")go();else addEventListener("load",go,{once:true});}
document.addEventListener("click",e=>{
  if(gClick(e))return;
  {const A=e.target.closest("a[data-go],a[data-detail],a[data-year],a[data-driver],a[data-team]");if(A){if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button>0)return;e.preventDefault();}}
  const mm=$(".moremenu");if(mm&&!mm.hidden&&!e.target.closest(".more")){mm.hidden=true;$(".morebtn").setAttribute("aria-expanded","false");}
  if(e.target.closest("[data-more]")){const open=mm.hidden;mm.hidden=!open;$(".morebtn").setAttribute("aria-expanded",String(open));return;}
  if(e.target.closest(".moremenu")){mm.hidden=true;$(".morebtn").setAttribute("aria-expanded","false");}
  const sv=e.target.closest("[data-sess]");if(sv&&!e.target.closest("[data-detail],[data-quick]")){e.preventDefault();const [sn,sk]=sv.dataset.sess.split(":");const tgt="detail-"+sn+"-"+sk;if(curKey()===tgt)route();else go(tgt);return;}
  if(RT){const rp=e.target.closest("[data-rplay]");if(rp){RT.playing?RT.pause():RT.play();return;}
    if(e.target.closest("[data-rreset]")){RT.reset();return;}
    const rz=e.target.closest("[data-rzoom]");if(rz){if(RT.phase!=="idle")RT.reset();RT.zoom(rz.dataset.rzoom);return;}
    if(e.target.closest("[data-rclose]")){RT.unpick();return;}
    const zb=e.target.closest("[data-rz]");if(zb){RT.zoomBy(zb.dataset.rz==="in"?1/1.6:1.6);return;}
    const rs=e.target.closest("[data-rstop],[data-rpin]");if(rs){RT.pick(+(rs.dataset.rstop??rs.dataset.rpin));return;}
    if(e.target.closest("#rsvg")&&RT.phase==="idle"&&RT.pin!=null){RT.unpick();return;}}
  {const dw=e.target.closest(".dword");if(dw){e.preventDefault();if(DTIP&&DTIP._for===dw&&!DTIP.hidden&&Date.now()-DTIP._at>400)dtipHide();else dtipShow(dw);return;}
   const dq=e.target.closest(".dtip a[data-dq]");if(dq){if(e.ctrlKey||e.metaKey)return;e.preventDefault();DS.q=dq.dataset.dq;DS.cat="";dtipHide();if(curKey()==="dictionary"){dRefresh();const i=$("#dq");if(i)i.value=DS.q;}else go("dictionary");return;}
   if(DTIP&&!DTIP.hidden&&!e.target.closest(".dtip"))dtipHide();}
  if($(".regs")){const rj=e.target.closest("[data-rgj]");if(rj){e.preventDefault();const t=document.getElementById("era-"+rj.dataset.rgj);if(t)window.scrollTo({top:t.getBoundingClientRect().top+scrollY-headTop()-10,behavior:"smooth"});return;}
    const ry=e.target.closest("[data-ry]");if(ry){regSel(+ry.dataset.ry);return;}}
  if($(".dict")){
    const dc=e.target.closest("[data-dcat]");if(dc){DS.cat=dc.dataset.dcat;dRefresh();if(dc.classList.contains("dcat"))$(".dchips").scrollIntoView({block:"start",behavior:"smooth"});return;}
    const dv=e.target.closest("[data-dview]");if(dv){DS.view=dv.dataset.dview;dRefresh();return;}
    if(e.target.closest("[data-dreset]")){DS.q="";const i=$("#dq");if(i)i.value="";dRefresh();return;}
    const dl=e.target.closest("[data-dl]");if(dl){e.preventDefault();const t=document.getElementById(dl.getAttribute("href").slice(1));if(t){const off=($(".dletters")||{}).offsetHeight||0;window.scrollTo({top:t.getBoundingClientRect().top+scrollY-headTop()-off-8,behavior:"smooth"});}return;}}
  if($(".hist")||$(".modal")){
    const hd=e.target.closest("[data-hd]");if(hd&&HIST){e.preventDefault();openHDriver(+hd.dataset.hd);return;}
    if(e.target.closest("a.gmap"))return;
    const hc_=e.target.closest("[data-hc]");if(hc_&&HIST){e.preventDefault();openHCirc(+hc_.dataset.hc);return;}
    const cnv=e.target.closest("[data-cnav]");if(cnv){circNav(+cnv.dataset.cnav);return;}
    const cdc=e.target.closest("[data-cdec]");if(cdc){circDec(cdc.dataset.cdec);document.querySelectorAll("[data-cdec]").forEach(b=>b.setAttribute("aria-pressed",String(b===cdc)));return;}
    const cwz=e.target.closest("[data-cwz]");if(cwz){circMapZoom(cwz.dataset.cwz);return;}
    const cwb=e.target.closest("[data-cwzb]");if(cwb){if(CWZ)CWZ.zoomBy(cwb.dataset.cwzb==="in"?1/1.6:1.6);return;}
    const rrm=e.target.closest("[data-rrm]");if(rrm){RS["rm"+rrm.dataset.rrm]=!RS["rm"+rrm.dataset.rrm];$("#r-recs").innerHTML=circRecords();loadMaps();return;}
    const rso=e.target.closest("[data-rsort]");if(rso){const k=rso.dataset.rsort;if(RS.sort===k)RS.dir=-RS.dir;else{RS.sort=k;RS.dir=(k==="n"||k==="place"||k==="type"||k==="y")?1:-1;}circRefresh();return;}
    const rsh=e.target.closest("[data-rshow]");if(rsh){RS.show=rsh.dataset.rshow;document.querySelectorAll("[data-rshow]").forEach(b=>b.setAttribute("aria-pressed",String(b===rsh)));circRefresh();return;}
    const rl=e.target.closest("[data-rlimit]");if(rl){RS.limit=+rl.dataset.rlimit;circRefresh();return;}
    if(e.target.closest("[data-rreset]")){Object.assign(RS,{q:"",cc:"",type:"",era:"",show:"all",dir2:""});["rq","rcc","rtype","rera","rdir"].forEach(id=>{const x=$("#"+id);if(x)x.value="";});document.querySelectorAll("[data-rshow]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.rshow==="all")));circRefresh();return;}
    const rct=e.target.closest("[data-rcty]");if(rct){RS.cc=rct.dataset.rcty;$("#rcc").value=RS.cc;circRefresh();$("#r-all").scrollIntoView({behavior:"smooth",block:"start"});return;}
    const ht=e.target.closest("[data-ht]");if(ht&&HIST){e.preventDefault();openHTeam(+ht.dataset.ht);return;}
    const he=e.target.closest("[data-he]");if(he&&HIST){e.preventDefault();openHEngine(+he.dataset.he);return;}
    const ccx=e.target.closest("[data-ccx]");if(ccx){const x=ccx.previousElementSibling;x.hidden=!x.hidden;ccx.textContent=x.hidden?`+${x.children.length} more`:"Show fewer";return;}
    const crc=e.target.closest("[data-crcat]");if(crc){CS.rcat=+crc.dataset.crcat;$("#c-recs").innerHTML=consRecords();return;}
    const crm=e.target.closest("[data-crmore]");if(crm){CS.rmore[crm.dataset.crmore]=!CS.rmore[crm.dataset.crmore];$("#c-recs").innerHTML=consRecords();return;}
    const cs_=e.target.closest("[data-csort]");if(cs_){const k=cs_.dataset.csort;if(CS.sort===k)CS.dir=-CS.dir;else{CS.sort=k;CS.dir=(k==="n"||k==="cc"||k==="y")?1:-1;}consRefresh();return;}
    const es_=e.target.closest("[data-esort]");if(es_){const k=es_.dataset.esort;if(CS.esort===k)CS.edir=-CS.edir;else{CS.esort=k;CS.edir=(k==="n"||k==="cc"||k==="y")?1:-1;}$("#c-elist").innerHTML=engList();return;}
    const csh=e.target.closest("[data-cshow]");if(csh){CS.show=csh.dataset.cshow;CS.limit=60;document.querySelectorAll("[data-cshow]").forEach(b=>b.setAttribute("aria-pressed",String(b===csh)));consRefresh();return;}
    const cl=e.target.closest("[data-climit]");if(cl){CS.limit=+cl.dataset.climit;consRefresh();return;}
    if(e.target.closest("[data-creset]")){Object.assign(CS,{q:"",cc:"",era:"",show:"all",limit:60});$("#cq").value="";$("#ccc").value="";$("#cera").value="";document.querySelectorAll("[data-cshow]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.cshow==="all")));consRefresh();return;}
    const cct=e.target.closest("[data-ccty]");if(cct){CS.cc=cct.dataset.ccty;CS.limit=60;$("#ccc").value=CS.cc;consRefresh();$("#c-list").scrollIntoView({behavior:"smooth",block:"start"});return;}
    const hj=e.target.closest("[data-hj]");if(hj){e.preventDefault();const t=document.getElementById(hj.dataset.hj);if(t)t.scrollIntoView({behavior:"smooth",block:"start"});return;}
    const rc=e.target.closest("[data-rcat]");if(rc){HS.rcat=+rc.dataset.rcat;$("#h-recs").innerHTML=histRecords();return;}
    const rm=e.target.closest("[data-rmore]");if(rm){HS.rmore[rm.dataset.rmore]=!HS.rmore[rm.dataset.rmore];$("#h-recs").innerHTML=histRecords();return;}
    const hs=e.target.closest("[data-hsort]");if(hs){const k=hs.dataset.hsort;if(HS.sort===k)HS.dir=-HS.dir;else{HS.sort=k;HS.dir=(k==="n"||k==="cc"||k==="y")?1:-1;}histRefresh();return;}
    const sh=e.target.closest("[data-hshow]");if(sh){HS.show=sh.dataset.hshow;HS.limit=60;document.querySelectorAll("[data-hshow]").forEach(b=>b.setAttribute("aria-pressed",String(b===sh)));histRefresh();return;}
    const hl=e.target.closest("[data-hlimit]");if(hl){HS.limit=+hl.dataset.hlimit;histRefresh();return;}
    if(e.target.closest("[data-hreset]")){Object.assign(HS,{q:"",cc:"",era:"",show:"all",limit:60});$("#hq").value="";$("#hcc").value="";$("#hera").value="";document.querySelectorAll("[data-hshow]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.hshow==="all")));histRefresh();return;}
    const ct=e.target.closest("[data-hcty]");if(ct){HS.cc=ct.dataset.hcty;HS.limit=60;$("#hcc").value=HS.cc;histRefresh();$("#h-drv").scrollIntoView({behavior:"smooth",block:"start"});return;}}
  const dc=e.target.closest("[data-dec]");if(dc){scrollDecade(dc.dataset.dec);return;}
  const pj=e.target.closest("[data-pwj]");if(pj){const t=document.getElementById(pj.dataset.pwj);if(t)t.scrollIntoView({behavior:"smooth",block:"start"});return;}
  const sc2=e.target.closest("[data-scroll]");if(sc2){scrollHome(sc2.dataset.scroll);return;}
  if(e.target.closest("[data-lapcharts]")){go("detail-"+done[done.length-1].r+"-chart");return;}
  const mc=e.target.closest("[data-mclose]");if(mc){closeModal(mc.dataset.mclose);return;}
  const dv=e.target.closest("[data-driver]");if(dv){openDriver(dv.dataset.driver);return;}
  const tm=e.target.closest("[data-team]");if(tm){openTeam(tm.dataset.team);return;}
  const ds=e.target.closest("[data-dsort]");if(ds){driverSort=ds.dataset.dsort;try{localStorage.setItem("ta-dsort",driverSort)}catch(err){}const y=window.scrollY;$("#app").innerHTML=viewDrivers();window.scrollTo(0,y);return;}
  if(e.target.closest("[data-close]")){setKey($(".home.ov")?"overview":"season");closeDrawer();return;}
  const b=e.target.closest("[data-quick],[data-detail],[data-go],[data-year],[data-platesall],[data-towerall],[data-fp],[data-chip],[data-jump],[data-order],[data-lap],[data-fs],[data-spd],[data-clock],[data-unit],[data-theme-set],[data-standall],[data-top],[data-consent],[data-cookies],[data-copy],[data-chipset],#t-d,#t-c");if(!b)return;
  if(b.dataset.fs){toggleFS(b.dataset.fs);return;}
  if(b.hasAttribute("data-top")){window.scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});return;}
  if(b.hasAttribute("data-standall")){const st=b.closest(".stand"),on=!st.classList.contains("all");st.classList.toggle("all",on);b.setAttribute("aria-expanded",String(on));
    b.textContent=on?"Show top 10":`Show all ${st.querySelectorAll("tbody")[0].rows.length} drivers`;return;}
  if(b.dataset.themeSet){setTheme(b.dataset.themeSet);const y=window.scrollY;route();window.scrollTo(0,y);return;}
  if(b.dataset.unit){UNIT=b.dataset.unit==="mi"?"mi":"km";try{localStorage.setItem("ta-unit",UNIT)}catch(err){}const y=window.scrollY;if($(".hist"))$("#app").innerHTML="";route();window.scrollTo(0,y);return;}
  if(b.dataset.clock){CLOCK=b.dataset.clock;try{localStorage.setItem("ta-clock",CLOCK)}catch(err){}const y=window.scrollY,open=$(".drawer")?location.hash:null;route();window.scrollTo(0,y);return;}
  if(b.dataset.consent){try{localStorage.setItem("ta-consent",b.dataset.consent)}catch(err){}if(window.taConsent)window.taConsent(b.dataset.consent);document.querySelectorAll(".consent").forEach(x=>x.remove());return;}
  if(b.dataset.cookies){consentBanner(true);return;}
  if(b.dataset.copy){const v=b.dataset.copy;try{navigator.clipboard.writeText(v).then(()=>{b.textContent="Copied";},()=>{const r=document.createRange();r.selectNodeContents($("#cmail"));getSelection().removeAllRanges();getSelection().addRange(r);});}catch(err){}return;}
  if(b.dataset.spd){ANIM_SPEED=+b.dataset.spd;document.querySelectorAll("[data-spd]").forEach(x=>x.setAttribute("aria-pressed",+x.dataset.spd===ANIM_SPEED));return;}
  if(b.dataset.platesall){const g=document.getElementById(b.dataset.platesall);if(g)g.classList.remove("short");b.remove();return;}
  if(b.hasAttribute("data-towerall")){const tw=b.closest(".tower"),open=tw.classList.toggle("short");b.textContent=open?"Show all":"Show top 10";b.setAttribute("aria-expanded",!open);return;}
  if(b.dataset.order){plateOrder=b.dataset.order;try{localStorage.setItem("pa-order2",plateOrder)}catch(err){}const y=window.scrollY;route();window.scrollTo(0,y);return;}
  if(b.dataset.lap){const v=b.dataset.lap;if(v==="clear")lapSel.clear();else{const d=+v;lapSel.has(d)?lapSel.delete(d):lapSel.add(d);}applyLapSel();return;}
  if(b.dataset.chipset){const v=b.dataset.chipset;chartSel=new Set(v==="all"?DRIVERS.map(d=>d[0]):v==="top"?DRIVERS.slice(0,6).map(d=>d[0]):[]);drawCharts();return;}
  if(b.id==="t-d")return tower("d"); if(b.id==="t-c")return tower("c");
  if(b.dataset.jump){e.preventDefault();const s=$("#s-"+b.dataset.jump);if(s)s.scrollIntoView({behavior:"smooth",block:"start"});return;}
  if(b.dataset.fp){const n=parseInt(curKey().slice(7));document.querySelectorAll("[data-fp]").forEach(x=>x.setAttribute("aria-pressed",x===b));$("#fp-out").innerHTML=fpOut(n,b.dataset.fp);return;}
  if(b.dataset.chip){const k=b.dataset.chip;chartSel.has(k)?chartSel.delete(k):chartSel.add(k);drawCharts();return;}
  if(b.dataset.year){e.preventDefault();go("archive-"+b.dataset.year);return;}
  if(b.dataset.go){e.preventDefault();go(b.dataset.go);return;}
  if(b.dataset.detail){e.preventDefault();go("detail-"+b.dataset.detail);return;}
  if(b.dataset.quick){const n=+b.dataset.quick;setKey(($(".home.ov")?"ovrace-":"race-")+n);if(!$(".home")){route();}else openRace(n);}
});
/* history page: search as you type, filter selects */
{let qt=0;document.addEventListener("input",e=>{if(e.target.id==="dq"){clearTimeout(qt);qt=setTimeout(()=>{DS.q=e.target.value;dRefresh();},100);return;}if(e.target.id==="rq"){clearTimeout(qt);qt=setTimeout(()=>{RS.q=e.target.value;circRefresh();},120);return;}if(e.target.id==="cq"){clearTimeout(qt);qt=setTimeout(()=>{CS.q=e.target.value;CS.limit=60;consRefresh();},120);return;}if(e.target.id==="hq"){clearTimeout(qt);qt=setTimeout(()=>{HS.q=e.target.value;HS.limit=60;histRefresh();},120);}});
 document.addEventListener("change",e=>{if(e.target.id==="hcc"){HS.cc=e.target.value;HS.limit=60;histRefresh();}else if(e.target.id==="hera"){HS.era=e.target.value;HS.limit=60;histRefresh();}
   else if(e.target.id==="rdir"){RS.dir2=e.target.value;circRefresh();}
   else if(e.target.id==="rcc"){RS.cc=e.target.value;circRefresh();}else if(e.target.id==="rtype"){RS.type=e.target.value;circRefresh();}else if(e.target.id==="rera"){RS.era=e.target.value;circRefresh();}
   else if(e.target.id==="ccc"){CS.cc=e.target.value;CS.limit=60;consRefresh();}else if(e.target.id==="cera"){CS.era=e.target.value;CS.limit=60;consRefresh();}});}
document.addEventListener("click",e=>{const f=e.target.closest("[data-stf],[data-fff]");
  if(f){const st=!!f.dataset.stf,k=st?f.dataset.stf:f.dataset.fff;f.parentElement.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b===f)));
    document.querySelectorAll(st?".stdoc>.stgrid .stcard":".ffg .ff").forEach(c=>{c.hidden=!(k==="all"||(st?c.dataset.kind:c.dataset.cat)===k);});return;}
  if(e.target.closest("[data-ffrand]")){const L=[...document.querySelectorAll(".ffg .ff")];L.forEach(c=>{c.hidden=false;c.classList.remove("pick");});
    document.querySelectorAll(".fff button").forEach((b,i)=>b.setAttribute("aria-pressed",String(i===0)));
    const c=L[Math.floor(Math.random()*L.length)];if(c){c.classList.add("pick");c.scrollIntoView({block:"center",behavior:"smooth"});}}});
document.addEventListener("click",e=>{const a=e.target.closest("[data-ajump]");if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;e.preventDefault();e.stopPropagation();const [y,k]=a.dataset.ajump.split(":");AJUMP=k;go("archive-"+y);},true);
document.addEventListener("click",e=>{const f=e.target.closest("[data-newsf]");if(f){NEWSF=f.dataset.newsf;$("#app").innerHTML=viewNews();return;}});
document.addEventListener("click",e=>{document.querySelectorAll("details.dlmenu[open]").forEach(d=>{if(!d.contains(e.target))d.open=false;});});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$(".moremenu")&&!$(".moremenu").hidden){$(".moremenu").hidden=true;$(".morebtn").setAttribute("aria-expanded","false");$(".morebtn").focus();return;}if(e.key==="Escape"&&$(".modal")){closeModal(pageBase());return;}if((e.key==="Enter"||e.key===" ")&&e.target.matches&&e.target.matches(".tower li[role=button],[data-sess]")){e.preventDefault();e.target.click();return;}if(e.key==="Escape"&&$(".fsbox.full")){toggleFS($(".fsbox.full").id,false);return;}if((e.key==="Enter"||e.key===" ")&&e.target.matches&&e.target.matches("article[role=button]")){e.preventDefault();e.target.click();return;}if(e.key==="Escape"&&$(".drawer")){setKey($(".home.ov")?"overview":"season");closeDrawer();}});
if(PATHMODE){window.addEventListener("popstate",()=>{NAVD=true;route();});window.addEventListener("hashchange",()=>{if(location.pathname==="/"&&isLegacy(location.hash.slice(1)))route();});}else window.addEventListener("hashchange",route);
route();
consentBanner();
maybeSetNote();
