function pointsForPercent(p){return [95,90,85,80,75,70,65,60,55,50,45,39,33,27,20].reduce((n,t)=>n+(p>=t?1:0),0)}

function summarizeTime(weeks,assigned){const valid=weeks.filter(w=>assigned.has(w.weekStart));const seconds=valid.reduce((s,w)=>s+Number(w.activeSeconds||0),0);const required=[...assigned.values()].reduce((s,w)=>s+Number(w.required_minutes||0)*60,0);const percent=required?Math.round(seconds/required*1000)/10:null;return {seconds,required,percent,points:percent===null?null:pointsForPercent(percent)}}


const FIRST_ACTIVITY_WEEK="2026-11-02";
function addIsoDays(date,days){const d=new Date(date+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)}
function isoMonday(date){return addIsoDays(date,-((new Date(date+"T12:00:00Z").getUTCDay()+6)%7))}
function calendarQuarterStart(year,quarter){return quarter===1?year+"-08-01":quarter===2?year+"-11-01":quarter===3?(year+1)+"-02-01":(year+1)+"-05-01"}
// The week containing a quarter's start belongs to that quarter, as in the student report.
// The previous quarter ends one week earlier; no week is counted twice.
export function automaticTimePeriod(year,quarter,date){
 const start=calendarQuarterStart(year,quarter),next=quarter===4?calendarQuarterStart(year+1,1):calendarQuarterStart(year,quarter+1);
 const first=isoMonday(start),startWeek=first<FIRST_ACTIVITY_WEEK?FIRST_ACTIVITY_WEEK:first;
 const endWeek=addIsoDays(isoMonday(next),-7),currentWeek=isoMonday(date),last=endWeek<currentWeek?endWeek:currentWeek;
 return {start,end:addIsoDays(next,-1),startWeek,endWeek,last,currentWeek,future:start>date||last<startWeek};
}

function schoolYear(date){const y=Number(String(date).slice(0,4));return Number(String(date).slice(5,7))>=8?y:y-1}

function average(values){return values.length?values.reduce((a,b)=>a+b,0)/values.length:null}
function weightOf(test){const w=Number(test?.grade_weight);return Number.isInteger(w)&&w>=1&&w<=3?w:1}
function addWeighted(xs,value,weight){if(value!==null&&value!==undefined)for(let i=0;i<weight;i++)xs.push(Number(value))}

function combinedPoints(questions,answers){const byId=new Map(answers.map(a=>[String(a.question_id),Number(a.teacher_points??a.auto_points??0)]));const totals={vocab:[0,0],grammar:[0,0]};for(const q of questions){const k=q.question_meta?.kind==="vocab"?"vocab":"grammar";totals[k][0]+=byId.get(String(q.id))||0;totals[k][1]+=k==="vocab"?1:Math.max(1,q.accepted_answers_snapshot?.length||0)}return Object.fromEntries(Object.entries(totals).map(([k,[p,m]])=>[k,m?pointsForPercent(Math.round(p/m*1000)/10):null]))}

function renderMakeupQueue({host,groups,edge,esc,fmtDate,today,reload}){
 const wrap=document.createElement("section");wrap.className="qmakeup";
 const st=document.createElement("style");st.textContent=".qmakeup{margin-top:24px;min-width:0}.qmakeup .qmaccordion{border:1px solid #d59dc9;border-radius:12px;padding:12px;margin:10px 0;min-width:0;overflow-wrap:anywhere}.qmakeup .qmaccordion>summary{cursor:pointer;font-size:16px;font-weight:700}.qmakeup .qmaccordion[open]>summary{margin-bottom:12px}.qmakeup .qopen label{display:block;font-weight:normal}.qmakeup .qopen input[type=checkbox]{width:auto;margin:0 6px 0 0}.qmakeup .qtopics{max-height:240px;overflow:auto;padding:8px}.qmakeup .qtopics label{margin:4px 0}.qmakeup .qstage{text-align:center;border:2px solid #d7459a;border-radius:14px;padding:15px;margin-top:12px}.qmakeup .qstage h3{margin:6px 0;font-size:24px}.qmakeup .qcode{display:flex;justify-content:center;margin:15px auto;max-width:100%;overflow:auto}.qmakeup .qcode img,.qmakeup .qcode canvas{max-width:100%;height:auto}.qmakeup .qstage{overflow-wrap:anywhere}.qmakeup .qstage .qactions{justify-content:center}.qmakeup .qsmallbutton{padding:5px 8px;font-size:12px;margin:3px}.qmakeup .qstatus{color:#8e285e}.qmakeup .qstage:fullscreen{background:#fff;color:#222;overflow:auto;padding:18px}.qmakeup .qmgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:12px;align-items:start}.qmakeup .qmcard{min-width:0;border:1px solid #d7459a;border-radius:12px;padding:12px;text-align:center}.qmakeup .qmcard h4{margin:0 0 6px;font-size:19px}.qmakeup .qmcard .qcode{background:white;padding:8px;width:fit-content;margin:10px auto}.qmakeup .qmcard .qactions{justify-content:center}.qmakeup .qmstage{min-width:0}.qmakeup .qstage:fullscreen .qmgrid{grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))}.qmakeup input[type=date]{max-width:220px}";
 wrap.append(st);host.append(wrap);
 const heading=document.createElement("h3");heading.textContent="Nachschreibetermine";wrap.append(heading);
 const saved=document.createElement("div");saved.className="qmsaved";wrap.append(saved);
 const preparation=document.createElement("details");preparation.className="qmaccordion";const summary=document.createElement("summary");summary.textContent="Neuen Nachschreibetermin vorbereiten";preparation.append(summary);wrap.append(preparation);
 const body=document.createElement("div");preparation.append(body);
 if(!groups.length){body.innerHTML='<p class="qnote">Keine offenen Nachschreibetests bei vergangenen Tests erkannt.</p>';return}
 body.innerHTML='<p class="qnote">Wähle die Tests. Die App fasst alle zugehörigen Schüler automatisch zusammen. Pro Test wird ein gemeinsamer QR-Code erstellt.</p><label>Termin <input type="date" class="qmdate" value="'+today()+'"></label><div class="qmgroups"></div><div class="qactions"><button type="button" class="primary qmprepare">Nachschreibetermin vorbereiten</button></div><div class="qstatus qmstatus" role="status"></div><div class="qmplan"></div><div class="qmstage"></div>';
 const find=s=>body.querySelector(s),status=find(".qmstatus"),plan=find(".qmplan"),stage=find(".qmstage"),date=find(".qmdate"),groupList=find(".qmgroups");
 let queue=[],busy=false,preparedDate=null;
 const msg=e=>String(e?.message||e||"Unbekannter Fehler");
 const name=t=>t.title||"Test";
 const kind=t=>t.test_type==="grammar"?"Grammatik":t.test_type==="combined"?"Gemischt":"Vokabeln";
 groupList.innerHTML=groups.filter(g=>g.missing.length||g.active).map(g=>'<div class="qopen"><label><input class="qmchoose" type="checkbox" value="'+esc(g.test.id)+'" checked><strong>'+esc(name(g.test))+' · '+kind(g.test)+'</strong> · '+g.test.duration_minutes+' Min.</label><div class="qnote">Offen: '+(g.missing.map(s=>esc(s.number)).join(", ")||"—")+(g.active?' · Version an einem Termin vorhanden; weitere Termine möglich':'')+'</div>'+(g.missing.length?'<p class="qnote">Fehlende Tests zählen bis zum Nachschreiben automatisch mit 0 OP (vorläufige Note 6).</p>':'')+'</div>').join("");
 function setBusy(v){busy=v;date.disabled=v;wrap.querySelectorAll(".qmprepare,.qmcreate,.qmclose,.qmrefresh,.qmloadsaved").forEach(b=>b.disabled=v)}
 find(".qmprepare").addEventListener("click",async()=>{
  if(busy)return;const chosen=[...groupList.querySelectorAll(".qmchoose:checked")].map(x=>x.value);
  if(!chosen.length||!date.value){status.textContent="Bitte Termin und mindestens einen Test auswählen.";return}
  preparedDate=date.value;setBusy(true);plan.innerHTML="";stage.innerHTML="";queue=[];status.textContent="Nachschreibetermin wird vorbereitet …";
  try{
   for(const id of chosen){try{const d=await edge("makeup-tests",{action:"prepare",originalId:id});const active=d.variants.find(v=>v.makeup_date===preparedDate&&(v.status==="draft"||v.status==="open"));if(active||d.eligible.length)queue.push({id,d,version:active||null,error:null});else status.textContent+="\n"+(d.original.title||"Test")+": keine berechtigten Schüler mehr."}catch(e){const g=groups.find(g=>g.test.id===id);queue.push({id,d:{original:{title:name(g.test)}},version:null,error:msg(e)})}}
   if(!queue.length){status.textContent="Es gibt keine offenen Nachschreibetests.";return}
   plan.innerHTML='<h3>Zusammenstellung · '+fmtDate(preparedDate)+'</h3>'+queue.map((x,i)=>{
    if(x.error)return '<div class="qopen"><strong>'+esc(x.d.original.title)+'</strong><p class="qstatus">'+esc(x.error)+'</p></div>';
    const d=x.d,topicIds=new Set(d.originalTopics||[]);
    return '<div class="qopen" data-queue="'+i+'"><strong>'+esc(d.original.title||"Test")+'</strong> · '+d.original.durationMinutes+' Minuten<br><span class="qnote">Schüler: '+(x.version?x.version.students.map(s=>esc(s.number)).join(", "):d.eligible.map(s=>esc(s.number)).join(", "))+'</span>'+
    (x.version?'<p class="qnote">Vorhandene Version für dieses Datum wird verwendet.</p>':(d.original.legacyConfig?'<p class="qnote">Älterer Test: Lernbereiche werden aus den gespeicherten Ordnern bzw. Grammatikaufgaben rekonstruiert.</p>':'')+
    (d.grammarCount?'<details><summary>Grammatikthemen ändern ('+d.grammarCount+' Aufgaben)</summary><div class="qtopics">'+d.topics.map(t=>'<label><input type="checkbox" class="qmtopic" value="'+esc(t.id)+'" '+(topicIds.has(t.id)?"checked":"")+'>'+esc(t.group+" – "+t.title)+'</label>').join("")+'</div></details>':''))+
    '<div class="qmitemstatus qnote"></div></div>';
   }).join("")+'<div class="qactions"><button type="button" class="primary qmcreate">Nachschreibeversionen erstellen / übernehmen</button></div>';
   status.textContent="Die ursprünglichen Lernbereiche und Testdauer bleiben erhalten; die Aufgaben werden neu zusammengestellt.";
   find(".qmcreate").addEventListener("click",createAll);
   if(queue.some(x=>x.version))renderStage();
  }catch(e){status.textContent=msg(e)}finally{setBusy(false)}
 });
 async function createAll(){
  if(busy)return;if(!preparedDate||date.value!==preparedDate){status.textContent="Der Termin wurde geändert. Bitte den neuen Termin zuerst vorbereiten.";return}setBusy(true);status.textContent="Testversionen werden erstellt …";
  try{
   for(let i=0;i<queue.length;i++){
    const x=queue[i];if(x.version||x.error)continue;
    const card=plan.querySelector('[data-queue="'+i+'"]'),note=card?.querySelector(".qmitemstatus");
    try{
     const topics=[...card.querySelectorAll(".qmtopic:checked")].map(t=>t.value);
     const d=await edge("makeup-tests",{action:"create",originalId:x.id,makeupDate:preparedDate,studentIds:x.d.eligible.map(s=>s.id),...(x.d.grammarCount?{grammarTopicIds:topics}:{})});
     x.version={id:d.testId,public_code:d.publicCode,status:"open",students:x.d.eligible.map(s=>({number:s.number,status:"not_started"})),makeup_date:preparedDate};
     if(note)note.textContent="Erstellt: "+d.studentCount+" Schüler · "+(d.vocabCount?d.vocabOverlap+" wiederholte von "+d.vocabCount+" Vokabeln · ":"")+(d.grammarCount?d.grammarOverlap+" wiederholte von "+d.grammarCount+" Grammatikaufgaben":"");
    }catch(e){if(note)note.textContent=msg(e);x.createError=msg(e)}
   }
   if(!queue.some(x=>x.version)){status.textContent="Es konnte keine neue Version erstellt werden. Beachte die Hinweise bei den Tests.";return}
   status.textContent=queue.some(x=>!x.version)?"Einige Tests konnten nicht vorbereitet werden. Die erfolgreichen Versionen sind bereit.":"Alle Nachschreibeversionen sind vorbereitet.";
   renderStage();
   registerCreatedVersions();
  }finally{setBusy(false)}
 }
 async function refreshVersion(x){const d=await edge("makeup-tests",{action:"prepare",originalId:x.id});x.d=d;const v=d.variants.find(v=>v.id===x.version.id);if(!v)throw Error("Nachschreibeversion nicht mehr vorhanden.");x.version=v}
 function renderStage(entries=queue,target=stage){
  const ready=entries.filter(x=>x.version);
  if(!ready.length){target.innerHTML="";return}
  // Keep the fullscreen container intact when refreshing its contents.
  let panel=target.querySelector(".qstage");
  if(!panel){panel=document.createElement("div");panel.className="qstage";target.replaceChildren(panel)}
  panel.innerHTML='<h3>Alle QR-Codes für den Nachschreibetermin</h3><p class="qnote">'+ready.length+' Tests · Schüler können unterschiedliche Tests gleichzeitig schreiben. Jeder Test hat seine eigene Bearbeitungszeit.</p><div class="qactions">'+'<button type="button" class="secondary qmrefresh">Status aller Tests aktualisieren</button><button type="button" class="secondary qmfull">Vollbild / verlassen</button></div><p class="qnote">Alle Tests sind nach dem Erstellen direkt über ihren QR-Code verfügbar. Zeige die Codes erst zum gewünschten Nachschreibetermin. Die Bearbeitungszeit beginnt für jeden Schüler individuell.</p><div class="qstatus qmstagestatus" role="status"></div><div class="qmgrid">'+ready.map((x,i)=>{
    const v=x.version,open=v.status==="open",closed=v.status==="closed",completed=v.students.filter(s=>s.status==="submitted").length;
    return '<div class="qmcard" data-qmindex="'+i+'"><h4>'+esc(x.d.original.title||"Test")+'</h4><p><strong>'+x.d.original.durationMinutes+' Minuten</strong> · '+(closed?"Beendet":open?"Bereit":"Nicht verfügbar")+'</p><p>Schüler: <strong>'+v.students.map(s=>s.number).sort((a,b)=>String(a).localeCompare(String(b),"de",{numeric:true})).map(esc).join(", ")+'</strong></p><div class="qcode"></div><p class="qnote">'+completed+' / '+v.students.length+' abgegeben</p><p class="qnote">'+v.students.map(s=>esc(s.number)+": "+(s.status==="submitted"?"abgegeben":s.status==="in_progress"?"begonnen":"offen")).join(" · ")+'</p><div class="qactions">'+(open?'<button class="secondary qmclose" type="button">Diesen Test beenden</button>':'')+'</div></div>';
  }).join("")+'</div>';
  const run=async fn=>{if(busy)return;setBusy(true);try{await fn();renderStage(entries,target)}catch(e){const notice=panel.querySelector(".qmstagestatus");if(notice)notice.textContent=msg(e)}finally{setBusy(false)}};
  const action=async(x,what)=>{await edge("makeup-tests",{action:what,testId:x.version.id});x.version.status=what==="open"?"open":"closed";};
  ready.forEach((x,i)=>{
    const card=panel.querySelector('[data-qmindex="'+i+'"]'),v=x.version;
    if(v.status!=="closed"){
      const url=new URL(x.d.original.testType==="vocab"?"test.html":"grammatik-test.html",window.location.href);url.searchParams.set("code",v.public_code);
      const qr=card.querySelector(".qcode"),QR=window.QRCode;
      if(QR)new QR(qr,{text:url.href,width:210,height:210,correctLevel:QR.CorrectLevel.M});
      else{const link=document.createElement("a");link.href=url.href;link.textContent="Testlink";qr.appendChild(link);}
    }
    card.querySelector(".qmclose")?.addEventListener("click",()=>void run(async()=>{await refreshVersion(x);if(x.version.students.some(s=>s.status==="in_progress")&&!confirm("Einige Schüler haben noch nicht abgegeben. Diesen Test trotzdem schließen?"))return;await action(x,"close")}));
  });
  panel.querySelector(".qmrefresh")?.addEventListener("click",()=>void run(async()=>{const failed=[];for(const x of ready){try{await refreshVersion(x)}catch(e){failed.push((x.d.original.title||"Test")+": "+msg(e))}}if(failed.length){renderStage(entries,target);throw Error(failed.join(" / "))}}));
  panel.querySelector(".qmfull")?.addEventListener("click",()=>{if(document.fullscreenElement)document.exitFullscreen?.();else if(panel.requestFullscreen)panel.requestFullscreen().catch(()=>{panel.querySelector(".qmstagestatus").textContent="Vollbild wird vom Browser nicht unterstützt. Nutze die normale QR-Übersicht."});else panel.scrollIntoView?.({block:"start"})});
 }

 const byDate=new Map(),datePanels=new Map();
 function addSavedVersion(originalId,v){
   if(!v.makeup_date)return;
   if(!byDate.has(v.makeup_date))byDate.set(v.makeup_date,new Map());
   byDate.get(v.makeup_date).set(v.id,{originalId,id:v.id});
 }
 for(const g of groups)for(const v of (g.variants||[]))addSavedVersion(g.test.id,v);
 function registerCreatedVersions(){for(const x of queue)if(x.version){addSavedVersion(x.id,x.version);const item=datePanels.get(x.version.makeup_date);if(item){item.loaded=false;if(item.details.open)void item.load();}}drawSavedDates();}
 function drawSavedDates(){
   for(const day of [...byDate.keys()].sort((a,b)=>b.localeCompare(a))){
     const entries=byDate.get(day);let item=datePanels.get(day);
     if(!item){
       const details=document.createElement("details");details.className="qmaccordion";
       const title=document.createElement("summary"),content=document.createElement("div"),notice=document.createElement("p"),retry=document.createElement("button"),qrTarget=document.createElement("div");
       notice.className="qnote";retry.type="button";retry.className="secondary qmloadsaved";retry.textContent="Termin erneut laden";retry.hidden=true;
       details.append(title,content);content.append(notice,retry,qrTarget);
       item={details,title,notice,retry,qrTarget,loaded:false,loading:false};
       datePanels.set(day,item);
       const load=async()=>{
         if(item.loading)return;item.loading=true;notice.textContent="QR-Codes werden geladen …";retry.hidden=true;
         try{
           const list=[...byDate.get(day).values()],contexts=new Map(),result=[];
           for(const ref of list){if(!contexts.has(ref.originalId))contexts.set(ref.originalId,await edge("makeup-tests",{action:"prepare",originalId:ref.originalId}));const d=contexts.get(ref.originalId),v=d.variants.find(x=>x.id===ref.id);if(v)result.push({id:ref.originalId,d,version:v})}
           if(!result.length){notice.textContent="Keine gespeicherten Testversionen gefunden.";qrTarget.innerHTML="";return}
           renderStage(result,qrTarget);notice.textContent="";item.loaded=true;
         }catch(e){notice.textContent=msg(e);retry.hidden=false;}finally{item.loading=false;}
       };
       item.load=load;
       details.addEventListener("toggle",()=>{if(details.open&&!item.loaded)void load()});retry.addEventListener("click",()=>void load());
     }
     item.title.textContent="Nachschreibetermin · "+fmtDate(day)+" · "+entries.size+" Test"+(entries.size===1?"":"s");
     saved.append(item.details);
   }
 }
 drawSavedDates();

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
 const st=document.createElement("style");st.textContent=css+`.qtime{margin:0;border:0;padding:0}.qtime .qfilters{margin-top:0}.qtime .qperiod{background:#f5effc;padding:12px;border-radius:12px;color:#59308d}.qtime .qperiod .qnote{margin-top:4px}.qtime .qtable{border:1px solid #e3c9df;border-radius:9px}.qtime th{background:#f5f2fa}.qtime .qtable td:first-child,.qtime .qtable th:first-child{position:sticky;left:0;background:#fff;z-index:1}.qtime .qweek{min-width:60px}.qtime .qmet{background:#e7f5e9;color:#21643b}.qtime .qcurrent{background:#ffefc9;color:#754d12}.qtime .qlearningdetails{margin-top:22px;border-top:1px solid #e3c9df;padding-top:12px}.qtime .qdetailbody{margin-top:12px}.qtime .qtotal{background:#e7f5e9}.qtime .qtable:focus-visible{outline:2px solid #8434c7}`;document.head.append(st);
 const node=(el,cls)=>el.querySelector(cls);
 function printReport(title,content){const w=window.open("","_blank");if(!w){alert("Bitte Pop-ups für die PDF-Ausgabe erlauben.");return}w.document.open();w.document.write('<!doctype html><html lang="de"><head><meta charset="utf-8"><title>'+esc(title)+'</title><style>@page{size:A4 landscape;margin:10mm}body{font-family:Arial,sans-serif;color:#20202a;font-size:10pt}h1{font-size:18pt;margin:0 0 8px}table{width:100%;border-collapse:collapse;table-layout:auto;font-size:8pt}th,td{border:1px solid #aaa;padding:4px;text-align:center;overflow-wrap:anywhere}th:first-child,td:first-child{text-align:left}thead{display:table-header-group}tr{break-inside:avoid}.qv{background:#fce7f3}.qg{background:#e0edff}.qtotal{background:#e7f5e9;font-weight:bold}.qmiss{color:#a52a25}.qnote{font-size:8pt}button{margin:12px 0;padding:8px}@media print{button{display:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><h1>'+esc(title)+'</h1>'+content+'<button onclick="window.print()">Drucken / als PDF speichern</button></body></html>');w.document.close();w.focus()}

 function renderLearningDetails(data){
    const reportCategories=[
      {key:"vocabLearn",label:"Vokabeln lernen",unit:"Karten"},
      {key:"vocabTest",label:"Vokabeltest",unit:"Vokabeln"},
      {key:"grammarLearn",label:"Grammatik lernen",unit:"Konjugationskarten"},
      {key:"grammarTest",label:"Grammatiktest",unit:"Einzelformen"}
    ];
    const cards=(data.students||[]).map(st=>{
      const weeks=(st.weeks||[]).map(w=>{
        const categories=reportCategories.map(category=>{
          const metric=w[category.key]||{answers:0,correct:0};
          const answers=Number(metric.answers)||0,correct=Number(metric.correct)||0;
          const percent=answers?Math.round(correct*1000/answers)/10:null;
          const percentLabel=percent===null?"–":new Intl.NumberFormat("de-DE",{maximumFractionDigits:1}).format(percent)+" %";
          const level=percent===null?"none":percent<33.333?"low":percent<66.667?"mid":"high";
          const countText=answers+" "+category.unit+((category.key==="vocabLearn"||category.key==="grammarLearn")?" geübt":" bearbeitet");
          const groups=Array.isArray(metric.groups)?metric.groups:[];
          const groupList=groups.length
            ? '<ul class="activity-groups">'+groups.map(group=>'<li>'+esc(group)+'</li>').join("")+'</ul>'
            : '<div class="activity-groups-empty">Keine Bereiche erfasst.</div>';
          return '<div class="activity-category"><div class="activity-category-head"><strong>'+category.label+'</strong></div>'+
            '<div class="activity-accuracy-track" role="img" aria-label="'+(percent===null?"Noch keine Trefferquote":esc(percentLabel+" direkt richtig"))+'"><span class="activity-accuracy-fill '+level+'" style="--fill:'+(percent===null?0:percent)+'%"></span></div>'+
            '<div class="activity-accuracy-readout"><span>0 %</span><strong class="'+level+'">'+(percent===null?"Noch keine Quote":percentLabel+" richtig")+'</strong><span>100 %</span></div>'+
            '<div class="activity-category-count">'+countText+'</div>'+
            '<details class="activity-group-details"><summary>Bereiche anzeigen ('+groups.length+')</summary>'+groupList+'</details></div>';
        }).join("");
        return '<div class="activity-week"><div class="activity-student-head"><b>Woche ab '+fmtDate(w.weekStart)+'</b></div>'+
          '<div class="activity-week-metrics"><span>Lernzeit</span><strong>'+w.minutes+' Min.</strong></div>'+
          '<div class="activity-category-list">'+categories+'</div></div>';
      }).join("");
      return '<article class="activity-student"><div class="activity-student-head"><strong>Schüler '+esc(st.studentNumber)+'</strong><strong>'+st.minutes+' Min. im Zeitraum</strong></div>'+
        '<details class="activity-week-details"><summary>Wochen einzeln anzeigen</summary>'+weeks+'</details></article>';
    }).join("");

    return cards||'<div class="qnote">Keine aktiven Schülerkonten.</div>';
 }
 function makeTimePanel(target){
  const root=document.createElement("section");root.className="qreport qtime";
  root.innerHTML='<div class="qfilters"><label>Kurs<select class="qc"><option value="">Kurse werden geladen …</option></select></label><label>Schuljahr<select class="qy"></select></label><label>Quartal<select class="qq"></select></label></div>'+
   '<div class="qperiod"></div><div class="qactions"><button type="button" class="primary qload">Auswertung aktualisieren</button><button type="button" class="secondary qprint" disabled>PDF / Drucken</button></div><div class="qstatus" role="status" aria-live="polite"></div><div class="qresult"></div>';
  target.replaceChildren(root);
  const sel=node(root,".qc"),year=node(root,".qy"),quarter=node(root,".qq"),status=node(root,".qstatus"),result=node(root,".qresult"),period=node(root,".qperiod"),printBtn=node(root,".qprint"),loadBtn=node(root,".qload");
  let generation=0,accountId=null,courses=[],print=null,ready=false;
  const clear=()=>{generation++;result.replaceChildren();status.textContent="";period.textContent="";print=null;printBtn.disabled=true;loadBtn.disabled=!ready;return generation};
  function updateQuarters(preferred){const qs=availableQuarters(year.value);quarter.innerHTML=qs.map(q=>'<option value="'+q+'">Quartal '+q+'</option>').join("");quarter.value=String(qs.includes(preferred)?preferred:qs[0]);}
  function setupYears(){const current=schoolYear(today());year.innerHTML=Array.from({length:Math.max(1,current-2026+1)},(_,i)=>current-i).map(y=>'<option value="'+y+'">'+y+'/'+String(y+1).slice(-2)+'</option>').join("");year.value=String(current);updateQuarters(defaultQuarter());}
  function setReady(value){ready=value;sel.disabled=!value;year.disabled=!value;quarter.disabled=!value;loadBtn.disabled=!value;}
  async function open(){
   const selected=sel.value,previousAccount=accountId,v=clear();setReady(false);status.textContent="Kurse werden geladen …";
   try{
    const {data:sessionData,error:sessionError}=await supabase.auth.getSession();if(v!==generation)return;if(sessionError||!sessionData?.session)throw Error("Bitte erneut anmelden.");
    const uid=sessionData.session.user.id;accountId=uid;
    const d=await edge("teacher-courses",{action:"list"});if(v!==generation||accountId!==uid)return;
    courses=d.courses||[];sel.innerHTML=courses.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+(c.active===false?" (Archiv)":"")+'</option>').join("")||'<option value="">Keine Kurse</option>';
    if(previousAccount===uid&&courses.some(c=>c.id===selected))sel.value=selected;
    else if(courses.some(c=>c.active!==false))sel.value=courses.find(c=>c.active!==false).id;
    setupYears();setReady(true);await refresh();
   }catch(e){if(v===generation){status.textContent=errorText(e);setReady(false);loadBtn.disabled=false;}}
  }
  async function refresh(){
   const v=clear();if(!ready){return}
   const chosen=courses.find(c=>c.id===sel.value);if(!chosen){status.textContent="In diesem Konto gibt es noch keine Kurse.";return}
   const y=Number(year.value),q=Number(quarter.value),date=today(),p=automaticTimePeriod(y,q,date);
   period.innerHTML='<strong>Quartal '+q+' · '+fmtDate(p.start)+' – '+fmtDate(p.end)+'</strong><div class="qnote">'+(p.future?'Noch keine auswertbaren Wochen.':'Auswertung: '+fmtDate(p.startWeek)+' bis '+fmtDate(p.last===p.currentWeek?date:addIsoDays(p.last,6)))+'</div>';
   if(p.future){status.textContent="Dieses Quartal hat noch nicht begonnen oder liegt vor Beginn der Lernzeiterfassung.";return}
   loadBtn.disabled=true;status.textContent="Arbeitszeit wird geladen …";
   try{
    const d=await edge("learning-activity",{action:"report_range",courseId:chosen.id,startWeek:p.startWeek,endWeek:p.last});if(v!==generation)return;
    const students=(d.students||[]).slice().sort((a,b)=>String(a.studentNumber).localeCompare(String(b.studentNumber),"de",{numeric:true}));
    if(!students.length){status.textContent="Keine aktiven Schülerkonten in diesem Kurs.";return}
    const assigned=new Map((students[0].weeks||[]).filter(w=>w.requiredMinutes!==null&&w.requiredMinutes!==undefined).map(w=>[w.weekStart,{required_minutes:Number(w.requiredMinutes)}]));
    const allWeeks=[...assigned.entries()].sort(([a],[b])=>a.localeCompare(b)),targetMinutes=allWeeks.reduce((s,[,w])=>s+w.required_minutes,0);
    const weeklyHeads=allWeeks.map(([w,a])=>'<th class="qweek'+(w===p.currentWeek?' qcurrent':'')+'">'+fmtDate(w).slice(0,6)+(w===p.currentWeek?'*':'')+'<br><span class="qnote">Soll '+fmt(a.required_minutes)+'</span></th>').join("");
    const rows=students.map(st=>{
     const x=summarizeTime(st.weeks||[],assigned),allSeconds=(st.weeks||[]).reduce((sum,w)=>sum+Number(w.activeSeconds||0),0),byWeek=new Map((st.weeks||[]).map(w=>[w.weekStart,w]));
     const cells=allWeeks.map(([w,a])=>{const secs=Number(byWeek.get(w)?.activeSeconds||0),met=secs>=a.required_minutes*60;return '<td class="qweek '+(w===p.currentWeek?'qcurrent':met?'qmet':'qmiss')+'" title="'+esc(fmt(secs/60)+' von '+fmt(a.required_minutes)+' Minuten')+'">'+fmt(secs/60)+'</td>'}).join("");
     return '<tr><td>Schüler '+esc(st.studentNumber)+'</td>'+cells+'<td>'+fmt(allSeconds/60)+'</td><td>'+fmt(x.required/60)+'</td><td>'+fmt(x.seconds/60)+'</td><td>'+fmt(x.percent)+(x.percent===null?'':' %')+'</td><td class="qtotal">'+fmt(x.points)+'</td><td class="qtotal">'+(x.points===null?'—':grades[x.points])+'</td></tr>';
    }).join("");
    const note='<p class="qnote">'+allWeeks.length+' Aufgabenwochen · '+fmt(targetMinutes)+' Sollminuten. '+(assigned.has(p.currentWeek)?'* Die aktuelle Aufgabenwoche ist noch nicht abgeschlossen. Die Bewertung ist vorläufig. ':'')+
     'Gewertet wird die Zeit in Wochen mit Wochenaufgabe: Gesamt-Ist / Gesamt-Soll. Mehrarbeit in diesen Wochen kann andere Aufgabenwochen ausgleichen. Weitere Lernzeit ist unter „Gesamt“ sichtbar. Wochen ohne Aufgabe erzeugen keine Sollzeit. Ohne Sollzeit keine Note. Maximal 15 OP.</p>';
    const table='<div class="qtable" tabindex="0" role="region" aria-label="Arbeitszeit aller Schüler"><table><thead><tr><th>Schüler</th>'+weeklyHeads+'<th>Gesamt<br>(Min.)</th><th>Soll<br>(Min.)</th><th>Ist gewertet<br>(Min.)</th><th>Erfüllung</th><th class="qtotal">OP</th><th class="qtotal">Note</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
    const dateLine='<p class="qnote">Zeitraum: '+fmtDate(p.startWeek)+' bis '+fmtDate(p.last===p.currentWeek?date:addIsoDays(p.last,6))+'</p>';
    const overview='<h3>Arbeitszeit im Quartal</h3>'+table+note;
    result.innerHTML=overview+'<details class="qlearningdetails"><summary>Lernbereiche und Wochen je Schüler</summary><div class="qdetailbody"></div></details>';
    const detail=node(result,".qlearningdetails");detail.addEventListener("toggle",()=>{const body=node(detail,".qdetailbody");if(detail.open&&!body.hasChildNodes())body.innerHTML=renderLearningDetails({...d,students});});
    status.textContent=chosen.name+" · "+students.length+" Schüler";
    print={title:"AVANZA – Arbeitszeit · "+chosen.name+" · "+y+"/"+String(y+1).slice(-2)+" · Quartal "+q,html:dateLine+overview};printBtn.disabled=false;
   }catch(e){if(v===generation)status.textContent=errorText(e)}
   finally{if(v===generation)loadBtn.disabled=false;}
  }
  setupYears();setReady(false);
  sel.addEventListener("change",refresh);quarter.addEventListener("change",refresh);year.addEventListener("change",()=>{updateQuarters(defaultQuarter());refresh()});
  loadBtn.addEventListener("click",()=>ready?refresh():open());printBtn.addEventListener("click",()=>{if(print)printReport(print.title,print.html)});
  supabase.auth.onAuthStateChange((_event,session)=>{const uid=session?.user?.id||null;if(uid!==accountId){accountId=uid;courses=[];setReady(false);clear();sel.innerHTML='<option value="">Kurse werden geladen …</option>';}});
  return open;
 }

 function makeTestPanel(target,fixed){
  const root=document.createElement("details");root.className="qreport";
  root.innerHTML='<summary>Quartalsordner – Testnoten</summary><p class="qnote">Diese Übersicht umfasst automatisch alle Tests in diesem Quartalsordner.</p><p class="qnote">Die Gewichte und Berechnungsart aus deinem Account werden berücksichtigt.</p><div class="qactions"><button type="button" class="primary qload">Auswertung anzeigen</button><button type="button" class="secondary qprint" disabled>PDF / Drucken</button></div><div class="qstatus" role="status"></div><div class="qresult"></div>';
  target.prepend(root);
  let print=null,version=0,loaded=false;
  const status=node(root,".qstatus"),result=node(root,".qresult"),printBtn=node(root,".qprint"),loadBtn=node(root,".qload");
  const key=()=>({course_id:fixed.course_id,school_year:Number(fixed.school_year),quarter_number:Number(fixed.quarter_number)});
  const label=()=>{const k=key();return (fixed.courseName||"Kurs")+" · "+k.school_year+"/"+String(k.school_year+1).slice(-2)+" · Quartal "+k.quarter_number};
  function clear(){version++;result.innerHTML="";print=null;printBtn.disabled=true;status.textContent=""}
  function validKey(){const k=key();if(!k.course_id||!Number.isInteger(k.school_year)||k.school_year<2026||k.school_year>2100||!availableQuarters(k.school_year).includes(k.quarter_number))throw Error("Bitte Kurs und gültiges Schuljahr wählen.");return k}
  root.addEventListener("toggle",()=>{if(root.open&&!loaded){loaded=true;loadBtn.click()}});
  async function testsReport(){
   const k=validKey(),from=k.school_year+"-08-01",to=(k.school_year+1)+"-08-01";

   const tests=await paged(()=>supabase.from("tests").select("id,title,test_date,test_type,status,question_count,duration_minutes,created_at,grade_weight").is("makeup_of",null).eq("course_id",k.course_id).eq("quarter_number",k.quarter_number).gte("test_date",from).lt("test_date",to).order("test_date").order("created_at").order("id"));
   const usable=tests.filter(t=>t.status!=="draft");
   if(!usable.length)return {html:"<p>Noch keine Tests in diesem Quartalsordner.</p>",printable:false};
   const [fresh,{data:settings,error:settingsError}]=await Promise.all([edge("teacher-courses",{action:"list"}),supabase.from("teacher_test_weight_settings").select("calculation_mode").maybeSingle()]);if(settingsError)throw settingsError;const direct=settings?.calculation_mode==="test_average";
   const students=(fresh.students||[]).filter(s=>s.course_id===k.course_id).sort((a,b)=>Number(a.student_number)-Number(b.student_number));
   const variants=await batches(usable.map(t=>t.id),ids=>supabase.from("tests").select("id,makeup_of,makeup_date,status,title,test_type").in("makeup_of",ids).order("id"));
   const allTests=[...usable,...variants];const testMap=new Map(allTests.map(t=>[t.id,t]));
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
     const weight=weightOf(t);
     const list=(byTest.get(t.id)||[]).filter(x=>x.student_user_id===st.user_id||(!x.student_user_id&&String(x.student_code)===String(st.student_number)));const s=list.find(x=>x.status==="submitted")||list[0];
     if(s?.status!=="submitted"){
      const past=t.test_date<today()||(t.test_date===today()&&t.status==="closed");const joined=st.created_at?.slice(0,10)||"";
      const eligible=!joined||joined<=t.test_date;
      const zero=past&&eligible;
      if(past&&eligible&&!s)missing.get(t.id).push({id:st.user_id,number:st.student_number,zero});
      if(zero){addWeighted(all,0,weight);if(t.test_type!=="grammar")addWeighted(v,0,weight);if(t.test_type!=="vocab")addWeighted(g,0,weight);}
      const msg=!eligible?"Nicht im Kurs":zero?(s?"Begonnen · 0 OP (vorl.)":"Fehlt · 0 OP (vorl.)"):s?"Begonnen":"Offen";
      return '<td class="qmiss"'+(t.test_type==="combined"?' colspan="'+(direct?3:2)+'"':'')+'>'+msg+'</td>';
     }
     const op=s.upper_school_points===null?null:Number(s.upper_school_points),suffix=testMap.get(s.test_id)?.makeup_of?"*":"";
     addWeighted(all,op,weight);
     if(t.test_type==="combined"){const p=combinedPoints(qByTest.get(s.test_id)||[],aBySub.get(s.id)||[]);addWeighted(v,p.vocab,weight);addWeighted(g,p.grammar,weight);return '<td class="qv">'+fmt(p.vocab)+suffix+'</td><td class="qg">'+fmt(p.grammar)+suffix+'</td>'+(direct?'<td class="qtotal">'+fmt(op)+suffix+'</td>':'')}
     addWeighted(t.test_type==="grammar"?g:v,op,weight);
     return '<td class="'+(t.test_type==="grammar"?"qg":"qv")+'">'+fmt(op)+suffix+'</td>';
    }).join("");
    const av=average(v),ag=average(g),total=direct?average(all):av===null?ag:ag===null?av:(av+ag)/2;
    return '<tr><td>Schüler '+esc(st.student_number)+'</td>'+cells+'<td class="qv">'+fmtAvg(av)+'</td><td class="qg">'+fmtAvg(ag)+'</td><td class="qtotal">'+fmtAvg(total)+'</td></tr>';
   }).join("");
   const heads=usable.map(t=>'<th colspan="'+(t.test_type==="combined"?(direct?3:2):1)+'">'+esc(t.title||typeName(t))+'<br>'+fmtDate(t.test_date)+' · '+weightOf(t)+'-fach</th>').join("");
   const subheads=usable.map(t=>t.test_type==="combined"?'<th class="qv">Vok.</th><th class="qg">Gram.</th>'+(direct?'<th class="qtotal">Test-OP</th>':''):'<th class="'+(t.test_type==="grammar"?"qg":"qv")+'">'+typeName(t)+'</th>').join("");
   const note='<p class="qnote">Alle Werte in Oberstufenpunkten. Jeder Test zählt entsprechend seiner Gewichtung (1-, 2- oder 3-fach). Ø Vokabeln und Ø Grammatik sind gewichtete Teilnotendurchschnitte. '+(direct?'Ø gesamt: gewichteter Durchschnitt der vollständigen Testnoten (Test-OP). ':'Ø gesamt: 50 % Vokabeln und 50 % Grammatik; falls nur ein Bereich vorliegt, zählt dieser vorläufig allein. ')+'Ø-Noten in Klammern beruhen auf gerundeten Oberstufenpunkten. * = Nachschreibetest in der ursprünglichen Testspalte. Fehlende oder noch nicht abgegebene vergangene Tests zählen automatisch vorläufig mit 0 OP (Note 6); die abgegebene Leistung ersetzt die 0. Zukünftige oder heute noch nicht abgeschlossene Tests zählen nicht als fehlend. Aktive Kurskonten; ältere Abgaben ohne Konto-ID werden nach Schülernummer zugeordnet.</p>';
   const table='<div class="qtable"><table><thead><tr><th rowspan="2">Schüler</th>'+heads+'<th rowspan="2" class="qv">Ø Vok.</th><th rowspan="2" class="qg">Ø Gram.</th><th rowspan="2" class="qtotal">Ø Gesamt</th></tr><tr>'+subheads+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
   const queue=usable.map(t=>({test:t,missing:missing.get(t.id),active:variants.some(v=>v.makeup_of===t.id&&["open","draft"].includes(v.status)),variants:variants.filter(v=>v.makeup_of===t.id)})).filter(g=>g.missing.length||g.active||g.variants.length);
   return {html:note+table,queue,printHtml:note+table,printable:true};
  }
  loadBtn.addEventListener("click",async()=>{clear();const v=version;loadBtn.disabled=true;status.textContent="Auswertung wird geladen …";try{const out=await testsReport();if(v!==version)return;result.innerHTML=out.html;if(out.queue)renderMakeupQueue({host:result,groups:out.queue,edge,esc,fmtDate,today,reload:()=>loadBtn.click()});status.textContent=label();if(out.printable){print={title:"AVANZA – Testnoten · "+label(),html:out.printHtml||out.html};printBtn.disabled=false}}catch(e){if(v===version)status.textContent=errorText(e)}finally{loadBtn.disabled=false}});
  printBtn.addEventListener("click",()=>{if(print)printReport(print.title,print.html)});
 }
 const timeTarget=$("learningReports");const openTimeQuarterReport=timeTarget?.hasAttribute("data-quarter-time")?makeTimePanel(timeTarget):null;
 return {attachTestQuarterReport:(target,context)=>makeTestPanel(target,context),openTimeQuarterReport};
}
