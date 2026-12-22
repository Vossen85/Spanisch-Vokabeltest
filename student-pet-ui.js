/* Avanza Haustier – authenticated, account-gated pilot. No simulated credit. */
(()=>{
 const names=["Tiefschlaf","Müde","Neutral","Fröhlich","Überglücklich"];
 const icons=["💤","😴","😌","😊","💖"], colors=["#9b8acb","#eda456","#e5ca50","#a0c963","#54ba82"];
 const images=["tiefschlaf","muede","neutral","froehlich","uebergluecklich"].map(n=>"./assets/haustier/"+n+".webp");
 const careIcon=filename=>'<img class="pet-care-icon" src="./assets/haustier/'+filename+'.webp" alt="">';
 const elephantIcon=careIcon("kuschelelefant"),waterIcon=careIcon("wassernapf"),foodIcon=careIcon("futternapf");
 const coinIcon='<img class="pet-coin-icon" src="./assets/haustier/goldmuenze.webp" alt="">';
 const escape=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function mount(root,client,{compact=false}={}){
   if(root.dataset.mounted)return;
   root.dataset.mounted="1";
   let uid=null,data=null,loading=false,generation=0,received=Date.now(),timer=null,previewKey=null,shopCategory='Leckereien',washSelected=false,washOpen=false,selectedItem=null,sceneIds=[],dragActive=false;
   const show=(html)=>{const first=root.hidden;root.innerHTML=html;root.hidden=false;if(first&&!compact&&location.hash==="#studentPet")requestAnimationFrame(()=>root.scrollIntoView({block:"start"}));};
   const hide=()=>{root.hidden=true;root.replaceChildren();data=null;uid=null;previewKey=null;washSelected=false;washOpen=false;selectedItem=null;sceneIds=[];dragActive=false;generation++};
   function effectiveLeft(p){return p.secondsUntilLower==null?null:Math.max(0,p.secondsUntilLower-(data.paused?0:Math.floor((Date.now()-received)/1000)))}
   const statusText=p=>data.paused?"Dein Haustier macht gerade Ferien.":p.stage===0?"Dein Drache schläft tief und fest.":effectiveLeft(p)===0?"Zustand wird aktualisiert …":"Noch "+Math.ceil(effectiveLeft(p)/3600)+" Stunden bis „"+names[p.stage-1]+"“";

   // Clothing and accessories are intentionally suspended; all artwork and outfit code remain available for later.
   const wearablesEnabled=false;
   const categories=wearablesEnabled?["Leckereien","Spielzeug","Kleidung","Accessoires","Kuscheltiere"]:["Leckereien","Spielzeug","Kuscheltiere"];
   const visibleShopItem=i=>!!i&&categories.includes(i.category);
   const furnitureIds=new Set(["leckereientisch","spielzeugkorb"]);
   const requiredFurniture=i=>!i||furnitureIds.has(i.id)?null:i.category==="Leckereien"?"leckereientisch":["Spielzeug","Kuscheltiere"].includes(i.category)?"spielzeugkorb":null;
   const furnitureTitle=id=>id==="leckereientisch"?"Leckereientisch":"Spielzeugkorb";
   const shopIllustrations={leckereientisch:"leckereientisch",spielzeugkorb:"spielzeugkorb",ball:"glitzerball",seifenblasen:"seifenblasen",baukloetze:"baukloetze",schal:"regenbogenschal",muetze:"pudelmuetze",glitzerhausschuhe:"glitzerhausschuhe-flauschig",sonnenbrille:"herzbrille-blau",schleife:"rueckenschleife",kristallarmband:"kristallarmband-hell",erdbeeren:"erdbeerschaelchen",bonbons:"bonbons_kristallschale",lolly:"lolli_glas",cupcake:"cupcake_etagere",hase:"kuschelhase-flauschig",axolotl:"kuschelaxolotl-hellrosa",erdferkel:"kuschelerdferkel-altrosa"};
   function shopIcon(item,cls){
    const art=Object.prototype.hasOwnProperty.call(shopIllustrations,item.id)?shopIllustrations[item.id]:null;
    return '<span class="'+cls+(art?' has-art':'')+'" aria-hidden="true">'+(art?'<img src="./assets/haustier/shop/'+art+'.webp" alt="">':escape(item.icon))+'</span>';
   }
   const ownedIds=()=>new Set((data?.shop?.owned||[]).map(x=>x.id));

   const wearables=new Set(["schleife","schal","glitzerhausschuhe","kristallarmband","sonnenbrille","muetze"]);
   const canUseExtras=()=>data?.pet?.stage===4;
   const catalogItem=id=>data?.shop?.catalog?.find(i=>i.id===id);
   const itemAvailable=id=>{const i=catalogItem(id),o=ownedIds(),needed=requiredFurniture(i);return o.has(id)&&visibleShopItem(i)&&canUseExtras()&&(!needed||o.has(needed));};
   const furnitureOnDisplay=id=>furnitureIds.has(id)&&itemAvailable(id)&&sceneIds.includes(id);
   const canPlaceItem=id=>{const needed=requiredFurniture(catalogItem(id));return itemAvailable(id)&&(!needed||furnitureOnDisplay(needed));};
   const selectionKey=()=>uid?"avanza-pet-scene-v1:"+uid:null;
   function loadScene(){try{const v=JSON.parse(localStorage.getItem(selectionKey())||"[]");sceneIds=Array.isArray(v)?[...new Set(v.filter(x=>typeof x==="string"))].slice(0,30):[];}catch{sceneIds=[];}}
   function saveScene(){try{const key=selectionKey();if(key)localStorage.setItem(key,JSON.stringify(sceneIds));}catch{}}
   function reconcileScene(){if(!data?.shop)return;const o=ownedIds();const old=sceneIds.filter(id=>wearables.has(id)&&o.has(id));sceneIds=[...new Set([...old,...data.shop.owned.filter(i=>i.placed&&o.has(i.id)).map(i=>i.id)])];saveScene();if(selectedItem&&!canPlaceItem(selectedItem))selectedItem=null;}
   const equipped=()=>wearablesEnabled&&canUseExtras()?sceneIds.filter(id=>wearables.has(id)&&itemAvailable(id)):[];
   const placed=()=>canUseExtras()?sceneIds.filter(id=>!wearables.has(id)&&itemAvailable(id)):[];
   function itemArt(id,cls){const i=catalogItem(id);return i?shopIcon(i,cls):"";}
   function dragonArt(s,compactArt=false){
     const e=equipped(),isDressed=e.length>0,cls=compactArt?"pet-preview-image":"pet-dragon-img";
     return '<div class="pet-dragon-art'+(isDressed?" pet-dragon-dressed":"")+(compactArt?" pet-preview-art":"")+'" data-outfit="'+escape(e.join(","))+'" data-stage="'+s+'"><img class="'+cls+'" src="'+images[s]+'" alt="'+escape(names[s])+'er Drache">'+(isDressed?'<canvas class="pet-outfit-canvas" width="340" height="286" role="img" aria-label="Drache mit seiner ausgewählten Kleidung"></canvas>':'')+'</div>';
   }
   function bindOutfit(){const art=root.querySelector(".pet-dragon-art"),c=art?.querySelector("canvas");if(c&&!c.dataset.started&&window.AvanzaPetOutfits){c.dataset.started="1";window.AvanzaPetOutfits.attach(c,equipped());}}
   function furnitureHtml(kind){
     if(!furnitureOnDisplay(kind))return "";
     const table=kind==="leckereientisch", file="./assets/haustier/shop/"+kind+".webp";
     const slots=table?{erdbeeren:[18,43,23],bonbons:[39,45,23],lolly:[60,45,24],cupcake:[81,43,24]}:
       {ball:[67,36,28],seifenblasen:[69,28,20],baukloetze:[39,38,35],hase:[27,31,34],axolotl:[53,31,31],erdferkel:[80,30,35]};
     const contents=placed().filter(id=>requiredFurniture(catalogItem(id))===kind&&slots[id]).map(id=>{
       const [x,y,size]=slots[id];const behind=!table&&["ball","baukloetze"].includes(id),front=!table&&id==="seifenblasen";return '<button class="pet-furniture-item'+(behind?' pet-in-back':front?' pet-in-front':'')+'" type="button" data-return-item="'+escape(id)+'" style="--slot-x:'+x+'%;--slot-y:'+y+'%;--slot-size:'+size+'%" title="Vom Möbelstück nehmen" aria-label="'+escape(catalogItem(id).title)+' zurücklegen">'+itemArt(id,"pet-furniture-icon")+'</button>';
     }).join("");
     return '<div class="pet-furniture '+(table?'pet-snack-table':'pet-toy-basket')+'" data-furniture="'+kind+'" role="group" tabindex="0" aria-label="'+furnitureTitle(kind)+' – zum Zurücknehmen in den Shop ziehen"><img class="pet-furniture-base" src="'+file+'" alt="'+furnitureTitle(kind)+'">'+contents+(table?'':'<img aria-hidden="true" class="pet-basket-front" src="'+file+'" alt="">')+'</div>';
   }
   function selectExtra(id,scrollToScene=false){
     if(loading||!canPlaceItem(id)||data.paused)return;
     selectedItem=id;
     root.querySelectorAll("[data-shop-place]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.shopPlace===id||sceneIds.includes(b.dataset.shopPlace))));
     root.querySelectorAll("[data-furniture]").forEach(el=>el.classList.toggle("pet-target-ready",el.dataset.furniture===requiredFurniture(catalogItem(id))));
     root.querySelector(".pet-picture")?.classList.toggle("pet-target-ready",furnitureIds.has(id));
     const hint=root.querySelector("[data-item-hint]");if(hint)hint.textContent="Tippe auf das Haustierbild oder ziehe das Extra dorthin.";
     if(scrollToScene)root.querySelector(".pet-picture")?.scrollIntoView?.({behavior:"smooth",block:"center"});
   }
   function useExtra(id){
     if(loading||!canPlaceItem(id)||data.paused)return;selectedItem=null;void act("place",undefined,id);
   }
   function returnExtra(id){if(loading||!itemAvailable(id)||data.paused)return;selectedItem=null;void act("return",undefined,id);}
   function bindScene(){
     const target=root.querySelector(".pet-picture");if(!target||!canUseExtras())return;
     target.addEventListener("click",()=>{if(selectedItem)useExtra(selectedItem);});
     root.querySelectorAll("[data-furniture]").forEach(zone=>{
       const id=zone.dataset.furniture,matches=()=>selectedItem&&(zone.dataset.furniture===requiredFurniture(catalogItem(selectedItem))||furnitureIds.has(selectedItem));
       if(matches())zone.classList.add("pet-target-ready");
       zone.addEventListener("keydown",ev=>{if(ev.target===zone&&(ev.key==="Enter"||ev.key===" ")){ev.preventDefault();if(matches())useExtra(selectedItem);else if(!selectedItem)returnExtra(id);}});
       bindDrag(zone,id,{
         allowed:e=>!loading&&!data.paused&&!selectedItem&&furnitureOnDisplay(id)&&!e.target?.closest?.("[data-return-item]"),
         target:()=>root.querySelector(".pet-shop"),
         onStart:()=>root.querySelector(".pet-shop")?.classList.add("pet-return-target"),
         onFinish:()=>root.querySelector(".pet-shop")?.classList.remove("pet-return-target"),
         onDrop:()=>{shopCategory=catalogItem(id).category;returnExtra(id);}
       });
     });
     root.querySelectorAll("[data-return-item]").forEach(b=>b.addEventListener("click",ev=>{ev.stopPropagation();if(selectedItem&&selectedItem!==b.dataset.returnItem)useExtra(selectedItem);else returnExtra(b.dataset.returnItem);}));
   }
   function bindDrag(el,id,{allowed,target,onStart,onFinish,onDrop}){
     let start=null,ghost=null,suppressUntil=0,frame=null,lastY=0;
     function cleanup(){const dragging=!!ghost;ghost?.remove();ghost=null;start=null;if(dragging){dragActive=false;onFinish?.();}if(frame!==null){cancelAnimationFrame(frame);frame=null;}}
     function autoScroll(){if(!ghost)return;const edge=70,h=window.innerHeight;let dy=lastY<edge?-Math.min(18,(edge-lastY)/3):lastY>h-edge?Math.min(18,(lastY-h+edge)/3):0;if(dy)window.scrollBy(0,dy);frame=requestAnimationFrame(autoScroll);}
     el.addEventListener("pointerdown",e=>{if(e.button!==0||el.disabled||!allowed(e))return;start={x:e.clientX,y:e.clientY,pointer:e.pointerId};try{el.setPointerCapture(e.pointerId);}catch{}});
     el.addEventListener("pointermove",e=>{
       if(!start||e.pointerId!==start.pointer)return;
       if(!ghost&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>9){
         onStart?.();dragActive=true;ghost=document.createElement("div");ghost.className="pet-drag-ghost"+(furnitureIds.has(id)?" pet-furniture-drag":"");ghost.innerHTML=itemArt(id,"pet-drag-art");document.body.append(ghost);lastY=e.clientY;frame=requestAnimationFrame(autoScroll);
       }
       if(ghost){e.preventDefault();lastY=e.clientY;ghost.style.left=e.clientX+"px";ghost.style.top=e.clientY+"px";}
     });
     el.addEventListener("pointerup",e=>{if(!start||e.pointerId!==start.pointer)return;const wasDrag=!!ghost,rect=target()?.getBoundingClientRect();cleanup();if(wasDrag){suppressUntil=Date.now()+500;if(rect&&e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom)onDrop();}});
     el.addEventListener("pointercancel",cleanup);el.addEventListener("lostpointercapture",cleanup);
     return ()=>Date.now()<suppressUntil;
   }
   function bindShopPlacement(el){
     if(!el)return;
     el.querySelectorAll("[data-shop-place]").forEach(b=>{
       const id=b.dataset.shopPlace, suppressed=bindDrag(b,id,{
         allowed:()=>!loading&&!data.paused&&canPlaceItem(id)&&!sceneIds.includes(id),
         target:()=>root.querySelector(".pet-picture"),
         onStart:()=>selectExtra(id),
         onDrop:()=>useExtra(id)
       });
       b.addEventListener("click",()=>{if(suppressed()||loading||!itemAvailable(id)||data.paused)return;if(sceneIds.includes(id))returnExtra(id);else selectExtra(id,true);});
     });
   }
   async function showSnack(id){const target=root.querySelector(".pet-picture");if(!target||!catalogItem(id))return;const snack=document.createElement("div");snack.className="pet-snack-effect";snack.innerHTML=itemArt(id,"pet-snack-art")+'<span>♥</span>';target.append(snack);await new Promise(resolve=>setTimeout(resolve,900));snack.remove();}

   function shopCards(){
    if(!data?.shop)return "";
    const sh=data.shop, owned=ownedIds();
    return sh.catalog.filter(i=>visibleShopItem(i)&&(i.category===shopCategory||(shopCategory==="Kuscheltiere"&&i.id==="spielzeugkorb"))).sort((a,b)=>Number(furnitureIds.has(b.id))-Number(furnitureIds.has(a.id))||a.price-b.price).map(i=>{
      const have=owned.has(i.id), needed=requiredFurniture(i), locked=needed&&!owned.has(needed), can=sh.unlocked&&!have&&!locked&&sh.bonusCoins>=i.price&&data.pet?.balance>=i.price;
      const furniture=furnitureIds.has(i.id), inScene=sceneIds.includes(i.id), ready=itemAvailable(i.id)&&!data.paused&&(inScene||canPlaceItem(i.id)), needsPlacement=needed&&owned.has(needed)&&!furnitureOnDisplay(needed);
      const price='<span class="pet-shop-price">'+coinIcon+' '+i.price+' '+(i.price===1?'Münze':'Münzen')+'</span>';
      const label=!ready?(locked?'🔒 Erst '+furnitureTitle(needed):canUseExtras()&&needsPlacement?'Erst '+furnitureTitle(needed)+' aufstellen':'Im Besitz'):furniture?(inScene?'✓ Aufgestellt · Zurücknehmen':'Im Besitz · Aufstellen'):inScene?'✓ '+(needsPlacement?'Verstaut':needed==="leckereientisch"?'Auf dem Tisch':'Im Korb')+' · Zurücknehmen':needed==="leckereientisch"?'Auf den Tisch stellen':'In den Korb legen';
      if(have)return '<div class="pet-shop-item pet-owned-item'+(furniture?' pet-furniture-card':'')+'"><button type="button" class="pet-shop-placement'+(inScene?' pet-on-display':'')+'" data-shop-place="'+escape(i.id)+'" aria-pressed="'+(selectedItem===i.id||inScene)+'"'+(ready?'':' disabled')+'>'+shopIcon(i,"pet-shop-icon")+'<strong>'+escape(i.title)+'</strong>'+price+'<span class="pet-placement-label">'+escape(label)+'</span></button></div>';
      return '<div class="pet-shop-item'+(furniture?' pet-furniture-card':'')+(locked&&!have?' pet-item-locked':'')+'">'+shopIcon(i,"pet-shop-icon")+'<strong>'+escape(i.title)+'</strong>'+price+'<button type="button" data-shop-action="buy" data-item="'+escape(i.id)+'"'+(can?'':' disabled')+'>'+(have?'Im Besitz':locked?'🔒 Erst '+furnitureTitle(needed):'Kaufen')+'</button></div>';
    }).join("");
   }
   function shopHtml(){
    if(!data?.shop)return "";
    const sh=data.shop,p=data.pet;
    let hint=sh.unlocked?"Wähle ein Extra für deinen Drachen.":!p?"Nimm zuerst deinen Drachen auf.":data.paused?"Der Shop macht Ferien.":p.stage!==4?"Erst Wasser, Futter und den Kuschelelefanten vollständig versorgen.":data.testMode?"Spende insgesamt mehr als 18 Testmünzen, um Extras zu kaufen.":"Erspiele mehr als 18 Münzen in dieser Woche.";
    let status=sh.unlocked?(data.testMode?"Testmodus · Freigeschaltet":"Freigeschaltet"):"🔒 Noch gesperrt";
    let last=sh.lastSales?.[0];
    return '<section class="pet-shop" aria-label="Haustiershop"><div class="pet-shop-head"><div><h3>Haustiershop</h3><span class="pet-shop-locked">'+escape(status)+'</span></div><strong>'+coinIcon+' '+sh.bonusCoins+' '+(sh.bonusCoins===1?'Extramünze':'Extramünzen')+'</strong></div><p class="pet-shop-hint">'+escape(hint)+'<br>'+(data.testMode?"Im Testmodus gelten gespendete Münzen für die Shopfreigabe.":"Extras gibt es für Lernzeit über 90 Minuten pro Woche.")+'</p>'+
      '<div class="pet-shop-tabs" role="group" aria-label="Shop-Rubriken">'+categories.map(c=>'<button type="button" data-shop-category="'+escape(c)+'" aria-pressed="'+(shopCategory===c)+'">'+escape(c)+'</button>').join("")+'</div><p class="pet-shop-use-hint" data-item-hint aria-live="polite">'+(canUseExtras()?"Gekaufte Extras antippen oder zum Haustierbild ziehen. Tisch und Korb kannst du zurück in den Shop ziehen.":"Deine gekauften Extras kannst du wieder platzieren, sobald dein Drache überglücklich ist.")+'</p><div class="pet-shop-catalog">'+shopCards()+'</div><p class="pet-shop-feedback" aria-live="polite"></p>'+
      (last?'<p class="pet-shop-hint">Zuletzt zurückverkauft: '+escape(last.title)+' · +'+last.coins+' '+coinIcon+' für die Grundversorgung.</p>':'')+'</section>';
   }
   function bindShop(){
    root.querySelectorAll("[data-shop-category]").forEach(b=>b.addEventListener("click",()=>{
      shopCategory=b.dataset.shopCategory;
      root.querySelectorAll("[data-shop-category]").forEach(el=>el.setAttribute("aria-pressed",String(el.dataset.shopCategory===shopCategory)));
      const grid=root.querySelector(".pet-shop-catalog");if(grid)grid.innerHTML=shopCards();bindShopActions(grid);
    }));
    bindShopActions(root);
   }
   function bindShopActions(el){if(!el)return;el.querySelectorAll("[data-shop-action]").forEach(b=>b.onclick=()=>void act(b.dataset.shopAction,undefined,b.dataset.item));bindShopPlacement(el);}
   function washReady(p){return !!(p?.elephantOwned&&!p.elephantClean&&!data.paused&&p.water===6&&p.food===6&&p.balance>=6);}
   function washHtml(p){
     if(!p.elephantOwned)return '<section class="pet-wash-station pet-wash-locked" aria-label="Waschmaschine"><img class="pet-wash-locked-img" src="./assets/haustier/waschmaschine.webp" alt=""><div><strong>Waschmaschine</strong><p>🔒 Nach dem Kauf des Kuschelelefanten verfügbar.</p><span>'+coinIcon+' 6 Münzen pro Wäsche</span></div></section>';
     const can=washReady(p), selected=can&&washSelected;
     const hint=p.elephantClean?"Dein Kuschelelefant ist sauber.":data.paused?"Dein Haustier macht gerade Ferien.":p.water!==6||p.food!==6?"Versorge zuerst Wasser und Futter.":p.balance<6?"Noch "+(6-p.balance)+" Münzen bis zur nächsten Wäsche.":selected?"Tippe auf die Waschmaschine, um die Wäsche zu starten.":"Tippe den Elefanten an oder ziehe ihn in die Waschmaschine.";
     return '<section class="pet-wash-station'+(selected?' pet-wash-selected':'')+(p.elephantClean?' pet-wash-clean':'')+'" aria-label="Kuschelelefant waschen"><div class="pet-wash-head"><strong>Waschmaschine</strong><span>'+coinIcon+' 6 Münzen</span></div><div class="pet-wash-scene"><button type="button" class="pet-wash-plush" data-wash-plush aria-pressed="'+selected+'" aria-label="Kuschelelefant auswählen" draggable="'+can+'"'+(can?'':' disabled')+'>'+elephantIcon+'<span>Kuschelelefant</span></button><span class="pet-wash-arrow" aria-hidden="true">→</span><button type="button" class="pet-wash-machine" data-wash-machine aria-label="Kuschelelefant waschen, 6 Münzen"'+(selected?'':' disabled')+'><span class="pet-wash-machine-art"><img class="pet-wash-machine-img" src="./assets/haustier/waschmaschine.webp" alt=""><span class="pet-wash-drum" aria-hidden="true">'+elephantIcon+'<i></i><i></i><i></i></span></span><span>Waschen</span></button></div><p class="pet-wash-status" aria-live="polite">'+escape(hint)+'</p></section>';
   }
   function bindWash(){
     const station=root.querySelector(".pet-wash-station");
     if(!station)return;
     const plush=station.querySelector("[data-wash-plush]"),machine=station.querySelector("[data-wash-machine]"),hint=station.querySelector(".pet-wash-status");
     if(!plush||!machine||!hint)return;
     const select=()=>{
       if(loading||!washReady(data?.pet))return;
       washSelected=true;
       station.classList.add("pet-wash-selected");
       plush.setAttribute("aria-pressed","true");machine.disabled=false;
       hint.textContent="Tippe auf die Waschmaschine, um die Wäsche zu starten.";
     };
     const start=()=>{if(!loading&&washSelected&&washReady(data?.pet))void act("elephant");};
     plush.addEventListener("click",select);
     plush.addEventListener("dragstart",e=>{if(loading||!washReady(data?.pet)){e.preventDefault();return;}select();e.dataTransfer.setData("text/plain","avanza-wash-elephant");e.dataTransfer.effectAllowed="move";});
     machine.addEventListener("click",start);
     machine.addEventListener("dragover",e=>{if(washSelected&&washReady(data?.pet)){e.preventDefault();e.dataTransfer.dropEffect="move";}});
     machine.addEventListener("drop",e=>{if(e.dataTransfer.getData("text/plain")==="avanza-wash-elephant"){e.preventDefault();start();}});
   }

   function testPanelHtml(p,open){
     if(!data?.testMode||!p)return "";
     const plus=[1,3,6,18].map(n=>'<button type="button" class="pet-test-add" data-test-action="test_add_'+n+'" aria-label="'+n+' Testmünzen spenden">'+coinIcon+' +'+n+'</button>').join("");
     return '<details class="pet-test-panel"'+(open?' open':'')+'><summary>'+coinIcon+' <strong>Münzspender · Testkonto</strong></summary><div class="pet-test-content"><div class="pet-test-totals"><span>Testmünzen gespendet: <strong>'+escape(data.testCoinsEarned??0)+'</strong></span><span>Echte Wochenmünzen: <strong>'+p.weeklyCoins+'</strong></span></div><div class="pet-test-adds">'+plus+'</div><div class="pet-test-subtract"><button type="button" data-test-action="test_sub_1"'+(p.balance<1?' disabled':'')+'>−1 Münze</button><button type="button" data-test-action="test_sub_6"'+(p.balance<1?' disabled':'')+'>−6 Münzen</button><button type="button" data-test-action="test_zero"'+(p.balance<1?' disabled':'')+'>Münzkonto leeren</button></div><div class="pet-test-state"><button type="button" data-test-action="test_decay"'+(p.stage===0?' disabled':'')+'>Zustand eine Stufe zurück</button><button type="button" data-test-action="test_reset">Von vorne beginnen</button></div><p>Nur dein Testkonto. Die echten Lernzeiten und Noten bleiben unverändert.</p><div class="pet-test-status" role="status" aria-live="polite"></div></div></details>';
   }
   function bindTestPanel(){root.querySelectorAll("[data-test-action]").forEach(b=>b.addEventListener("click",()=>{
     if(!data?.testMode||loading)return;const action=b.dataset.testAction;
     if(action==="test_reset"&&!window.confirm("Takita wieder schlafen lassen? Testmünzen, Versorgung und Shopartikel werden zurückgesetzt. Der Name, echte Lernzeiten und Noten bleiben erhalten."))return;
     void act(action);
   }));}
   async function showTestCoin(action){
     const n=Number(action.slice("test_add_".length));const el=root.querySelector(".pet-coins");if(!el||!n)return;
     const coin=document.createElement("span");coin.className="pet-test-flying-coin";coin.innerHTML=coinIcon+' +'+n;el.append(coin);await new Promise(resolve=>setTimeout(resolve,480));coin.remove();
   }
   function testMessage(action){const n=root.querySelector(".pet-test-status");if(!n)return;const added=action.startsWith("test_add_")?action.slice(9):null;n.textContent=data.error||(added?"+"+added+" Testmünzen":action==="test_reset"?"Takita ist wieder im Startzustand.":action==="test_decay"?"Zum vorherigen Zustand gewechselt.":action==="test_zero"?"Münzkonto geleert.":"Münzen abgezogen.");}
   function render(){
    if(!data?.enabled){root.hidden=true;root.replaceChildren();previewKey=null;return;}
    reconcileScene();
    if(compact){
      const p=data.pet,s=p?.stage??0,key=JSON.stringify([p?.name,s,p?.balance,data.paused,equipped()]);
      if(!root.hidden&&previewKey===key)return;
      previewKey=key;
      const prev=root.querySelector('.pet-dragon-art');
      show('<a class="pet-preview-link" href="./konto.html?bereich=haustier&v=20261223-moebel-verschieben">'+dragonArt(s,true)+'<span class="pet-preview-copy"><span class="pet-preview-title">Mein Haustier</span><strong>'+escape(p?.name||'Dein kleiner Drache')+'</strong><span class="pet-preview-status">'+(p?icons[s]+' '+names[s]:'Gib deinem Drachen einen Namen')+'</span></span><span class="pet-preview-right">'+(p?'<span class="pet-preview-coins">'+coinIcon+' '+p.balance+'</span>':'')+'<span class="pet-preview-cta">'+(p?'Versorgen':'Aufnehmen')+' →</span></span></a>');
      const current=root.querySelector('.pet-dragon-art');if(prev&&current&&prev.dataset.stage===current.dataset.stage&&prev.dataset.outfit===current.dataset.outfit)current.replaceWith(prev);
      bindOutfit();
      return;
    }
    if(!data.pet){
      show('<h2>Dein Haustier</h2><div class="pet-picture"><img src="'+images[0]+'" alt="Ein schlafender kleiner Drache"></div><form class="pet-name-form"><label>Wie soll dein Drache heißen?<input name="name" required minlength="1" maxlength="24" autocomplete="off" placeholder="Gib deinem Drachen einen Namen"></label><button class="pet-primary" type="submit">Drache aufnehmen</button></form><p class="pet-note" aria-live="polite"></p>'+shopHtml());
      root.querySelector("form").addEventListener("submit",e=>{e.preventDefault();const n=new FormData(e.target).get("name");if(String(n).trim())void act("create",String(n));});
      bindShop();
      return;
    }
    const p=data.pet,s=p.stage;if(!p.elephantOwned){washOpen=false;washSelected=false;}
    const bar=names.map((n,i)=>'<div class="pet-segment" '+(i===s?'aria-current="true"':'')+'><span class="pet-icon">'+icons[i]+'</span><span class="pet-label">'+(i===0?"Schlaf":n)+'</span><div class="pet-track"><i style="background:'+colors[i]+';width:'+(i<s?100:i>s?0:s===0?100:Math.max(0,Math.min(100,effectiveLeft(p)/p.stageDurationSeconds*100)))+'%"></i></div></div>').join("");
    const meter=(name,v,c,icon="")=>'<div class="pet-meter"><div class="pet-line"><span class="pet-meter-label">'+icon+escape(name)+'</span><span>'+v+' / 6</span></div><div class="pet-track" role="progressbar" aria-label="'+escape(name)+'" aria-valuenow="'+v+'" aria-valuemax="6" aria-valuemin="0"><i style="width:'+v/6*100+'%;background:'+c+'"></i></div></div>';
    const up=s===4?'Dein Drache ist überglücklich!':'↗ Noch '+p.careCoins+' Münzen bis „'+names[p.nextStage]+'“';
    const practice=s===4?'Die Versorgung ist vollständig.':p.missingCoins>0?p.practiceMinutes+" Minuten Übungszeit fehlen.":"Du hast genug Münzen. Jetzt kannst du deinen Drachen versorgen.";
    const disabled=b=>b?' disabled':'', frozen=data.paused;
    // Keep the existing img element when the state has not changed so GIF/WebP loops are not restarted by polling.
    const prev=root.querySelector(".pet-picture .pet-dragon-art"), renameOpen=root.querySelector(".pet-rename")?.open, testOpen=root.querySelector(".pet-test-panel")?.open??true;
    show('<header class="pet-line pet-header"><div><span class="pet-sub">Mein Drache</span><h2>'+escape(p.name)+'</h2><strong style="color:'+colors[s]+'">'+icons[s]+' '+names[s]+'</strong></div><strong class="pet-coins" aria-label="Münzkonto">'+coinIcon+' '+p.balance+'</strong></header>'+
    testPanelHtml(p,testOpen)+'<details class="pet-details pet-rename"'+(renameOpen?' open':'')+'><summary>✏️ Namen ändern</summary><form class="pet-name-form"><label>Neuer Name<input name="name" maxlength="24" required value="'+escape(p.name)+'"></label><button type="submit">Speichern</button></form></details>'+
    '<div class="pet-segments" aria-label="Zustandsbalken">'+bar+'</div><div class="pet-state-info"><div class="pet-info pet-up"><strong>'+escape(up)+'</strong><span>'+escape(practice)+'</span></div><div class="pet-info pet-down"><strong data-pet-countdown>'+escape(statusText(p))+'</strong><span>Wenn du dein Haustier nicht weiter versorgst.</span></div></div>'+
    meter("Wasser",p.water,"#58ace0",waterIcon)+meter("Futter",p.food,"#eda456",foodIcon)+meter("Kuscheltier",p.elephantClean?6:0,"#e780b0",elephantIcon)+
    '<div class="pet-actions"><button type="button" class="pet-primary" data-action="water"'+disabled(frozen||p.water===6||p.balance<1)+'>'+waterIcon+'<span>Wasser geben · '+coinIcon+' 1 Münze</span></button><button type="button" class="pet-primary" data-action="food"'+disabled(frozen||p.food===6||p.balance<1)+'>'+foodIcon+'<span>Füttern · '+coinIcon+' 1 Münze</span></button>'+(!p.elephantOwned?'<button type="button" class="pet-primary pet-elephant-action" data-action="elephant"'+disabled(frozen||p.water!==6||p.food!==6||p.balance<6)+'>'+elephantIcon+'<span>Kuschelelefant kaufen · '+coinIcon+' 6 Münzen</span></button>':'<button type="button" class="pet-primary pet-wash-toggle" data-wash-toggle aria-expanded="'+washOpen+'" aria-controls="petWashPanel">'+careIcon("waschmaschine")+'<span>Waschmaschine · '+coinIcon+' 6 Münzen</span><span class="pet-wash-chevron" aria-hidden="true">'+(washOpen?'▴':'▾')+'</span></button>')+'</div>'+(p.elephantOwned&&washOpen?'<div id="petWashPanel">'+washHtml(p)+'</div>':'')+
    '<p class="pet-note" aria-live="polite"></p><p class="pet-foot">'+(data.testMode?'Testmodus: Testmünzen zählen nicht als Lernzeit. Echte Wochenmünzen: '+p.weeklyCoins+' '+coinIcon+'.':'Pro 5 zusammenhängenden aktiven Lernminuten erhältst du automatisch eine Münze. Diese Woche: '+p.weeklyCoins+' '+coinIcon+'.')+'</p>'+ 
    '<div class="pet-picture'+(s===4?' pet-play-scene':'')+(s===4&&[...furnitureIds].some(furnitureOnDisplay)?' pet-has-furniture':'')+'">'+dragonArt(s)+furnitureHtml('leckereientisch')+furnitureHtml('spielzeugkorb')+'</div>'+shopHtml());
    const current=root.querySelector(".pet-picture .pet-dragon-art");if(prev&&current&&prev.dataset.stage===current.dataset.stage&&prev.dataset.outfit===current.dataset.outfit)current.replaceWith(prev);
    bindOutfit();
    bindScene();
    root.querySelectorAll("[data-action]").forEach(b=>b.addEventListener("click",()=>void act(b.dataset.action)));
    root.querySelector("form").addEventListener("submit",e=>{e.preventDefault();void act("rename",String(new FormData(e.target).get("name")))});
    bindShop();
    root.querySelector("[data-wash-toggle]")?.addEventListener("click",()=>{if(loading)return;washOpen=!washOpen;if(!washOpen)washSelected=false;render();});
    bindWash();
    bindTestPanel();
   }
   function message(text){const n=root.querySelector(".pet-note");if(n)n.textContent=text||"";}
   async function act(action,name,item){
    if(loading||!uid)return;
    const gen=generation,owner=uid,wasWash=action==="elephant"&&data?.pet?.elephantOwned;
    loading=true;
    if(action!=="get")root.querySelectorAll("button,input").forEach(el=>el.disabled=true);
    try{
      const current=(await client.auth.getSession()).data?.session?.user?.id;
      if(current!==owner||gen!==generation)return;
      const r=await client.functions.invoke("student-pet",{body:{action,name,item}});
      if(gen!==generation||(await client.auth.getSession()).data?.session?.user?.id!==owner)return;
      if(r.error||!r.data)throw Error("Haustier momentan nicht erreichbar.");
      data=r.data;received=Date.now();
      if(action.startsWith("test_add_")&&!data.error){await showTestCoin(action);if(gen!==generation)return;}
      if(action==="consume"&&!data.error&&item){await showSnack(item);if(gen!==generation)return;}
      if(wasWash&&!data.error&&data.pet?.elephantClean){
        message("🫧 Der Elefant wird gewaschen …");
        washSelected=false;
        const station=root.querySelector(".pet-wash-station");
        if(station){
          station.classList.add("pet-wash-active");
          station.classList.remove("pet-wash-selected");
          const status=station.querySelector(".pet-wash-status");if(status)status.textContent="Der Elefant wird gewaschen …";
          await new Promise(resolve=>setTimeout(resolve,2500));
          station.classList.remove("pet-wash-active");
        }
        if(gen!==generation)return;
      }
      // Avoid replacing a name input while the student is typing.
      if(action!=="get"||!root.querySelector("form")||!data.enabled||(data.pet&&!root.querySelector(".pet-header"))||(data.pet&&!root.querySelector("input:focus")))render();
      if(action.startsWith("test_")){testMessage(action);message(data.error||"");}
      else if(action==="buy"||action==="consume"||action==="place"||action==="return"){const msg=root.querySelector(".pet-shop-feedback");if(msg)msg.textContent=data.error||(action==="buy"?(furnitureIds.has(item)?"Gekauft! Ziehe das Möbelstück jetzt zum Haustierbild.":"Gekauft! Ziehe dein Extra jetzt direkt aus dem Shop zum Haustierbild."):"");message(data.error||"");}
      else if(data.error)message(data.error);
      else if(action!=="get"){if(action==="rename"){const box=root.querySelector(".pet-rename");if(box)box.open=false;message("Der neue Name wurde gespeichert.");}else message(wasWash?"Dein Elefant ist wieder sauber!":"Gespeichert.");}
    }catch(e){if(gen===generation){if(data?.enabled){render();message("Verbindung unterbrochen. Versuche es gleich erneut.");}else root.hidden=true;}}
    finally{loading=false;if(gen!==generation&&uid)void act("get");}
   }
   function refresh(userId){if(!userId){hide();return;}if(uid!==userId){hide();uid=userId;loadScene();}void act("get")}
   function tick(){
    if(!uid||document.visibilityState==="hidden"||loading||dragActive||data?.enabled===false||(compact&&root.closest(".card.hidden")))return;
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
