function pointsForPercent(p){return [95,90,85,80,75,70,65,60,55,50,45,39,33,27,20].reduce((n,t)=>n+(p>=t?1:0),0)}

function summarizeTime(weeks,assigned){const valid=weeks.filter(w=>assigned.has(w.weekStart));const seconds=valid.reduce((s,w)=>s+Number(w.activeSeconds||0),0);const required=[...assigned.values()].reduce((s,w)=>s+Number(w.required_minutes||0)*60,0);const percent=required?seconds/required*100:null;return {seconds,required,percent,points:percent===null?null:pointsForPercent(percent)}}

function schoolYear(date){const y=Number(String(date).slice(0,4));return Number(String(date).slice(5,7))>=8?y:y-1}

function average(values){return values.length?values.reduce((a,b)=>a+b,0)/values.length:null}

function combinedPoints(questions,answers){const byId=new Map(answers.map(a=>[String(a.question_id),Number(a.teacher_points??a.auto_points??0)]));const totals={vocab:[0,0],grammar:[0,0]};for(const q of questions){const k=q.question_meta?.kind==="vocab"?"vocab":"grammar";totals[k][0]+=byId.get(String(q.id))||0;totals[k][1]+=k==="vocab"?1:Math.max(1,q.accepted_answers_snapshot?.length||0)}return Object.fromEntries(Object.entries(totals).map(([k,[p,m]])=>[k,m?pointsForPercent(p/m*100):null]))}

export function installQuarterReports({supabase,esc,fmtDate,weekMonday,localMonday,edgeErrorMessage}){
 const $=id=>document.getElementById(id);
 const fmt=v=>v===null||v===undefined?"—":new Intl.NumberFormat("de-DE",{maximumFractionDigits:2}).format(v);
 const grades=["6","5−","5","5+","4−","4","4+","3−","3","3+","2−","2","2+","1−","1","1+"];
 const today=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const defaultQuarter=()=>{const m=Number(today().slice(5,7));return m>=8&&m<=10?1:m>=11||m===1?2:m<=4?3:4};
 const typeName=t=>t.test_type==="grammar"?"Grammatik":t.test_type==="combined"?"Gemischt":"Vokabeln";
 const errorText=e=>String(e?.message||e||"Unbekannter Fehler");
 async function edge(name,body){const {data,error}=await supabase.functions.invoke(name,{body});if(error||data?.error)throw Error(await edgeErrorMessage(error,data,"Daten konnten nicht geladen werden."));return data}
 async function paged(make){let rows=[];for(let i=0;;i+=500){const {data,error}=await make().range(i,i+499);if(error)throw error;rows.push(...(data||[]));if(!data||data.length<500)return rows}}
 async function batches(ids,make){const out=[];for(let i=0;i<ids.length;i+=75)out.push(...await paged(()=>make(ids.slice(i,i+75))));return out}
 const css=`.qreport{margin:18px 0;border:1px solid #e3c9df;border-radius:15px;padding:14px;background:#fff;color:#20202a}.qreport summary{font-weight:750;color:#a52a75;cursor:pointer;font-size:18px}.qreport .qfilters{display:flex;gap:12px;flex-wrap:wrap;align-items:end;margin:12px 0}.qreport .qfilters label{flex:1;min-width:110px}.qreport input,.qreport select{width:100%;margin-top:4px}.qreport .qtable{overflow:auto;max-width:100%;margin-top:10px}.qreport table{border-collapse:collapse;width:100%;font-size:13px}.qreport th,.qreport td{padding:7px;border:1px solid #ddd;text-align:center;white-space:nowrap}.qreport th:first-child,.qreport td:first-child{text-align:left}.qreport .qv{background:#fce7f3}.qreport .qg{background:#e0edff}.qreport .qtotal{background:#e7f5e9;font-weight:bold}.qreport .qmiss{color:#a52a25}.qreport .qstatus{font-size:13px;margin:10px 0;white-space:pre-wrap}.qreport .qactions{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.qreport .qnote{font-size:12px;color:#555}.qreport .qopen{border:1px solid #dedde4;border-radius:10px;padding:10px;margin:8px 0}`;
 const st=document.createElement("style");st.textContent=css;document.head.append(st);
 const node=(el,cls)=>el.querySelector(cls);
 function printReport(title,content){const w=window.open("","_blank");if(!w){alert("Bitte Pop-ups für die PDF-Ausgabe erlauben.");return}w.document.open();w.document.write('<!doctype html><html lang="de"><head><meta charset="utf-8"><title>'+esc(title)+'</title><style>@page{size:A4 landscape;margin:10mm}body{font-family:Arial,sans-serif;color:#20202a;font-size:10pt}h1{font-size:18pt;margin:0 0 8px}table{width:100%;border-collapse:collapse;table-layout:auto;font-size:8pt}th,td{border:1px solid #aaa;padding:4px;text-align:center;overflow-wrap:anywhere}th:first-child,td:first-child{text-align:left}thead{display:table-header-group}tr{break-inside:avoid}.qv{background:#fce7f3}.qg{background:#e0edff}.qtotal{background:#e7f5e9;font-weight:bold}.qmiss{color:#a52a25}.qnote{font-size:8pt}button{margin:12px 0;padding:8px}@media print{button{display:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><h1>'+esc(title)+'</h1>'+content+'<button onclick="window.print()">Drucken / als PDF speichern</button></body></html>');w.document.close();w.focus()}
 function makePanel(target,mode){
  const root=document.createElement("details");root.className="qreport";
  root.innerHTML='<summary>'+ (mode==="time"?"Quartalsordner – Arbeitszeit":"Quartalsordner – Testnoten")+'</summary><div class="qfilters"><label>Kurs<select class="qc"><option value="">Kurse laden …</option></select></label><label>Schuljahr (Beginn)<input class="qy" type="number" min="2020" max="2100" value="'+schoolYear(today())+'"></label><label>Quartal<select class="qq">'+[1,2,3,4].map(q=>'<option value="'+q+'" '+(q===defaultQuarter()?'selected':'')+'>Quartal '+q+'</option>').join("")+'</select></label></div>'+
  (mode==="time"?'<div class="qfilters"><label>Erste Aufgabenwoche (Montag)<input class="qstart" type="date"></label><label>Letzte Aufgabenwoche (Montag)<input class="qend" type="date"></label></div><p class="qnote">Lege die Grenzen einmal pro Quartal fest. Alle bisher begonnenen Wochen mit einer Wochenaufgabe werden automatisch berücksichtigt.</p>':'<p class="qnote">Die bereits beim Erstellen gespeicherte Quartalsnummer bestimmt den Ordner. Schuljahr: 1. August bis 31. Juli.</p>')+
  '<div class="qactions">'+(mode==="time"?'<button type="button" class="secondary qsave">Quartalsordner speichern</button>':'')+'<button type="button" class="primary qload">Auswertung anzeigen</button><button type="button" class="secondary qprint" disabled>PDF / Drucken</button></div><div class="qstatus" role="status"></div><div class="qresult"></div>';
  target.before(root);
  let rosterData=null,print=null,version=0,loaded=false;
  const sel=node(root,".qc"),year=node(root,".qy"),quarter=node(root,".qq"),status=node(root,".qstatus"),result=node(root,".qresult"),printBtn=node(root,".qprint"),loadBtn=node(root,".qload");
  const key=()=>({course_id:sel.value,school_year:Number(year.value),quarter_number:Number(quarter.value)});
  const courseName=()=>rosterData?.courses?.find(c=>c.id===sel.value)?.name||"Kurs";
  const label=()=>courseName()+" · "+year.value+"/"+String(Number(year.value)+1).slice(-2)+" · Quartal "+quarter.value;
  function clear(){version++;result.innerHTML="";print=null;printBtn.disabled=true;status.textContent=""}
  function validKey(){const k=key();if(!k.course_id||!Number.isInteger(k.school_year)||k.school_year<2020||k.school_year>2100)throw Error("Bitte Kurs und gültiges Schuljahr wählen.");return k}
  async function loadPeriod(){if(mode!=="time"||!sel.value)return;const v=version,k=validKey();const {data,error}=await supabase.from("teacher_quarter_periods").select("start_week,end_week").match(k).maybeSingle();if(v!==version)return;if(error)throw error;node(root,".qstart").value=data?.start_week||"";node(root,".qend").value=data?.end_week||"";if(!data)status.textContent="Für diesen Quartalsordner bitte einmal die erste und letzte Aufgabenwoche festlegen."}
  async function refreshPeriod(){clear();try{await loadPeriod()}catch(e){status.textContent=errorText(e)}}
  async function init(){if(loaded)return;status.textContent="Kurse werden geladen …";try{rosterData=await edge("teacher-courses",{action:"list"});sel.innerHTML=(rosterData.courses||[]).map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+(c.active===false?" (Archiv)":"")+'</option>').join("")||'<option value="">Keine Kurse</option>';loaded=true;await refreshPeriod()}catch(e){status.textContent=errorText(e)}}
  root.addEventListener("toggle",()=>{if(root.open)init()});
  for(const field of [sel,year,quarter])field.addEventListener("change",refreshPeriod);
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
   const tests=await paged(()=>supabase.from("tests").select("id,title,test_date,test_type,status,question_count,duration_minutes,created_at").eq("course_id",k.course_id).eq("quarter_number",k.quarter_number).gte("test_date",from).lt("test_date",to).order("test_date").order("created_at").order("id"));
   const usable=tests.filter(t=>t.status!=="draft");
   if(!usable.length)return {html:"<p>Noch keine Tests in diesem Quartalsordner.</p>",printable:false};
   const fresh=await edge("teacher-courses",{action:"list"});
   const students=(fresh.students||[]).filter(s=>s.course_id===k.course_id).sort((a,b)=>Number(a.student_number)-Number(b.student_number));
   const subs=await batches(usable.map(t=>t.id),ids=>supabase.from("submissions").select("id,test_id,student_code,student_user_id,status,upper_school_points,grade_text").in("test_id",ids).order("id"));
   const combined=usable.filter(t=>t.test_type==="combined");
   const questions=await batches(combined.map(t=>t.id),ids=>supabase.from("test_questions").select("id,test_id,question_meta,accepted_answers_snapshot").in("test_id",ids).order("id"));
   const combinedIds=new Set(combined.map(t=>t.id));
   const answers=await batches(subs.filter(s=>combinedIds.has(s.test_id)&&s.status==="submitted").map(s=>s.id),ids=>supabase.from("answers").select("id,submission_id,question_id,auto_points,teacher_points").in("submission_id",ids).order("id"));
   const index=(rows,key)=>{const m=new Map();for(const r of rows){const v=m.get(r[key])||[];v.push(r);m.set(r[key],v)}return m};
   const byTest=index(subs,"test_id"),qByTest=index(questions,"test_id"),aBySub=index(answers,"submission_id");
   const missing=new Map(usable.map(t=>[t.id,[]]));
   const rows=students.map(st=>{
    const v=[],g=[],all=[];
    const cells=usable.map(t=>{
     const list=byTest.get(t.id)||[];const s=list.find(x=>x.student_user_id===st.user_id)||list.find(x=>!x.student_user_id&&String(x.student_code)===String(st.student_number));
     if(s?.status!=="submitted"){
      const past=t.status==="closed"||t.test_date<today();const joined=st.created_at?.slice(0,10)||"";
      const eligible=!joined||joined<=t.test_date;
      if(past&&eligible&&!s)missing.get(t.id).push(st.student_number);
      const msg=s?"Begonnen":!eligible?"Nicht im Kurs":past?"Fehlt":"Offen";
      return '<td class="qmiss"'+(t.test_type==="combined"?' colspan="2"':'')+'>'+msg+'</td>';
     }
     const op=s.upper_school_points===null?null:Number(s.upper_school_points);
     if(op!==null)all.push(op);
     if(t.test_type==="combined"){const p=combinedPoints(qByTest.get(t.id)||[],aBySub.get(s.id)||[]);if(p.vocab!==null)v.push(p.vocab);if(p.grammar!==null)g.push(p.grammar);return '<td class="qv">'+fmt(p.vocab)+'</td><td class="qg">'+fmt(p.grammar)+'</td>'}
     if(op!==null)(t.test_type==="grammar"?g:v).push(op);
     return '<td class="'+(t.test_type==="grammar"?"qg":"qv")+'">'+fmt(op)+'</td>';
    }).join("");
    return '<tr><td>Schüler '+esc(st.student_number)+'</td>'+cells+'<td class="qv">'+fmt(average(v))+'</td><td class="qg">'+fmt(average(g))+'</td><td class="qtotal">'+fmt(average(all))+'</td></tr>';
   }).join("");
   const heads=usable.map(t=>'<th colspan="'+(t.test_type==="combined"?2:1)+'">'+esc(t.title||typeName(t))+'<br>'+fmtDate(t.test_date)+'</th>').join("");
   const subheads=usable.map(t=>t.test_type==="combined"?'<th class="qv">Vok.</th><th class="qg">Gram.</th>':'<th class="'+(t.test_type==="grammar"?"qg":"qv")+'">'+typeName(t)+'</th>').join("");
   const note='<p class="qnote">Alle Werte in Oberstufenpunkten. Ø Vokabeln und Ø Grammatik aus den jeweiligen Teilnoten; Ø gesamt aus den gespeicherten Testnoten (jeder Test zählt einmal). Fehlende oder begonnene Tests zählen noch nicht als 0. Aktive Kurskonten; ältere Abgaben ohne Konto-ID werden nach Schülernummer zugeordnet.</p>';
   const table='<div class="qtable"><table><thead><tr><th rowspan="2">Schüler</th>'+heads+'<th rowspan="2" class="qv">Ø Vok.</th><th rowspan="2" class="qg">Ø Gram.</th><th rowspan="2" class="qtotal">Ø Gesamt</th></tr><tr>'+subheads+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
   const open=usable.filter(t=>missing.get(t.id).length).map(t=>'<div class="qopen"><strong>'+esc(t.title||typeName(t))+'</strong> · '+fmtDate(t.test_date)+' · '+t.duration_minutes+' Min.<br>Schülernummern: '+missing.get(t.id).map(esc).join(", ")+'</div>').join("");
   return {html:note+table+(open?'<h3>Offene Nachschreibetests</h3>'+open:'<p class="qnote">Keine fehlenden Abgaben bei vergangenen Tests erkannt.</p>'),printHtml:note+table,printable:true};
  }
  loadBtn.addEventListener("click",async()=>{clear();const v=version;loadBtn.disabled=true;status.textContent="Auswertung wird geladen …";try{const out=await(mode==="time"?timeReport():testsReport());if(v!==version)return;result.innerHTML=out.html;status.textContent=label();if(out.printable){print={title:"AVANZA – "+(mode==="time"?"Arbeitszeit":"Testnoten")+" · "+label(),html:out.printHtml||out.html};printBtn.disabled=false}}catch(e){if(v===version)status.textContent=errorText(e)}finally{loadBtn.disabled=false}});
  printBtn.addEventListener("click",()=>{if(print)printReport(print.title,print.html)});
 }
 for(const [id,mode] of [["learningReports","time"],["testsList","tests"],["studentsList","tests"]]){const target=$(id);if(target)makePanel(target,mode)}
}
