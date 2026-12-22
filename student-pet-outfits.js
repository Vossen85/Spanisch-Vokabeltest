/* Avanza: the original 9 happy dragon frames, with individually anchored shop items. */
(()=>{
 const W=302,H=238,OX=19,OY=40,CW=340,CH=286;
 const ids=['schleife','schal','glitzerhausschuhe','kristallarmband','sonnenbrille','muetze'];
 const assets={schleife:'rueckenschleife',schal:'regenbogenschal',glitzerhausschuhe:'glitzerhausschuhe-flauschig',kristallarmband:'kristallarmband-hell',sonnenbrille:'herzbrille-blau',muetze:'pudelmuetze'};
 // x/y = midpoint between the eyes; angle follows the individual pose, including the hug.
 // Other anchors: left wrist, left and right foot, left visible shoulder, neck boundary.
 const poses=[
  [164,88,-3, 140,166, 127,209,234,207, 97,133,145,143],
  [156,84,-5, 132,165, 115,209,224,208, 91,130,137,142],
  [145,81,-6, 124,165, 107,209,219,208, 81,130,126,140],
  [168,75,-8, 139,169, 124,208,228,208, 91,134,144,141],
  [151,71,-18, 123,160, 116,207,215,209, 77,132,132,132],
  [129,79,-34, 111,160, 115,204,205,204, 67,136,117,131],
  [154,87,-25, 144,163, 136,207,229,209, 85,143,141,144],
  [148,89,-11, 130,166, 114,209,224,209, 81,137,128,144],
  [131,88,-5, 111,167, 98,208,213,209, 67,135,112,144]
 ];
 const bounds={sonnenbrille:[5,43,182,102],schal:[6,12,180,174],muetze:[13,2,162,189],kristallarmband:[19,24,155,136],schleife:[2,26,187,147]};
 function layer(ctx,img,id,x,y,w,h,angle=0){if(!img)return;const b=bounds[id];ctx.save();ctx.translate(x,y);ctx.rotate(angle*Math.PI/180);ctx.drawImage(img,...b,-w/2,-h/2,w,h);ctx.restore();}
 // Only the foreground slipper of the existing shop illustration is used, mirrored on the second paw.
 // A polygon follows its outline and excludes the second shoe in that product image.
 function slipper(ctx,img,x,y,mirror){if(!img)return;ctx.save();ctx.translate(x,y);ctx.rotate((mirror?10:-10)*Math.PI/180);ctx.scale(mirror?-1:1,1);ctx.translate(-26,-22);ctx.scale(53/147,44/94);ctx.translate(-34,-43);ctx.beginPath();[[34,94],[47,78],[74,62],[109,48],[142,43],[172,60],[182,81],[176,101],[151,118],[108,135],[72,137],[45,128],[34,112]].forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.clip();ctx.drawImage(img,0,0);ctx.restore();}
 function drawFrame(ctx,sheet,art,selected,f){const p=poses[f], [x,y,a,wx,wy,lx,ly,rx,ry,bx,by,nx,ny]=p;const has=id=>selected.includes(id)&&art[id];ctx.clearRect(0,0,CW,CH);ctx.save();ctx.translate(OX,OY);
   // The bow sits behind the left shoulder: only its visible loops peek out from behind the dragon.
   if(has('schleife'))layer(ctx,art.schleife,'schleife',bx-23,by-9,66,50,-15+a/3);
   ctx.drawImage(sheet,(f%3)*W,Math.floor(f/3)*H,W,H,0,0,W,H);
   // The elephant covers the middle of the scarf. Clip to the visible neck/shoulder area.
   if(has('schal')){ctx.save();ctx.beginPath();ctx.moveTo(nx-55,ny-11);ctx.lineTo(nx+33,ny-11);ctx.lineTo(nx+24,ny+3);ctx.lineTo(nx-12,ny+7);ctx.lineTo(nx-21,ny+40);ctx.lineTo(nx-46,ny+40);ctx.closePath();ctx.clip();layer(ctx,art.schal,'schal',nx-8,ny+12,89,71,a/2);ctx.restore();}
   if(has('glitzerhausschuhe')){slipper(ctx,art.glitzerhausschuhe,lx,ly,false);if(f!==5&&f!==6)slipper(ctx,art.glitzerhausschuhe,rx,ry,true);}
   if(has('kristallarmband'))layer(ctx,art.kristallarmband,'kristallarmband',wx,wy,22,32,-21+a/3);
   if(has('sonnenbrille'))layer(ctx,art.sonnenbrille,'sonnenbrille',x,y-2,115,67,a);
   if(has('muetze'))layer(ctx,art.muetze,'muetze',x+Math.sin(a*Math.PI/180)*63,y-Math.cos(a*Math.PI/180)*63,105,85,a);
   ctx.restore();
 }
 const cache=new Map();function getImage(url){if(!cache.has(url))cache.set(url,new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>{cache.delete(url);reject(Error('Bild konnte nicht geladen werden'));};i.src=url;}));return cache.get(url);}
 async function attach(canvas,selected){try{const art={};const [sheet]=await Promise.all([getImage('./assets/haustier/uebergluecklich-atlas.webp'),...selected.filter(id=>assets[id]).map(async id=>{art[id]=await getImage('./assets/haustier/shop/'+assets[id]+'.webp');})]);if(!canvas.isConnected)return;const ctx=canvas.getContext('2d');if(!ctx)return;let start=performance.now(),last=-1;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;function tick(now){if(!canvas.isConnected)return;const f=reduced?0:Math.floor((now-start)/200)%9;if(f!==last){drawFrame(ctx,sheet,art,selected,f);last=f;canvas.classList.add('pet-outfit-ready');}if(!reduced)requestAnimationFrame(tick);}tick(start);}catch(e){console.warn('Haustier-Kleidung:',e);}}
 globalThis.AvanzaPetOutfits={attach,drawFrame,ids,assets,width:CW,height:CH};
})();
