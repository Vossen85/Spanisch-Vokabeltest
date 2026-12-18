/* Avanza Haustier – authenticated, account-gated pilot. No simulated credit. */
(()=>{
 const names=["Tiefschlaf","Müde","Neutral","Fröhlich","Überglücklich"];
 const icons=["💤","😴","😌","😊","💖"], colors=["#9b8acb","#eda456","#e5ca50","#a0c963","#54ba82"];
 const images=["tiefschlaf","muede","neutral","froehlich","uebergluecklich"].map(n=>"./assets/haustier/"+n+".webp");
 const escape=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function mount(root,client,{compact=false}={}){
   if(root.dataset.mounted)return;
   root.dataset.mounted="1";
   let uid=null,data=null,loading=false,generation=0,received=Date.now(),timer=null,previewKey=null;
   const show=(html)=>{const first=root.hidden;root.innerHTML=html;root.hidden=false;if(first&&!compact&&location.hash==="#studentPet")requestAnimationFrame(()=>root.scrollIntoView({block:"start"}));};
   const hide=()=>{root.hidden=true;root.replaceChildren();data=null;uid=null;previewKey=null;generation++};
   function effectiveLeft(p){return p.secondsUntilLower==null?null:Math.max(0,p.secondsUntilLower-(data.paused?0:Math.floor((Date.now()-received)/1000)))}
   const statusText=p=>data.paused?"Dein Haustier macht gerade Ferien.":p.stage===0?"Dein Drache schläft tief und fest.":effectiveLeft(p)===0?"Zustand wird aktualisiert …":"Noch "+Math.ceil(effectiveLeft(p)/3600)+" Stunden bis „"+names[p.stage-1]+"“";
   function render(){
    if(!data?.enabled){root.hidden=true;root.replaceChildren();previewKey=null;return;}
    if(compact){
      const p=data.pet,s=p?.stage??0,key=JSON.stringify([p?.name,s,p?.balance,data.paused]);
      if(!root.hidden&&previewKey===key)return;
      previewKey=key;
      const prev=root.querySelector('.pet-preview-image');
      show('<a class="pet-preview-link" href="./konto.html?v=20261218-pet#studentPet"><img class="pet-preview-image" src="'+images[s]+'" alt="'+escape(names[s])+'"><span class="pet-preview-copy"><span class="pet-preview-title">Mein Haustier</span><strong>'+escape(p?.name||'Dein kleiner Drache')+'</strong><span class="pet-preview-status">'+(p?icons[s]+' '+names[s]:'Gib deinem Drachen einen Namen')+'</span></span><span class="pet-preview-right">'+(p?'<span class="pet-preview-coins">🪙 '+p.balance+'</span>':'')+'<span class="pet-preview-cta">'+(p?'Versorgen':'Aufnehmen')+' →</span></span></a>');
      if(prev&&prev.getAttribute('src')===images[s])root.querySelector('.pet-preview-image').replaceWith(prev);
      return;
    }
    if(!data.pet){
      show('<h2>Dein Haustier</h2><div class="pet-picture"><img src="'+images[0]+'" alt="Ein schlafender kleiner Drache"></div><form class="pet-name-form"><label>Wie soll dein Drache heißen?<input name="name" required minlength="1" maxlength="24" autocomplete="off" placeholder="Gib deinem Drachen einen Namen"></label><button class="pet-primary" type="submit">Drache aufnehmen</button></form><p class="pet-note" aria-live="polite"></p>');
      root.querySelector("form").addEventListener("submit",e=>{e.preventDefault();const n=new FormData(e.target).get("name");if(String(n).trim())void act("create",String(n));});
      return;
    }
    const p=data.pet,s=p.stage;
    const bar=names.map((n,i)=>'<div class="pet-segment" '+(i===s?'aria-current="true"':'')+'><span class="pet-icon">'+icons[i]+'</span><span class="pet-label">'+(i===0?"Schlaf":n)+'</span><div class="pet-track"><i style="background:'+colors[i]+';width:'+(i<s?100:i>s?0:s===0?100:Math.max(0,Math.min(100,effectiveLeft(p)/p.stageDurationSeconds*100)))+'%"></i></div></div>').join("");
    const meter=(name,v,c)=>'<div class="pet-meter"><div class="pet-line"><span>'+name+'</span><span>'+v+' / 6</span></div><div class="pet-track" role="progressbar" aria-label="'+name+'" aria-valuenow="'+v+'" aria-valuemax="6" aria-valuemin="0"><i style="width:'+v/6*100+'%;background:'+c+'"></i></div></div>';
    const up=s===4?'Dein Drache ist überglücklich!':'↗ Noch '+p.careCoins+' Münzen bis „'+names[p.nextStage]+'“';
    const practice=s===4?'Die Versorgung ist vollständig.':p.missingCoins>0?p.practiceMinutes+" Minuten Übungszeit fehlen.":"Du hast genug Münzen. Jetzt kannst du deinen Drachen versorgen.";
    const disabled=b=>b?' disabled':'', frozen=data.paused;
    // Keep the existing img element when the state has not changed so GIF/WebP loops are not restarted by polling.
    const prev=root.querySelector(".pet-picture img");
    show('<header class="pet-line pet-header"><div><span class="pet-sub">Mein Drache</span><h2>'+escape(p.name)+'</h2><strong style="color:'+colors[s]+'">'+icons[s]+' '+names[s]+'</strong></div><strong class="pet-coins" aria-label="Münzkonto">🪙 '+p.balance+'</strong></header>'+
    '<div class="pet-picture"><img src="'+images[s]+'" alt="'+escape(names[s])+'er Drache"></div>'+
    '<div class="pet-segments" aria-label="Zustandsbalken">'+bar+'</div><div class="pet-info pet-up"><strong>'+escape(up)+'</strong><span>'+escape(practice)+'</span></div><div class="pet-info pet-down"><strong data-pet-countdown>'+escape(statusText(p))+'</strong><span>Wenn du dein Haustier nicht weiter versorgst.</span></div>'+
    meter("💧 Wasser",p.water,"#58ace0")+meter("🥣 Futter",p.food,"#eda456")+meter("🐘 Kuscheltier",p.elephantClean?6:0,"#e780b0")+
    '<div class="pet-actions"><button type="button" class="pet-primary" data-action="water"'+disabled(frozen||p.water===6||p.balance<1)+'>💧 Wasser geben · 1 🪙</button><button type="button" class="pet-primary" data-action="food"'+disabled(frozen||p.food===6||p.balance<1)+'>🥣 Füttern · 1 🪙</button><button type="button" class="pet-wide" data-action="elephant"'+disabled(frozen||p.water!==6||p.food!==6||p.balance<6||p.elephantClean)+'>'+(p.elephantClean?"🐘 Kuschelelefant ist sauber":p.elephantOwned?"🫧 Kuscheltier waschen · 6 🪙":"🐘 Kuschelelefant kaufen · 6 🪙")+'</button></div>'+
    '<p class="pet-note" aria-live="polite"></p><details class="pet-details"><summary>Name ändern</summary><form class="pet-name-form"><label>Neuer Name<input name="name" maxlength="24" required value="'+escape(p.name)+'"></label><button type="submit">Speichern</button></form></details><p class="pet-foot">Pro 5 zusammenhängenden aktiven Lernminuten erhältst du automatisch eine Münze. Diese Woche: '+p.weeklyCoins+' 🪙.</p>');
    if(prev&&prev.getAttribute("src")===images[s])root.querySelector(".pet-picture img").replaceWith(prev);
    root.querySelectorAll("[data-action]").forEach(b=>b.addEventListener("click",()=>void act(b.dataset.action)));
    root.querySelector("form").addEventListener("submit",e=>{e.preventDefault();void act("rename",String(new FormData(e.target).get("name")))});
   }
   function message(text){const n=root.querySelector(".pet-note");if(n)n.textContent=text||"";}
   async function act(action,name){
    if(loading||!uid)return;
    const gen=generation,owner=uid,wasWash=action==="elephant"&&data?.pet?.elephantOwned;
    loading=true;
    if(action!=="get")root.querySelectorAll("button,input").forEach(el=>el.disabled=true);
    try{
      const current=(await client.auth.getSession()).data?.session?.user?.id;
      if(current!==owner||gen!==generation)return;
      const r=await client.functions.invoke("student-pet",{body:{action,name}});
      if(gen!==generation||(await client.auth.getSession()).data?.session?.user?.id!==owner)return;
      if(r.error||!r.data)throw Error("Haustier momentan nicht erreichbar.");
      data=r.data;received=Date.now();
      if(wasWash&&!data.error&&data.pet?.elephantClean){
        message("🫧 Der Elefant wird gewaschen …");
        root.classList.add("pet-washing");
        await new Promise(resolve=>setTimeout(resolve,2500));
        root.classList.remove("pet-washing");
        if(gen!==generation)return;
      }
      // Avoid replacing a name input while the student is typing.
      if(action!=="get"||!root.querySelector("form")||!data.enabled||(data.pet&&!root.querySelector(".pet-header"))||(data.pet&&!root.querySelector("input:focus")))render();
      if(data.error)message(data.error);
      else if(action!=="get")message(wasWash?"Dein Elefant ist wieder sauber!":"Gespeichert.");
    }catch(e){if(gen===generation){if(data?.enabled){render();message("Verbindung unterbrochen. Versuche es gleich erneut.");}else root.hidden=true;}}
    finally{loading=false;if(gen!==generation&&uid)void act("get");}
   }
   function refresh(userId){if(!userId){hide();return;}if(uid!==userId){hide();uid=userId;}void act("get")}
   function tick(){
    if(!uid||document.visibilityState==="hidden"||loading||data?.enabled===false||(compact&&root.closest(".card.hidden")))return;
    if(data?.pet){const el=root.querySelector("[data-pet-countdown]");if(el)el.textContent=statusText(data.pet);
     const fill=root.querySelector('[aria-current="true"] .pet-track i');if(fill&&data.pet.stage>0)fill.style.width=Math.max(0,Math.min(100,effectiveLeft(data.pet)/data.pet.stageDurationSeconds*100))+"%";}
    if(!data||Date.now()-received>=30000||data.pet&&effectiveLeft(data.pet)===0)void act("get");
   }
   document.addEventListener("visibilitychange",()=>{if(uid&&data?.enabled!==false&&document.visibilityState==="visible"&&!(compact&&root.closest(".card.hidden")))void act("get")});
   client.auth.onAuthStateChange((_event,session)=>{if(!session)hide();else if(uid&&uid!==session.user.id)hide()});
   timer=setInterval(tick,1000);
   return {refresh,hide,destroy(){clearInterval(timer);hide()}};
 }
 window.AvanzaPet={mount};
})();
