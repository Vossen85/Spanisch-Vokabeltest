function pointsForPercent(p){return [95,90,85,80,75,70,65,60,55,50,45,39,33,27,20].reduce((n,t)=>n+(p>=t?1:0),0)}

function summarizeTime(weeks,assigned){const valid=weeks.filter(w=>assigned.has(w.weekStart));const seconds=valid.reduce((s,w)=>s+Number(w.activeSeconds||0),0);const required=[...assigned.values()].reduce((s,w)=>s+Number(w.required_minutes||0)*60,0);const percent=required?Math.round(seconds/required*1000)/10:null;return {seconds,required,percent,points:percent===null?null:pointsForPercent(percent)}}

function schoolYear(date){const y=Number(String(date).slice(0,4));return Number(String(date).slice(5,7))>=8?y:y-1}

function average(values){return values.length?values.reduce((a,b)=>a+b,0)/values.length:null}

function combinedPoints(questions,answers){const byId=new Map(answers.map(a=>[String(a.question_id),Number(a.teacher_points??a.auto_points??0)]));const totals={vocab:[0,0],grammar:[0,0]};for(const q of questions){const k=q.question_meta?.kind==="vocab"?"vocab":"grammar";totals[k][0]+=byId.get(String(q.id))||0;totals[k][1]+=k==="vocab"?1:Math.max(1,q.accepted_answers_snapshot?.length||0)}return Object.fromEntries(Object.entries(totals).map(([k,[p,m]])=>[k,m?pointsForPercent(p/m*100):null]))}

function renderMakeupQueue({host,groups,edge,esc,fmtDate,today,reload}){
 const wrap=document.createElement("section");wrap.className="qmakeup";
 const st=document.createElement("style");st.textContent=".qmakeup{margin-top:24px}.qmakeup .qopen label{display:block;font-weight:normal}.qmakeup .qopen input[type=checkbox]{width:auto;margin:0 6px 0 0}.qmakeup .qtopics{max-height:240px;overflow:auto;padding:8px}.qmakeup .qtopics label{margin:4px 0}.qmakeup .qstage{text-align:center;border:2px solid #d7459a;border-radius:14px;padding:15px;margin-top:12px}.qmakeup .qstage h3{margin:6px 0;font-size:24px}.qmakeup .qcode{display:flex;justify-content:center;margin:15px auto}.qmakeup .qstage .qactions{justify-content:center}.qmakeup .qsmallbutton{padding:5px 8px;font-size:12px;margin:3px}.qmakeup .qstatus{color:#8e285e}.qmakeup .qstage:fullscreen{background:#fff;overflow:auto;padding:25px;display:flex;flex-direction:column;justify-content:center}.qmakeup input[type=date]{max-width:220px}";
 wrap.append(st);host.append(wrap);
 const body=document.createElement("div");wrap.append(body);
 if(!groups.length){body.innerHTML='<p class="qnote">Keine offenen Nachschreibetests bei vergangenen Tests erkannt.</p>';return}
 body.innerHTML='<h3>Nachschreibetermin organisieren</h3><p class="qnote">Wähle die Tests. Die App fasst alle zugehörigen Schüler automatisch zusammen. Pro Test wird ein gemeinsamer QR-Code erstellt.</p><label>Termin <input type="date" class="qmdate" value="'+today()+'"></label><div class="qmgroups"></div><div class="qactions"><button type="button" class="primary qmprepare">Nachschreibetermin vorbereiten</button></div><div class="qstatus qmstatus" role="status"></div><div class="qmplan"></div><div class="qmstage"></div>';
 const find=s=>body.querySelector(s),status=find(".qmstatus"),plan=find(".qmplan"),stage=find(".qmstage"),date=find(".qmdate"),groupList=find(".qmgroups");
 let queue=[],position=0,busy=false;
 const msg=e=>String(e?.message||e||"Unbekannter Fehler");
 const name=t=>t.title||"Test";
 const kind=t=>t.test_type==="grammar"?"Grammatik":t.test_type==="combined"?"Gemischt":"Vokabeln";
 groupList.innerHTML=groups.map(g=>'<div class="qopen"><label><input class="qmchoose" type="checkbox" value="'+esc(g.test.id)+'" checked><strong>'+esc(name(g.test))+' · '+kind(g.test)+'</strong> · '+g.test.duration_minutes+' Min.</label><div class="qnote">Offen: '+(g.missing.map(s=>esc(s.number)).join(", ")||"—")+(g.active?' · Vorbereitete oder offene Version vorhanden':'')+'</div>'+(g.missing.length?'<details><summary>Fehlende Abgaben / Note 6 festlegen</summary>'+g.missing.map(s=>'<div>Schüler '+esc(s.number)+' <button type="button" class="secondary qsmallbutton qmzero" data-test="'+esc(g.test.id)+'" data-student="'+esc(s.id)+'" data-zero="'+(s.zero?"1":"0")+'">'+(s.zero?"6 zurücknehmen":"Mit 6 bewerten")+'</button></div>').join("")+'</details>':'')+'</div>').join("");
 groupList.querySelectorAll(".qmzero").forEach(btn=>btn.addEventListener("click",async()=>{if(busy)return;const undo=btn.dataset.zero==="1";if(!undo&&!confirm("Diese fehlende Leistung mit 0 Oberstufenpunkten bewerten? Nur bei entsprechender schulrechtlicher Grundlage. Ein späterer Nachschreibetest ersetzt die Bewertung."))return;btn.disabled=true;try{await edge("makeup-tests",{action:undo?"unmark_zero":"mark_zero",originalId:btn.dataset.test,studentId:btn.dataset.student});reload()}catch(e){status.textContent=msg(e);btn.disabled=false}}));
 function setBusy(v){busy=v;body.querySelectorAll(".qmprepare,.qmcreate,.qmstart,.qmclose,.qmnext,.qmprev,.qmrefresh").forEach(b=>b.disabled=v)}
 find(".qmprepare").addEventListener("click",async()=>{
  if(busy)return;const chosen=[...groupList.querySelectorAll(".qmchoose:checked")].map(x=>x.value);
  if(!chosen.length||!date.value){status.textContent="Bitte Termin und mindestens einen Test auswählen.";return}
  setBusy(true);plan.innerHTML="";stage.innerHTML="";queue=[];status.textContent="Nachschreibetermin wird vorbereitet …";
  try{
   for(const id of chosen){try{const d=await edge("makeup-tests",{action:"prepare",originalId:id});const active=d.variants.find(v=>v.status==="draft"||v.status==="open");if(active||d.eligible.length)queue.push({id,d,version:active||null,error:null});else status.textContent+="\n"+(d.original.title||"Test")+": keine berechtigten Schüler mehr."}catch(e){const g=groups.find(g=>g.test.id===id);queue.push({id,d:{original:{title:name(g.test)}},version:null,error:msg(e)})}}
   if(!queue.length){status.textContent="Es gibt keine offenen Nachschreibetests.";return}
   plan.innerHTML='<h3>Zusammenstellung · '+fmtDate(date.value)+'</h3>'+queue.map((x,i)=>{
    if(x.error)return '<div class="qopen"><strong>'+esc(x.d.original.title)+'</strong><p class="qstatus">'+esc(x.error)+'</p></div>';
    const d=x.d,topicIds=new Set(d.originalTopics||[]);
    return '<div class="qopen" data-queue="'+i+'"><strong>'+esc(d.original.title||"Test")+'</strong> · '+d.original.durationMinutes+' Minuten<br><span class="qnote">Schüler: '+(x.version?x.version.students.map(s=>esc(s.number)).join(", "):d.eligible.map(s=>esc(s.number)).join(", "))+'</span>'+
    (x.version?'<p class="qnote">Vorhandene Version wird verwendet.</p>':(d.original.legacyConfig?'<p class="qnote">Älterer Test: Lernbereiche werden aus den gespeicherten Ordnern bzw. Grammatikaufgaben rekonstruiert.</p>':'')+
    (d.grammarCount?'<details><summary>Grammatikthemen ändern ('+d.grammarCount+' Aufgaben)</summary><div class="qtopics">'+d.topics.map(t=>'<label><input type="checkbox" class="qmtopic" value="'+esc(t.id)+'" '+(topicIds.has(t.id)?"checked":"")+'>'+esc(t.group+" – "+t.title)+'</label>').join("")+'</div></details>':''))+
    '<div class="qmitemstatus qnote"></div></div>';
   }).join("")+'<div class="qactions"><button type="button" class="primary qmcreate">Nachschreibeversionen erstellen / übernehmen</button></div>';
   status.textContent="Die ursprünglichen Lernbereiche und Testdauer bleiben erhalten; die Aufgaben werden neu zusammengestellt.";
   find(".qmcreate").addEventListener("click",createAll);
  }catch(e){status.textContent=msg(e)}finally{setBusy(false)}
 });
 async function createAll(){
  if(busy)return;setBusy(true);status.textContent="Testversionen werden erstellt …";
  try{
   for(let i=0;i<queue.length;i++){
    const x=queue[i];if(x.version||x.error)continue;
    const card=plan.querySelector('[data-queue="'+i+'"]'),note=card?.querySelector(".qmitemstatus");
    try{
     const topics=[...card.querySelectorAll(".qmtopic:checked")].map(t=>t.value);
     const d=await edge("makeup-tests",{action:"create",originalId:x.id,makeupDate:date.value,studentIds:x.d.eligible.map(s=>s.id),...(x.d.grammarCount?{grammarTopicIds:topics}:{})});
     x.version={id:d.testId,public_code:d.publicCode,status:"draft",students:x.d.eligible.map(s=>({number:s.number,status:"not_started"})),makeup_date:date.value};
     if(note)note.textContent="Erstellt: "+d.studentCount+" Schüler · "+(d.vocabCount?d.vocabOverlap+" wiederholte von "+d.vocabCount+" Vokabeln · ":"")+(d.grammarCount?d.grammarOverlap+" wiederholte von "+d.grammarCount+" Grammatikaufgaben":"");
    }catch(e){if(note)note.textContent=msg(e);x.createError=msg(e)}
   }
   if(!queue.some(x=>x.version)){status.textContent="Es konnte keine neue Version erstellt werden. Beachte die Hinweise bei den Tests.";return}
   status.textContent=queue.some(x=>!x.version)?"Einige Tests konnten nicht vorbereitet werden. Die erfolgreichen Versionen sind bereit.":"Alle Nachschreibeversionen sind vorbereitet.";
   position=queue.findIndex(x=>x.version);renderStage();
  }finally{setBusy(false)}
 }
 async function refreshVersion(x){const d=await edge("makeup-tests",{action:"prepare",originalId:x.id});x.d=d;const v=d.variants.find(v=>v.id===x.version.id);if(!v)throw Error("Nachschreibeversion nicht mehr vorhanden.");x.version=v}
 function renderStage(){
  const x=queue[position];if(!x?.version){stage.innerHTML="";return}
  const v=x.version,open=v.status==="open",closed=v.status==="closed",url=new URL(x.d.original.testType==="vocab"?"test.html":"grammatik-test.html",window.location.href);url.searchParams.set("code",v.public_code);
  const completed=v.students.filter(s=>s.status==="submitted").length;
  const before=queue.slice(0,position).some(x=>x.version),after=queue.slice(position+1).some(x=>x.version);
  stage.innerHTML='<div class="qstage"><p class="qnote">Nachschreibetermin · Test '+(queue.slice(0,position+1).filter(x=>x.version).length)+' von '+queue.filter(x=>x.version).length+'</p><h3>'+esc(x.d.original.title||"Test")+'</h3><p><strong>'+x.d.original.durationMinutes+' Minuten</strong> · '+(closed?"Beendet":open?"Freigegeben":"Noch nicht freigegeben")+'</p><p>Schülernummern: <strong>'+v.students.map(s=>esc(s.number)).join(", ")+'</strong></p><div class="qcode"></div>'+(open?'<p class="qnote">Alle eingeteilten Schüler scannen denselben Code und melden sich mit ihrem eigenen Konto an.</p><p><a target="_blank" rel="noopener" href="'+esc(url.href)+'">Testlink öffnen</a></p>':'')+'<div class="qnote">'+completed+' / '+v.students.length+' abgegeben · '+v.students.map(s=>esc(s.number)+": "+(s.status==="submitted"?"abgegeben":s.status==="in_progress"?"begonnen":"offen")).join(" · ")+'</div><div class="qactions">'+(!closed&&!open?'<button class="primary qmstart" type="button">Test freigeben</button>':'')+(open?'<button class="secondary qmclose" type="button">Test beenden</button>':'')+'<button class="secondary qmrefresh" type="button">Status aktualisieren</button><button type="button" class="secondary qmfull">Vollbild</button>'+(before?'<button type="button" class="secondary qmprev">Vorheriger Test</button>':'')+(after?'<button type="button" class="primary qmnext">Nächster Test</button>':'')+'</div><div class="qstatus qmstagestatus" role="status"></div></div>';
  if(open){const QR=window.QRCode;if(QR)new QR(stage.querySelector(".qcode"),{text:url.href,width:240,height:240,correctLevel:QR.CorrectLevel.M});else stage.querySelector(".qcode").textContent=url.href}
  const stageStatus=stage.querySelector(".qmstagestatus");
  const button=(selector,fn)=>stage.querySelector(selector)?.addEventListener("click",async()=>{if(busy)return;setBusy(true);try{await fn()}catch(e){stageStatus.textContent=msg(e)}finally{setBusy(false)}});
  button(".qmstart",async()=>{await edge("makeup-tests",{action:"open",testId:v.id});await refreshVersion(x);renderStage()});
  button(".qmclose",async()=>{if(v.students.some(s=>s.status==="in_progress")&&!confirm("Einige Schüler haben noch nicht abgegeben. Den QR-Code trotzdem schließen? Begonnene Tests laufen bis zur eigenen Frist weiter."))return;await edge("makeup-tests",{action:"close",testId:v.id});await refreshVersion(x);renderStage()});
  button(".qmrefresh",async()=>{await refreshVersion(x);renderStage()});
  async function move(delta){if(v.status==="open"){await refreshVersion(x);if(x.version.students.some(s=>s.status==="in_progress")&&!confirm("Einige Schüler haben noch nicht abgegeben. Trotzdem zum nächsten Test wechseln?"))return;await edge("makeup-tests",{action:"close",testId:v.id});await refreshVersion(x)}do{position+=delta}while(!queue[position]?.version);await refreshVersion(queue[position]);renderStage()}
  button(".qmnext",()=>move(1));button(".qmprev",()=>move(-1));
  stage.querySelector(".qmfull")?.addEventListener("click",()=>{const el=stage.querySelector(".qstage");if(document.fullscreenElement)document.exitFullscreen?.();else el.requestFullscreen?.()});
 }
}

export function installQuarterReports({supabase,esc,fmtDate,weekMonday,localMonday,edgeErrorMessage}){
 const $=id=>document.getElementById(id);
 const fmt=v=>v===null||v===undefined?"—":new Intl.NumberFormat("de-DE",{maximumFractionDigits:2}).format(v);
 const grades=["6","5−","5","5+","4−","4","4+","3−","3","3+","2−","2","2+","1−","1","1+"];
 const fmtAvg=x=>x===null?"—":fmt(x)+" ("+grades[Math.max(0,Math.min(15,Math.round(x)))]+")";
 const today=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const defaultQuarter=()=>{const m=Number(today().slice(5,7));return m>=8&&m<=10?1:m>=11||m===1?2:m<=4?3:4};
 const availableQuarters=y=>Number(y)===2026?[2,3,4]:[1,2,3,4];
 const typeName=t=>t.test_type==="grammar"?"Grammatik":t.test_type==="combined"?"Gemischt":"Vokabeln";
 const errorText=e=>String(e?.message||e||"Unbekannter Fehler");
 async function edge(name,body){const {data,error}=await supabase.functions.invoke(name,{body});if(error||data?.error)throw Error(await edgeErrorMessage(error,data,"Daten konnten nicht geladen werden."));return data}
 async function paged(make){let rows=[];for(let i=0;;i+=500){const {data,error}=await make().range(i,i+499);if(error)throw error;rows.push(...(data||[]));if(!data||data.length<500)return rows}}
 async function batches(ids,make){const out=[];for(let i=0;i<ids.length;i+=75)out.push(...await paged(()=>make(ids.slice(i,i+75))));return out}
 const css=`.qreport{margin:18px 0;border:1px solid #e3c9df;border-radius:15px;padding:14px;background:#fff;color:#20202a}.qreport summary{font-weight:750;color:#a52a75;cursor:pointer;font-size:18px}.qreport .qfilters{display:flex;gap:12px;flex-wrap:wrap;align-items:end;margin:12px 0}.qreport .qfilters label{flex:1;min-width:110px}.qreport input,.qreport select{width:100%;margin-top:4px}.qreport .qtable{overflow:auto;max-width:100%;margin-top:10px}.qreport table{border-collapse:collapse;width:100%;font-size:13px}.qreport th,.qreport td{padding:7px;border:1px solid #ddd;text-align:center;white-space:nowrap}.qreport th:first-child,.qreport td:first-child{text-align:left}.qreport .qv{background:#fce7f3}.qreport .qg{background:#e0edff}.qreport .qtotal{background:#e7f5e9;font-weight:bold}.qreport .qmiss{color:#a52a25}.qreport .qstatus{font-size:13px;margin:10px 0;white-space:pre-wrap}.qreport .qactions{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.qreport .qnote{font-size:12px;color:#555}.qreport .qopen{border:1px solid #dedde4;border-radius:10px;padding:10px;margin:8px 0}`;
 const st=document.createElement("style");st.textContent=css;document.head.append(st);
 const node=(el,cls)=>el.querySelector(cls);
 function printReport(title,content){const w=window.open("","_blank");if(!w){alert("Bitte Pop-ups für die PDF-Ausgabe erlauben.");return}w.document.open();w.document.write('<!doctype html><html lang="de"><head><meta charset="utf-8"><title>'+esc(title)+'</title><style>@page{size:A4 landscape;margin:10mm}body{font-family:Arial,sans-serif;color:#20202a;font-size:10pt}h1{font-size:18pt;margin:0 0 8px}table{width:100%;border-collapse:collapse;table-layout:auto;font-size:8pt}th,td{border:1px solid #aaa;padding:4px;text-align:center;overflow-wrap:anywhere}th:first-child,td:first-child{text-align:left}thead{display:table-header-group}tr{break-inside:avoid}.qv{background:#fce7f3}.qg{background:#e0edff}.qtotal{background:#e7f5e9;font-weight:bold}.qmiss{color:#a52a25}.qnote{font-size:8pt}button{margin:12px 0;padding:8px}@media print{button{display:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><h1>'+esc(title)+'</h1>'+content+'<button onclick="window.print()">Drucken / als PDF speichern</button></body></html>');w.document.close();w.focus()}
 function makePanel(target,mode,fixed=null){
  const root=document.createElement("details");root.className="qreport";
  root.innerHTML='<summary>'+ (mode==="time"?"Quartalsordner – Arbeitszeit":"Quartalsordner – Testnoten")+'</summary><div class="qfilters"><label>Kurs<select class="qc"><option value="">Kurse laden …</option></select></label><label>Schuljahr (Beginn)<input class="qy" type="number" min="2026" max="2100" value="'+schoolYear(today())+'"></label><label>Quartal<select class="qq">'+availableQuarters(schoolYear(today())).map(q=>'<option value="'+q+'" '+(q===defaultQuarter()?'selected':'')+'>Quartal '+q+'</option>').join("")+'</select></label></div>'+
  (mode==="time"?'<div class="qfilters"><label>Erste Aufgabenwoche (Montag)<input class="qstart" type="date"></label><label>Letzte Aufgabenwoche (Montag)<input class="qend" type="date"></label></div><p class="qnote">Lege die Grenzen einmal pro Quartal fest. Alle bisher begonnenen Wochen mit einer Wochenaufgabe werden automatisch berücksichtigt.</p>':'<p class="qnote">Die bereits beim Erstellen gespeicherte Quartalsnummer bestimmt den Ordner. Schuljahr: 1. August bis 31. Juli.</p><div class="qfilters"><label>Gesamtnote<select class="qweight"><option value="tests">Alle Tests gleich gewichten</option><option value="parts">Vokabeln und Grammatik gewichten</option></select></label><label class="qweightlabel" hidden>Vokabelanteil in %<input class="qvweight" type="number" min="0" max="100" value="50"></label></div>')+
  '<div class="qactions">'+(mode==="time"?'<button type="button" class="secondary qsave">Quartalsordner speichern</button>':'')+'<button type="button" class="primary qload">Auswertung anzeigen</button><button type="button" class="secondary qprint" disabled>PDF / Drucken</button></div><div class="qstatus" role="status"></div><div class="qresult"></div>';
  if(fixed){root.querySelector(".qfilters").hidden=true;root.querySelector(".qfilters").style.display="none";const hint=root.querySelector(".qnote");if(hint)hint.textContent="Diese Übersicht umfasst automatisch alle Tests in diesem Quartalsordner.";target.prepend(root);}else target.before(root);
  let rosterData=null,print=null,version=0,loaded=false,accountId=null;
  const sel=node(root,".qc"),year=node(root,".qy"),quarter=node(root,".qq"),status=node(root,".qstatus"),result=node(root,".qresult"),printBtn=node(root,".qprint"),loadBtn=node(root,".qload");
  const key=()=>fixed?({course_id:fixed.course_id,school_year:Number(fixed.school_year),quarter_number:Number(fixed.quarter_number)}):({course_id:sel.value,school_year:Number(year.value),quarter_number:Number(quarter.value)});
  const courseName=()=>fixed?.courseName||rosterData?.courses?.find(c=>c.id===sel.value)?.name||"Kurs";
  const label=()=>{const k=key();return courseName()+" · "+k.school_year+"/"+String(k.school_year+1).slice(-2)+" · Quartal "+k.quarter_number};
  function clear(){version++;result.innerHTML="";print=null;printBtn.disabled=true;status.textContent=""}
  function validKey(){const k=key();if(!k.course_id||!Number.isInteger(k.school_year)||k.school_year<2026||k.school_year>2100||!availableQuarters(k.school_year).includes(k.quarter_number))throw Error("Bitte Kurs und gültiges Schuljahr wählen.");return k}
  async function loadPeriod(){if(mode!=="time"||!sel.value)return;const v=version,k=validKey();const {data,error}=await supabase.from("teacher_quarter_periods").select("start_week,end_week").match(k).maybeSingle();if(v!==version)return;if(error)throw error;node(root,".qstart").value=data?.start_week||"";node(root,".qend").value=data?.end_week||"";if(!data)status.textContent="Für diesen Quartalsordner bitte einmal die erste und letzte Aufgabenwoche festlegen."}
  async function refreshPeriod(){clear();try{await loadPeriod()}catch(e){status.textContent=errorText(e)}}
  async function init(){if(loaded)return;const v=version;status.textContent="Kurse werden geladen …";try{const data=await edge("teacher-courses",{action:"list"});if(v!==version)return;rosterData=data;sel.innerHTML=(rosterData.courses||[]).map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+(c.active===false?" (Archiv)":"")+'</option>').join("")||'<option value="">Keine Kurse</option>';loaded=true;await refreshPeriod()}catch(e){status.textContent=errorText(e)}}
  if(fixed){root.addEventListener("toggle",()=>{if(root.open&&!loaded){loaded=true;loadBtn.click()}})}else{
  root.addEventListener("toggle",()=>{if(root.open)init()});
  for(const field of [sel,quarter])field.addEventListener("change",refreshPeriod);
  year.addEventListener("change",()=>{const prev=Number(quarter.value),qs=availableQuarters(year.value);quarter.innerHTML=qs.map(q=>'<option value="'+q+'">Quartal '+q+'</option>').join("");quarter.value=String(qs.includes(prev)?prev:qs[0]);refreshPeriod()});
  supabase.auth.onAuthStateChange((_event,session)=>{const uid=session?.user?.id||null;if(uid!==accountId){accountId=uid;loaded=false;rosterData=null;clear();root.open=false;sel.innerHTML='<option value="">Kurse laden …</option>';if(mode==="time"){node(root,".qstart").value="";node(root,".qend").value=""}}});
  }
  if(mode==="tests"){node(root,".qweight").addEventListener("change",()=>{clear();node(root,".qweightlabel").hidden=node(root,".qweight").value!=="parts"});node(root,".qvweight").addEventListener("input",clear)}
  function range(){const start=node(root,".qstart").value,end=node(root,".qend").value;if(!start||!end||weekMonday(start)!==start||weekMonday(end)!==end||start>end)throw Error("Bitte zwei Montage in der richtigen Reihenfolge wählen.");if((Date.parse(end)-Date.parse(start))/86400000>357)throw Error("Der Zeitraum darf höchstens 52 Wochen umfassen.");return {start_week:start,end_week:end}}
  if(mode==="time"){
   for(const cls of [".qstart",".qend"])node(root,cls).addEventListener("change",clear);
   node(root,".qsave").addEventListener("click",async()=>{try{const k=validKey(),r=range();const {data:u,error:ue}=await supabase.auth.getUser();if(ue||!u?.user)throw Error("Bitte erneut anmelden.");const {data:other,error:oe}=await supabase.from("teacher_quarter_periods").select("quarter_number,school_year,start_week,end_week").eq("course_id",k.course_id);if(oe)throw oe;if((other||[]).some(x=>(x.quarter_number!==k.quarter_number||x.school_year!==k.school_year)&&x.start_week<=r.end_week&&x.end_week>=r.start_week))throw Error("Der Zeitraum überschneidet sich mit einem anderen Quartalsordner.");const {error}=await supabase.from("teacher_quarter_periods").upsert({...k,...r,owner_id:u.user.id,updated_at:new Date().toISOString()},{onConflict:"owner_id,course_id,school_year,quarter_number"});if(error)throw error;status.textContent="Quartalsordner gespeichert."}catch(e){status.textContent=errorText(e)}});
  }
  async function timeReport(){
   const k=validKey(),r=range(),last=r.end_week<localMonday()?r.end_week:localMonday();
   if(last<r.start_week)throw Error("Dieses Quartal liegt noch in der Zukunft.");
   const [a,d]=await Promise.all([edge("learning-activity",{action:"list_assignments"}),edge("learning-activity",{action:"report_range",courseId:k.course_id,startWeek:r.start_week,endWeek:last})]);
   const assigned=new Map((a.assignments||[]).filter(w=>w.course_id===k.course_id&&w.week_start>=r.start_week&&w.week_start<=last).map(w=>[w.week_start,w]));
   const total=[...assigned.values()].reduce((s,w)=>s+Number(w.required_minutes||0),0);
   if(!assigned.size)return {html:'<p>Für diesen Zeitraum sind keine Wochenaufgaben hinterlegt.</p>',printable:false};
   const rows=(d.students||[]).map(st=>{const x=summarizeTime(st.weeks||[],assigned);return '<tr><td>Schüler '+esc(st.studentNumber)+'</td><td>'+fmt(x.required/60)+'</td><td>'+fmt(x.seconds/60)+'</td><td>'+fmt(x.percent)+(x.percent===null?"":" %")+'</td><td class="qtotal">'+fmt(x.points)+'</td><td class="qtotal">'+(x.points===null?"—":grades[x.points])+'</td></tr>'}).join("");
   const note='<p class="qnote">'+assigned.size+' Aufgabenwochen · '+fmt(total)+' Sollminuten · '+fmtDate(r.start_week)+' bis '+fmtDate(last)+'. '+(assigned.has(localMonday())?'Aktuelle Woche enthalten: Stand vorläufig. ':'')+'Nur Wochen mit Aufgaben, Gesamt-Istzeit / Gesamt-Sollzeit. Mehrarbeit kann andere Wochen ausgleichen; Prozentwerte über 100 sind sichtbar, maximal 15 OP. Nur aktive Kurskonten und erfasste Lernzeit.</p>';
   const html=note+'<div class="qtable"><table><thead><tr><th>Schüler</th><th>Soll (Min.)</th><th>Ist (Min.)</th><th>Erfüllung</th><th>OP</th><th>Note</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
   return {html,printable:true};
  }
  async function testsReport(){
   const k=validKey(),from=k.school_year+"-08-01",to=(k.school_year+1)+"-08-01";
   const weightMode=node(root,".qweight").value,weight=Number(node(root,".qvweight").value);if(weightMode==="parts"&&(!Number.isFinite(weight)||weight<0||weight>100))throw Error("Bitte eine Gewichtung von 0 bis 100 Prozent angeben.");
   const tests=await paged(()=>supabase.from("tests").select("id,title,test_date,test_type,status,question_count,duration_minutes,created_at").is("makeup_of",null).eq("course_id",k.course_id).eq("quarter_number",k.quarter_number).gte("test_date",from).lt("test_date",to).order("test_date").order("created_at").order("id"));
   const usable=tests.filter(t=>t.status!=="draft");
   if(!usable.length)return {html:"<p>Noch keine Tests in diesem Quartalsordner.</p>",printable:false};
   const fresh=await edge("teacher-courses",{action:"list"});
   const students=(fresh.students||[]).filter(s=>s.course_id===k.course_id).sort((a,b)=>Number(a.student_number)-Number(b.student_number));
   const variants=await batches(usable.map(t=>t.id),ids=>supabase.from("tests").select("id,makeup_of,makeup_date,status,title,test_type").in("makeup_of",ids).order("id"));
   const allTests=[...usable,...variants];const testMap=new Map(allTests.map(t=>[t.id,t]));
   const absence=await batches(usable.map(t=>t.id),ids=>supabase.from("test_absence_grades").select("test_id,student_user_id").in("test_id",ids).order("test_id").order("student_user_id"));
   const marked=new Set(absence.map(a=>a.test_id+"::"+a.student_user_id));
   const subs=await batches(allTests.map(t=>t.id),ids=>supabase.from("submissions").select("id,test_id,student_code,student_user_id,status,upper_school_points,grade_text").in("test_id",ids).order("id"));
   const combined=allTests.filter(t=>t.test_type==="combined");
   const questions=await batches(combined.map(t=>t.id),ids=>supabase.from("test_questions").select("id,test_id,question_meta,accepted_answers_snapshot").in("test_id",ids).order("id"));
   const combinedIds=new Set(combined.map(t=>t.id));
   const answers=await batches(subs.filter(s=>combinedIds.has(s.test_id)&&s.status==="submitted").map(s=>s.id),ids=>supabase.from("answers").select("id,submission_id,question_id,auto_points,teacher_points").in("submission_id",ids).order("id"));
   const index=(rows,key)=>{const m=new Map();for(const r of rows){const v=m.get(r[key])||[];v.push(r);m.set(r[key],v)}return m};
   const byTest=index(subs.map(s=>({...s,root_test_id:testMap.get(s.test_id)?.makeup_of||s.test_id})),"root_test_id"),qByTest=index(questions,"test_id"),aBySub=index(answers,"submission_id");
   const missing=new Map(usable.map(t=>[t.id,[]]));
   const rows=students.map(st=>{
    const v=[],g=[],all=[];
    const cells=usable.map(t=>{
     const list=(byTest.get(t.id)||[]).filter(x=>x.student_user_id===st.user_id||(!x.student_user_id&&String(x.student_code)===String(st.student_number)));const s=list.find(x=>x.status==="submitted")||list[0];
     if(s?.status!=="submitted"){
      const past=t.status==="closed"||t.test_date<today();const joined=st.created_at?.slice(0,10)||"";
      const eligible=!joined||joined<=t.test_date;
      const zero=marked.has(t.id+"::"+st.user_id);
      if(past&&eligible&&!s)missing.get(t.id).push({id:st.user_id,number:st.student_number,zero});
      if(past&&eligible&&!s&&zero){all.push(0);if(t.test_type!=="grammar")v.push(0);if(t.test_type!=="vocab")g.push(0);}
      const msg=s?"Begonnen":!eligible?"Nicht im Kurs":past?(zero?"Fehlt · 0 OP":"Fehlt"):"Offen";
      return '<td class="qmiss"'+(t.test_type==="combined"?' colspan="2"':'')+'>'+msg+'</td>';
     }
     const op=s.upper_school_points===null?null:Number(s.upper_school_points),suffix=testMap.get(s.test_id)?.makeup_of?"*":"";
     if(op!==null)all.push(op);
     if(t.test_type==="combined"){const p=combinedPoints(qByTest.get(s.test_id)||[],aBySub.get(s.id)||[]);if(p.vocab!==null)v.push(p.vocab);if(p.grammar!==null)g.push(p.grammar);return '<td class="qv">'+fmt(p.vocab)+suffix+'</td><td class="qg">'+fmt(p.grammar)+suffix+'</td>'}
     if(op!==null)(t.test_type==="grammar"?g:v).push(op);
     return '<td class="'+(t.test_type==="grammar"?"qg":"qv")+'">'+fmt(op)+suffix+'</td>';
    }).join("");
    const av=average(v),ag=average(g),total=weightMode==='parts'?(av===null?ag:ag===null?av:(av*weight+ag*(100-weight))/100):average(all);
    return '<tr><td>Schüler '+esc(st.student_number)+'</td>'+cells+'<td class="qv">'+fmtAvg(av)+'</td><td class="qg">'+fmtAvg(ag)+'</td><td class="qtotal">'+fmtAvg(total)+'</td></tr>';
   }).join("");
   const heads=usable.map(t=>'<th colspan="'+(t.test_type==="combined"?2:1)+'">'+esc(t.title||typeName(t))+'<br>'+fmtDate(t.test_date)+'</th>').join("");
   const subheads=usable.map(t=>t.test_type==="combined"?'<th class="qv">Vok.</th><th class="qg">Gram.</th>':'<th class="'+(t.test_type==="grammar"?"qg":"qv")+'">'+typeName(t)+'</th>').join("");
   const note='<p class="qnote">Alle Werte in Oberstufenpunkten. Ø Vokabeln und Ø Grammatik aus den jeweiligen Teilnoten; Ø gesamt: '+(weightMode==="parts"?weight+" % Vokabeln / "+(100-weight)+" % Grammatik (sofern beide vorliegen)":"aus den gespeicherten Testnoten, jeder Test zählt einmal")+'. Ø-Noten in Klammern beruhen auf gerundeten Oberstufenpunkten. * = Nachschreibetest in der ursprünglichen Testspalte. Fehlende Tests zählen nur bei ausdrücklich festgelegter Note 6 als 0 OP; spätere Abgaben ersetzen diese Bewertung. Aktive Kurskonten; ältere Abgaben ohne Konto-ID werden nach Schülernummer zugeordnet.</p>';
   const table='<div class="qtable"><table><thead><tr><th rowspan="2">Schüler</th>'+heads+'<th rowspan="2" class="qv">Ø Vok.</th><th rowspan="2" class="qg">Ø Gram.</th><th rowspan="2" class="qtotal">Ø Gesamt</th></tr><tr>'+subheads+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
   const queue=usable.map(t=>({test:t,missing:missing.get(t.id),active:variants.some(v=>v.makeup_of===t.id&&["open","draft"].includes(v.status))})).filter(g=>g.missing.length||g.active);
   return {html:note+table,queue,printHtml:note+table,printable:true};
  }
  loadBtn.addEventListener("click",async()=>{clear();const v=version;loadBtn.disabled=true;status.textContent="Auswertung wird geladen …";try{const out=await(mode==="time"?timeReport():testsReport());if(v!==version)return;result.innerHTML=out.html;if(out.queue)renderMakeupQueue({host:result,groups:out.queue,edge,esc,fmtDate,today,reload:()=>loadBtn.click()});status.textContent=label();if(out.printable){print={title:"AVANZA – "+(mode==="time"?"Arbeitszeit":"Testnoten")+" · "+label(),html:out.printHtml||out.html};printBtn.disabled=false}}catch(e){if(v===version)status.textContent=errorText(e)}finally{loadBtn.disabled=false}});
  printBtn.addEventListener("click",()=>{if(print)printReport(print.title,print.html)});
 }
 for(const [id,mode] of [["learningReports","time"],["studentsList","tests"]]){const target=$(id);if(target)makePanel(target,mode)}
 return {attachTestQuarterReport:(target,context)=>makePanel(target,"tests",context)};
}
