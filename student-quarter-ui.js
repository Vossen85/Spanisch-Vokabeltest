window.AvznaQuarterUI=(function createStudentQuarterUI(){
 const esc=s=>String(s??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 const fmt=x=>x==null?"—":new Intl.NumberFormat("de-DE",{maximumFractionDigits:2}).format(Number(x));
 const grades=["6","5−","5","5+","4−","4","4+","3−","3","3+","2−","2","2+","1−","1","1+"];
 const grade=x=>x==null?"—":fmt(x)+" OP · Note "+grades[Math.max(0,Math.min(15,Math.round(Number(x))))];
 const date=x=>x?String(x).slice(0,10).split("-").reverse().join("."):"—";
 const quarterLabel=d=>(d.courseName||"Kurs")+" · "+d.schoolYear+"/"+String(d.schoolYear+1).slice(-2)+" · Quartal "+d.quarter;
 const status={missing:"Nicht mitgeschrieben · Nachschreiben offen",zero:"Nicht mitgeschrieben · 0 OP (vorläufig) · Nachschreiben offen",in_progress:"Begonnen · noch nicht abgegeben",not_enrolled:"Damals noch nicht im Kurs",open:"Noch offen"};
 const css=`.avq{margin:14px 0;padding:14px;border:1px solid #d59dc9;border-radius:14px;background:rgba(170,70,145,.055)}.avq h3{margin:0 0 8px;font-size:1.04rem}.avq .avq-caption{font-size:.83rem;opacity:.8;margin:8px 0}.avq-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px;margin:12px 0}.avq-metric{border:1px solid #c5a5c9;border-radius:10px;padding:10px}.avq-metric span{display:block;font-size:.8rem;opacity:.85}.avq-metric strong{display:block;margin-top:4px;font-size:1.05rem}.avq-metric.avq-total{border:2px solid #c54d9c}.avq details{border:1px solid #b49aaf;border-radius:10px;margin:8px 0;padding:10px}.avq summary{cursor:pointer;line-height:1.5}.avq summary strong{display:block;overflow-wrap:anywhere}.avq button{margin:8px 0}.avq .avq-scroll{overflow:auto}.avq table{width:100%;border-collapse:collapse;font-size:.88rem}.avq td,.avq th{padding:7px;border-bottom:1px solid #b49aaf;text-align:left;white-space:nowrap}.avq .avq-bar{height:10px;border-radius:6px;border:1px solid #b49aaf;overflow:hidden}.avq .avq-bar span{height:100%;display:block;background:#c34d98}.avq-archive{margin:14px 0}.avq-archive>summary{cursor:pointer;font-weight:bold;padding:10px 0}`;
 const st=document.createElement("style");st.textContent=css+`
.avq-summary{margin:12px 0 16px;padding:13px;border:1px solid #d59dc9;border-radius:15px;background:rgba(170,70,145,.055);min-width:0}
.avq-summary h2{font-size:1.04rem;line-height:1.3;margin:0 0 4px}
.avq-summary-context{font-size:.8rem;margin:0 0 10px;opacity:.8}
.avq-summary-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
.avq-summary-card{display:flex;flex-direction:column;justify-content:center;min-width:0;padding:12px 9px;border-radius:12px;line-height:1.25;color:#34213e;background:#f9e9f4;border:1px solid #e8b6d5}
.avq-summary-card.avq-practice{background:#e5f6ef;color:#174c3e;border-color:#aad9c6}
.avq-summary-label{font-size:.85rem;font-weight:700;overflow-wrap:anywhere}
.avq-summary-op{display:block;font-size:clamp(1.25rem,4.7vw,1.55rem);font-weight:850;margin:5px 0 3px;letter-spacing:-.02em}
.avq-summary-grade{font-size:.86rem;font-weight:650}
.avq-summary-note{font-size:.77rem;line-height:1.35;margin:8px 0 0;opacity:.8}
.avq-summary-note.avq-stale{color:#965121;font-weight:650;opacity:1}
@media(max-width:350px){.avq-summary{padding:9px}.avq-summary-card{padding:9px 6px}.avq-summary-label{font-size:.77rem}}
`;document.head.append(st);
 const metric=(label,value,total=false)=>'<div class="avq-metric'+(total?' avq-total':'')+'"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>';
 async function load(client){const {data,error}=await client.functions.invoke("student-quarter-report",{body:{}});if(error||data?.error)throw Error(data?.error||"Quartalsübersicht konnte nicht geladen werden.");return data}

 // Compact overview uses exactly the same server-calculated points as the detailed reports.
 function renderSummary(root,data,{stale=false}={}){
  if(!root)return;
  const g=data.grades||{},t=data.time||{};
  const card=(label,points,kind,empty)=>{
   const hasPoints=points!=null&&Number.isFinite(Number(points));
   const note=hasPoints?"Note "+grades[Math.max(0,Math.min(15,Math.round(Number(points))))]:empty;
   return '<div class="avq-summary-card'+(kind==="practice"?' avq-practice':'')+'"><span class="avq-summary-label">'+esc(label)+'</span><strong class="avq-summary-op">'+esc(hasPoints?fmt(points)+" OP":"—")+'</strong><span class="avq-summary-grade">'+esc(note)+'</span></div>';
  };
  const html='<section class="avq-summary" aria-label="Aktuelle Quartalsnoten"><h2>Meine Quartalsnoten</h2><p class="avq-summary-context">'+esc(quarterLabel(data))+'</p><div class="avq-summary-grid">'+
   card("Ø Testnote",g.total,"test","Noch keine Testnote")+card("Übungsnote · Arbeitszeit",t.points,"practice","Noch keine Wochenaufgabe")+
   '</div><p class="avq-summary-note'+(stale?' avq-stale':'')+'">'+(stale?'Zuletzt geladener Stand · Aktualisierung momentan nicht möglich.':'Vorläufige Teilnoten · werden automatisch aktualisiert.')+'</p></section>';
  root.hidden=false;if(root.innerHTML!==html)root.innerHTML=html;
 }
 function summaryMessage(root,message){if(!root)return;root.hidden=false;const html='<section class="avq-summary"><h2>Meine Quartalsnoten</h2><p class="avq-summary-note">'+esc(message)+'</p></section>';if(root.innerHTML!==html)root.innerHTML=html}
 // Refresh on return to the portal and while it remains visible. Never retain another account's data.
 function mountSummary(root,client,{isVisible=()=>true,intervalMs=20000}={}){
  if(!root)return {show:()=>{},clear:()=>{},refresh:()=>Promise.resolve()};
  let owner=null,generation=0,pending=null,last=null,timer=null;
  function clear(){generation++;owner=null;pending=null;last=null;root.hidden=true;root.replaceChildren();if(timer!==null){clearInterval(timer);timer=null}}
  function refresh(){
   if(!owner||!isVisible()||document.visibilityState==="hidden")return Promise.resolve();
   if(pending)return pending;
   const uid=owner,v=generation;
   const task=(async()=>{
    try{
     const current=(await client.auth.getSession()).data?.session?.user?.id;
     if(v!==generation)return;if(current!==uid){clear();return;}
     const data=await load(client);
     if(v!==generation)return;
     const after=(await client.auth.getSession()).data?.session?.user?.id;
     if(v!==generation)return;if(after!==uid){clear();return;}
     last=data;renderSummary(root,data);
    }catch(error){if(v!==generation)return;if(last)renderSummary(root,last,{stale:true});else summaryMessage(root,"Quartalsnoten momentan nicht verfügbar. Die App versucht es erneut.")}
   })();
   pending=task;void task.finally(()=>{if(pending===task)pending=null});return task;
  }
  function show(uid){
   if(!uid){clear();return Promise.resolve()}
   if(owner!==uid){clear();owner=uid;summaryMessage(root,"Quartalsnoten werden geladen …");timer=setInterval(()=>void refresh(),intervalMs)}
   return refresh();
  }
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")void refresh()});
  window.addEventListener("pageshow",()=>void refresh());
  window.addEventListener("focus",()=>void refresh());
  window.addEventListener("online",()=>void refresh());
  client.auth.onAuthStateChange((_event,session)=>{if(owner&&session?.user?.id!==owner)clear()});
  return {show,clear,refresh};
 }

 function renderTests(root,data,history,onPdf,archiveHtml){
  const g=data.grades||{},rows=data.tests||[],direct=g.method==="test_average",index=new Map((history||[]).map((r,i)=>[String(r.submissionId),i]));
  const openIds=new Set([...root.querySelectorAll("details[open][data-avq-test]")].map(x=>x.dataset.avqTest)),archiveOpen=root.querySelector(".avq-archive")?.open;
  const html='<section class="avq"><h3>Meine Testnoten · laufendes Quartal</h3><div class="avq-caption">'+esc(quarterLabel(data))+'</div><div class="avq-metrics">'+metric("Vokabeln",grade(g.vocab))+metric("Grammatik",grade(g.grammar))+metric("Testdurchschnitt",grade(g.total),true)+'</div><p class="avq-caption">Vorläufiger Stand. '+(direct?'Der Testdurchschnitt ist der gewichtete Durchschnitt aller Testnoten: Ein 3-fach gewichteter Test zählt wie drei Tests. ': 'Vokabeln und Grammatik zählen jeweils 50 %. Die Teilnoten berücksichtigen die jeweilige Testgewichtung. Liegt nur ein Bereich vor, zählt dieser vorläufig allein. ')+'Versäumte Tests zählen vorläufig mit 0 OP (Note 6), bis die Leistung nachgeschrieben ist. Zukünftige oder heute noch nicht abgeschlossene Tests zählen nicht als fehlend.</p>'+
    (rows.length?rows.map(t=>{
     const done=t.status==="submitted",state=t.status==="in_progress"&&t.points===0?"Begonnen · 0 OP (vorläufig) · noch nicht abgegeben":status[t.status],i=index.get(String(t.submissionId)),label=t.testType==="combined"?"Vokabeln und Grammatik":t.testType==="grammar"?"Grammatik":"Vokabeln";
     return '<details data-avq-test="'+esc(t.testId)+'"'+(openIds.has(String(t.testId))?' open':'')+'><summary><strong>'+esc(t.title||"Test")+(t.makeup?' · nachgeschrieben':'')+'</strong><span class="avq-caption">'+esc(date(t.testDate)+" · "+label+" · "+(t.weight||1)+"-fach")+'</span><div>'+esc(done?"Geschrieben · "+grade(t.points):state||"Offen")+'</div></summary>'+
      (done?'<p>'+esc(fmt(t.rawPoints)+" / "+fmt(t.maxPoints)+" Testpunkte · "+fmt(t.percent)+" %")+'</p>'+(t.testType==="combined"?'<p>'+esc("Vokabeln: "+grade(t.vocab)+" · Grammatik: "+grade(t.grammar))+'</p>':'')+(i===undefined?'<p class="avq-caption">Korrektur momentan nicht verfügbar.</p>':'<button type="button" class="primary avq-pdf" data-index="'+i+'">Korrektur als PDF öffnen / speichern</button>'):'<p class="avq-caption">'+esc(state||"Noch keine Bewertung.")+'</p>')+'</details>';
    }).join(""):'<p>Noch keine Tests in diesem Quartal.</p>')+'</section>';
  root.innerHTML=html+(archiveHtml?'<details class="avq-archive"'+(archiveOpen?' open':'')+'><summary>Frühere Tests</summary>'+archiveHtml+'</details>':'');
  root.querySelectorAll(".avq-pdf").forEach(b=>b.addEventListener("click",()=>{const r=history[Number(b.dataset.index)];if(r)onPdf(r)}));
 }
 function renderTime(root,data,{expanded=false,link=true}={}){
  const t=data.time||{},pct=t.percent,active=Number(t.activeSeconds||0)/60,goal=Number(t.requiredMinutes||0),weeks=t.weeks||[];
  root.innerHTML='<section class="avq"><h3>Meine Arbeitszeit · laufendes Quartal</h3><div class="avq-caption">'+esc(quarterLabel(data))+'</div><div class="avq-metrics">'+metric("Sollzeit",fmt(goal)+" Min.")+metric("Geübt",fmt(active)+" Min.")+metric("Erfüllung",pct==null?"—":fmt(pct)+" %")+metric("Aktuelle Zeitnote",grade(t.points),true)+'</div>'+
  (pct==null?'':'<div class="avq-bar" role="progressbar" aria-label="Erfüllung der Sollzeit" aria-valuenow="'+Math.max(0,Math.min(100,Number(pct)))+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+Math.max(0,Math.min(100,Number(pct)))+'%"></span></div>')+
  '<p class="avq-caption">'+esc(weeks.length+" Aufgabenwochen · "+date(t.startWeek)+" bis "+date(t.endWeek)+(t.configured?"":" · Zeitraum automatisch ab Quartalsbeginn."))+'</p><p class="avq-caption">Nur Wochen mit Aufgaben zählen. Mehrarbeit kann andere Wochen ausgleichen. Die laufende Woche und die Note sind vorläufig. Übungsfehler beeinflussen die Zeitnote nicht.</p>'+
  (weeks.length?'<details'+(expanded?' open':'')+'><summary>Einzelne Wochen anzeigen</summary><div class="avq-scroll"><table><thead><tr><th>Woche ab</th><th>Soll</th><th>Ist</th></tr></thead><tbody>'+weeks.map(w=>'<tr><td>'+esc(date(w.weekStart)+(w.current?" (aktuell)":""))+'</td><td>'+esc(fmt(w.requiredMinutes))+' Min.</td><td>'+esc(fmt(w.activeSeconds/60))+' Min.</td></tr>').join("")+'</tbody></table></div></details>':'<p>Für diesen Zeitraum sind noch keine Wochenaufgaben hinterlegt.</p>')+
  (link?'<p><a href="lernfortschritt.html">Ausführliche Wochenberichte öffnen</a></p>':'')+'</section>';
 }
 function archive(history,data){const current=new Set((data.tests||[]).map(t=>String(t.submissionId||"")));return (history||[]).filter(r=>!current.has(String(r.submissionId)))}
 return {load,renderSummary,summaryMessage,mountSummary,renderTests,renderTime,archive};
})();
