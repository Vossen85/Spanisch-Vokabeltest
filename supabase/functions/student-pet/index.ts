import { createClient } from "npm:@supabase/supabase-js@2.95.0";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
  if(req.method!=="POST")return reply({error:"Method not allowed"},405);
  try{
    const token=req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if(!token)return reply({error:"Bitte melde dich mit deinem Schülercode an."},401);
    const key=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}").default||Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const url=Deno.env.get("SUPABASE_URL");
    if(!key||!url)throw new Error("Missing backend configuration");
    const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:auth,error:authError}=await admin.auth.getUser(token);
    if(authError||!auth.user)return reply({error:"Deine Anmeldung ist abgelaufen."},401);
    const body=await req.json().catch(()=>({}));
    if(!["get","create","rename","water","food","elephant","buy","consume","test_add_1","test_add_3","test_add_6","test_add_18","test_sub_1","test_sub_6","test_zero","test_reset","test_decay"].includes(body.action))return reply({error:"Ungültige Haustieraktion."},400);
    // The student ID is always obtained from the validated JWT, never from JSON.
    const {data,error}=await admin.rpc("student_pet_shop_action",{p_user:auth.user.id,p_action:body.action,p_name:typeof body.name==="string"?body.name:null,p_item:typeof body.item==="string"?body.item:null});
    if(error){console.error("student-pet RPC",error.code);return reply({error:"Haustier momentan nicht erreichbar."},503)}
    return reply(data);
  }catch(error){console.error("student-pet",error instanceof Error?error.message:"request failed");return reply({error:"Haustier momentan nicht erreichbar."},503)}
});
