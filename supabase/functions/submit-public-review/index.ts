import { createClient } from "npm:@supabase/supabase-js@2";
const allowedOrigins = new Set(["https://ecuisinefoods.onrender.com","https://ecuisinefoods.com","https://www.ecuisinefoods.com","http://localhost:3000"]);
function responseHeaders(origin: string | null) {
  const headers: Record<string,string> = {"Content-Type":"application/json","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
  if (origin && allowedOrigins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}
function json(data: Record<string,unknown>,status:number,origin:string|null,extra:Record<string,string>={}) {
  return new Response(JSON.stringify(data),{status,headers:{...responseHeaders(origin),...extra}});
}
async function keyedIpHash(ip:string,secret:string):Promise<string> {
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const signature=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(signature),byte=>byte.toString(16).padStart(2,"0")).join("");
}
Deno.serve(async(req:Request)=>{
  const origin=req.headers.get("origin");
  if(req.method==="OPTIONS") return new Response("ok",{status:200,headers:responseHeaders(origin)});
  if(req.method!=="POST") return json({error:"Method not allowed."},405,origin,{Allow:"POST, OPTIONS"});
  if(origin&&!allowedOrigins.has(origin)) return json({error:"This website is not allowed to submit reviews."},403,origin);
  if(Number(req.headers.get("content-length")||0)>12000) return json({error:"The review is too large."},413,origin);
  let payload:Record<string,unknown>;
  try{payload=await req.json();}catch{return json({error:"Please submit a valid review."},400,origin);}
  const honeypot=typeof payload.company_website==="string"?payload.company_website.trim():"";
  if(honeypot) return json({ok:true,message:"Thank you. Your review has been sent for moderation."},200,origin);
  const productId=typeof payload.product_id==="string"?payload.product_id.trim():"";
  const customerName=typeof payload.customer_name==="string"?payload.customer_name.trim():"";
  const reviewText=typeof payload.review_text==="string"?payload.review_text.trim():"";
  const rating=Number(payload.rating);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(productId)) return json({error:"Please choose a valid product."},400,origin);
  if(customerName.length<2||customerName.length>60) return json({error:"Please enter a name between 2 and 60 characters."},400,origin);
  if(!Number.isInteger(rating)||rating<1||rating>5) return json({error:"Please choose a rating from 1 to 5 stars."},400,origin);
  if(reviewText.length<10||reviewText.length>2000) return json({error:"Your review must be between 10 and 2,000 characters."},400,origin);
  const ip=req.headers.get("cf-connecting-ip")||req.headers.get("x-real-ip")||req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||"";
  if(!ip) return json({error:"We couldn't verify this request. Please try again."},400,origin);
  const supabaseUrl=Deno.env.get("SUPABASE_URL"),secretJson=Deno.env.get("SUPABASE_SECRET_KEYS");
  if(!supabaseUrl||!secretJson){console.error("Public review endpoint is missing its server configuration.");return json({error:"Reviews are temporarily unavailable. Please try again later."},503,origin);}
  let secretKey="";
  try{const keys=JSON.parse(secretJson);secretKey=typeof keys.default==="string"?keys.default:"";}catch{/* handled below */}
  if(!secretKey){console.error("The default Supabase secret key is unavailable to the review endpoint.");return json({error:"Reviews are temporarily unavailable. Please try again later."},503,origin);}
  const admin=createClient(supabaseUrl,secretKey,{auth:{autoRefreshToken:false,persistSession:false}});
  try{
    const {data:product,error:productError}=await admin.from("products").select("id").eq("id",productId).eq("is_active",true).maybeSingle();
    if(productError||!product) return json({error:"That product is not currently available for reviews."},404,origin);
    const ipHash=await keyedIpHash(ip,secretKey);
    const {data:allowed,error:limitError}=await admin.rpc("consume_review_submission_slot",{p_ip_hash:ipHash});
    if(limitError){console.error("Review rate-limit check failed:",limitError.message);return json({error:"Reviews are temporarily unavailable. Please try again later."},503,origin);}
    if(allowed!==true) return json({error:"You've reached the review submission limit for now. Please try again tomorrow."},429,origin,{"Retry-After":"86400"});
    const {error:insertError}=await admin.from("customer_reviews").insert({product_id:productId,customer_id:null,order_item_id:null,customer_name:customerName,rating,review_text:reviewText,image_urls:[],is_published:false});
    if(insertError){console.error("Public review insert failed:",insertError.message);return json({error:"Your review could not be saved. Please try again."},500,origin);}
    return json({ok:true,message:"Thank you. Your review has been sent for moderation."},200,origin);
  }catch(error){
    console.error("Unexpected public review submission error:",error instanceof Error?error.message:"unknown error");
    return json({error:"Your review could not be saved. Please try again."},500,origin);
  }
});
