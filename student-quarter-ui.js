window.AvznaQuarterUI=(function createStudentQuarterUI(){
 const esc=s=>String(s??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 const fmt=x=>x==null?"—":new Intl.NumberFormat("de-DE",{maximumFractionDigits:2}).format(Number(x));
 const grades=["6","5−","5","5+","4−","4","4+","3−","3","3+","2−","2","2+","1−","1","1+"];
 const grade=x=>x==null?"—":fmt(x)+" OP · Note "+grades[Math.max(0,Math.min(15,Math.round(Number(x))))];
 const date=x=>x?String(x).slice(0,10).split("-").reverse().join("."):"—";
 const quarterLabel=d=>(d.courseName||"Kurs")+" · "+d.schoolYear+"/"+String(d.schoolYear+1).slice(-2)+" · Quartal "+d.quarter;
 const status={missing:"Nicht mitgeschrieben · Nachschreiben offen",zero:"Nicht mitgeschrieben · Note 6 (0 OP)",in_progress:"Begonnen · noch nicht abgegeben",not_enrolled:"Damals noch nicht im Kurs",open:"Noch offen"};
 const css=`.avq{margin:14px 0;padding:14px;border:1px solid #d59dc9;border-radius:14px;background:rgba(170,70,145,.055)}.avq h3{margin:0 0 8px;font-size:1.04rem}.avq .avq-caption{font-size:.83rem;opacity:.8;margin:8px 0}.avq-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px;margin:12px 0}.avq-metric{border:1px solid #c5a5c9;border-radius:10px;padding:10px}.avq-metric span{display:block;font-size:.8rem;opacity:.85}.avq-metric strong{display:block;margin-top:4px;font-size:1.05rem}.avq-metric.avq-total{border:2px solid #c54d9c}.avq details{border:1px solid #b49aaf;border-radius:10px;margin:8px 0;padding:10px}.avq summary{cursor:pointer;line-height:1.5}.avq summary strong{display:block}.avq button{margin:8px 0}.avq .avq-scroll{overflow:auto}.avq table{width:100%;border-collapse:collapse;font-size:.88rem}.avq td,.avq th{padding:7px;border-bottom:1px solid #b49aaf;text-align:left;white-space:nowrap}.avq .avq-bar{height:10px;border-radius:6px;border:1px solid #b49aaf;overflow:hidden}.avq .avq-bar span{height:100%;display:block;background:#c34d98}.avq-archive{margin:14px 0}.avq-archive>summary{cursor:pointer;font-weight:bold;padding:10px 0}`;
 const st=document.createElement("style");st.textContent=css;document.head.append(st);
 const metric=(label,value,total=false)=>'<div class="avq-metric'+(total?' avq-total':'')+'"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>';
 async function load(client){const {data,error}=await client.functions.invoke("student-quarter-report",{body:{}});if(error||data?.error)throw Error(data?.error||"Quartalsübersicht konnte nicht geladen werden.");return data}
 function renderTests(root,data,history,onPdf,archiveHtml){
  const g=data.grades||{},rows=data.tests||[],index=new Map((history||[]).map((r,i)=>[String(r.submissionId),i]));
  const openIds=new Set([...root.querySelectorAll("details[open][data-avq-test]")].map(x=>x.dataset.avqTest)),archiveOpen=root.querySelector(".avq-archive")?.open;
  const html='<section class="avq"><h3>Meine Testnoten · laufendes Quartal</h3><div class="avq-caption">'+esc(quarterLabel(data))+'</div><div class="avq-metrics">'+metric("Vokabeln",grade(g.vocab))+metric("Grammatik",grade(g.grammar))+metric("Gesamt – aktuell",grade(g.total),true)+'</div><p class="avq-caption">Vorläufiger Stand. Jeder bewertete Test zählt einmal. Fehlende Tests zählen nur bei ausdrücklich festgelegter Note 6.</p>'+
    (rows.length?rows.map(t=>{
     const done=t.status==="submitted",i=index.get(String(t.submissionId)),label=t.testType==="combined"?"Vokabeln und Grammatik":t.testType==="grammar"?"Grammatik":"Vokabeln";
     return '<details data-avq-test="'+esc(t.testId)+'"'+(openIds.has(String(t.testId))?' open':'')+'><summary><strong>'+esc(t.title||"Test")+(t.makeup?' · nachgeschrieben':'')+'</strong><span class="avq-caption">'+esc(date(t.testDate)+" · "+label)+'</span><div>'+esc(done?grade(t.points):status[t.status]||"Offen")+'</div></summary>'+
      (done?'<p>'+esc(fmt(t.rawPoints)+" / "+fmt(t.maxPoints)+" Testpunkte · "+fmt(t.percent)+" %")+'</p>'+(t.testType==="combined"?'<p>'+esc("Vokabeln: "+grade(t.vocab)+" · Grammatik: "+grade(t.grammar))+'</p>':'')+(i===undefined?'<p class="avq-caption">Korrektur momentan nicht verfügbar.</p>':'<button type="button" class="primary avq-pdf" data-index="'+i+'">Korrektur als PDF öffnen / speichern</button>'):'<p class="avq-caption">'+esc(status[t.status]||"Noch keine Bewertung.")+'</p>')+'</details>';
    }).join(""):'<p>Noch keine Tests in diesem Quartal.</p>')+'</section>';
  root.innerHTML=html+(archiveHtml?'<details class="avq-archive"'+(archiveOpen?' open':'')+'><summary>Frühere Tests</summary>'+archiveHtml+'</details>':'');
  root.querySelectorAll(".avq-pdf").forEach(b=>b.addEventListener("click",()=>{const r=history[Number(b.dataset.index)];if(r)onPdf(r)}));
 }
 function renderTime(root,data,{expanded=false,link=true}={}){
  const t=data.time||{},pct=t.percent,active=Number(t.activeSeconds||0)/60,goal=Number(t.requiredMinutes||0),weeks=t.weeks||[];
  root.innerHTML='<section class="avq"><h3>Meine Arbeitszeit · laufendes Quartal</h3><div class="avq-caption">'+esc(quarterLabel(data))+'</div><div class="avq-metrics">'+metric("Sollzeit",fmt(goal)+" Min.")+metric("Geübt",fmt(active)+" Min.")+metric("Erfüllung",pct==null?"—":fmt(pct)+" %")+metric("Aktuelle Zeitnote",grade(t.points),true)+'</div>'+
  (pct==null?'':'<div class="avq-bar" role="progressbar" aria-label="Erfüllung der Sollzeit" aria-valuenow="'+Math.max(0,Math.min(100,Number(pct)))+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+Math.max(0,Math.min(100,Number(pct)))+'%"></span></div>')+
  '<p class="avq-caption">'+esc(weeks.length+" Aufgabenwochen · "+date(t.startWeek)+" bis "+date(t.endWeek)+(t.configured?"":" · Zeitraum vorläufig (noch nicht von der Lehrkraft festgelegt)."))+'</p><p class="avq-caption">Nur Wochen mit Aufgaben zählen. Mehrarbeit kann andere Wochen ausgleichen. Die laufende Woche und die Note sind vorläufig. Übungsfehler beeinflussen die Zeitnote nicht.</p>'+
  (weeks.length?'<details'+(expanded?' open':'')+'><summary>Einzelne Wochen anzeigen</summary><div class="avq-scroll"><table><thead><tr><th>Woche ab</th><th>Soll</th><th>Ist</th></tr></thead><tbody>'+weeks.map(w=>'<tr><td>'+esc(date(w.weekStart)+(w.current?" (aktuell)":""))+'</td><td>'+esc(fmt(w.requiredMinutes))+' Min.</td><td>'+esc(fmt(w.activeSeconds/60))+' Min.</td></tr>').join("")+'</tbody></table></div></details>':'<p>Für diesen Zeitraum sind noch keine Wochenaufgaben hinterlegt.</p>')+
  (link?'<p><a href="lernfortschritt.html">Ausführliche Wochenberichte öffnen</a></p>':'')+'</section>';
 }
 function archive(history,data){const current=new Set((data.tests||[]).map(t=>String(t.submissionId||"")));return (history||[]).filter(r=>!current.has(String(r.submissionId)))}
 return {load,renderTests,renderTime,archive};
})();
