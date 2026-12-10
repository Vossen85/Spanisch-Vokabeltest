window.AvanzaAuth=(function createAuthHelper(){
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 async function readSession(client){
  let last;
  for(let i=0;i<3;i++){
   try{const r=await client.auth.getSession();if(!r.error)return r.data?.session||null;last=r.error;if(r.error.name==="AuthSessionMissingError")return null;}catch(e){last=e}
   if(i<2)await pause(400*(i+1));
  }
  throw last||Error("Anmeldung momentan nicht erreichbar.");
 }
 async function profile(client,uid){
  let last;
  for(let i=0;i<3;i++){
   try{const {data,error}=await client.functions.invoke("student-progress",{body:{action:"me"}});if(!error&&!data?.error&&data?.ok){const current=await readSession(client);if(current?.user?.id!==uid)throw Error("Anmeldung hat sich geändert.");return data;}last=error||Error(data?.error||"Schülerkonto nicht erreichbar.");}catch(e){last=e}
   if(i<2)await pause(500*(i+1));
  }
  throw last||Error("Schülerkonto momentan nicht erreichbar.");
 }
 function singleFlight(fn){
  let running=null,pending=false;
  return function refresh(){if(running){pending=true;return running;}running=Promise.resolve().then(fn).finally(()=>{running=null;if(pending){pending=false;void refresh().catch(()=>{});}});return running;}
 }
 function onReconnect(refresh){
  const run=()=>{if(document.visibilityState!=="hidden")void refresh().catch(()=>{});};
  window.addEventListener("online",run);window.addEventListener("pageshow",e=>{if(e.persisted)run()});document.addEventListener("visibilitychange",run);
 }
 return {readSession,profile,singleFlight,onReconnect};
})();
