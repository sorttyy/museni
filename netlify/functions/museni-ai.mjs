export const config={path:['/api/status','/api/stylist']};
const SUPABASE_URL='https://fyeowliedbhfabfxryfl.supabase.co';
const SUPABASE_PUBLIC_KEY='sb_publishable_fIr88GgFjIrrWMjIGoQOCQ_TEJN8t-R';
const CF_URL='https://api.cloudflare.com/client/v4/accounts/b1433578c32c4c2cc31f0631c2f1f888/ai/v1/chat/completions';
const recent=new Map();
const json=(status,body)=>Response.json(body,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
export default async request=>{
 const url=new URL(request.url); const active=url.hostname==='deploy-preview-1--museni-wardrobe.netlify.app'&&!!process.env.CLOUDFLARE_AI_TOKEN;
 if(url.pathname.endsWith('/status') || url.pathname.endsWith('/status/'))return json(200,{mode:active?'ai':'local',provider:active?'Cloudflare Workers AI · Mistral':'не настроен',vision:active,freeOnly:false,verified:false});
 if(!url.pathname.endsWith('/stylist'))return json(404,{error:'Не найдено.'});
 if(request.method!=='POST')return json(405,{error:'Метод не поддерживается.'});
 if(!active)return json(503,{error:'ИИ доступен только в тестовой версии.'});
 const origin=request.headers.get('origin');if(origin&&origin!==url.origin)return json(403,{error:'Запрос с другого сайта запрещён.'});
 const auth=request.headers.get('authorization')||'';if(!/^Bearer [A-Za-z0-9._-]+$/.test(auth)||auth.length>5000)return json(401,{error:'Чтобы пользоваться ИИ, сначала войди в кабинет.'});
 let user;try{const r=await fetch(SUPABASE_URL+'/auth/v1/user',{headers:{apikey:SUPABASE_PUBLIC_KEY,authorization:auth},signal:AbortSignal.timeout(4500)});if(!r.ok)return json(401,{error:'Сессия истекла. Войди в кабинет ещё раз.'});user=await r.json()}catch{return json(503,{error:'Не удалось проверить вход. Попробуй позже.'})}
 if(!user?.id)return json(401,{error:'Сначала войди в кабинет.'});
 const now=Date.now(),previous=(recent.get(user.id)||[]).filter(t=>now-t<60000);if(previous.length>=4)return json(429,{error:'Слишком много запросов. Подожди минуту.'});recent.set(user.id,[...previous,now]);if(recent.size>300)recent.clear();
 if(!request.headers.get('content-type')?.includes('application/json'))return json(415,{error:'Нужен JSON-запрос.'});
 let data;try{const raw=await request.text();if(raw.length>3100000)return json(413,{error:'Фото слишком большое.'});data=JSON.parse(raw)}catch{return json(400,{error:'Не удалось прочитать запрос.'})}
 const message=typeof data.message==='string'?data.message.trim():'';if(!message||message.length>2000)return json(400,{error:'Добавь сообщение до 2000 символов.'});
 if(data.photo){if(data.photoConsent!==true)return json(400,{error:'Подтверди отправку фото Cloudflare.'});if(typeof data.photo!=='string'||data.photo.length>2800000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data.photo))return json(400,{error:'Не удалось обработать изображение.'});const bytes=Buffer.from(data.photo.slice(23),'base64');if(bytes.length<100||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)return json(400,{error:'Нужен корректный JPEG.'})}
 const history=Array.isArray(data.history)?data.history.slice(-6).filter(m=>['user','assistant'].includes(m?.role)&&typeof m.content==='string').map(m=>({role:m.role,content:m.content.slice(0,2000)})):[];
 const profile={};if(data.profile&&typeof data.profile==='object')for(const k of ['budget','style','goal','season','avoid']){let v=data.profile[k];if(typeof v==='string')profile[k]=v.slice(0,100);else if(typeof v==='number'&&Number.isFinite(v))profile[k]=v;else if(k==='avoid'&&Array.isArray(v))profile[k]=v.filter(x=>typeof x==='string').slice(0,8).map(x=>x.slice(0,50))}
 const system='Ты MUSENI, дружелюбный русскоязычный стилист. Давай конкретные, тактичные, короткие рекомендации по одежде, причёске и макияжу. Учитывай пожелания и бюджет. По фото описывай только видимые особенности; не определяй возраст, национальность, здоровье, личность или привлекательность. Цветотип по одному фото — только предварительная гипотеза: освещение, камера, макияж и окрашивание влияют на цвета. Не обещай точной диагностики, посадки или доступности товара. Если фото не приложено к этому запросу, не делай вид, что видишь его сейчас. Не придумывай ссылки, цены и товары. Отвечай обычным текстом без HTML. Профиль пользователя: '+JSON.stringify(profile);
 const content=data.photo?[{type:'text',text:message},{type:'image_url',image_url:{url:data.photo}}]:message;
 try{const r=await fetch(CF_URL,{method:'POST',headers:{authorization:'Bearer '+process.env.CLOUDFLARE_AI_TOKEN,'content-type':'application/json'},body:JSON.stringify({model:'@cf/mistralai/mistral-small-3.1-24b-instruct',max_tokens:700,messages:[{role:'system',content:system},...history,{role:'user',content}]}),signal:AbortSignal.timeout(8500)});const d=await r.json().catch(()=>({}));if(!r.ok)return json(502,{error:r.status===429?'Бесплатный лимит Cloudflare исчерпан или модель занята. Попробуй позже.':'Не удалось получить ответ модели. Попробуй позже.'});const text=d.choices?.[0]?.message?.content;if(typeof text!=='string'||!text.trim())return json(502,{error:'Модель не вернула ответ. Попробуй ещё раз.'});return json(200,{message:text.slice(0,8000),productIds:[],mode:'ai'})}catch(e){return json(504,{error:'Модель не успела ответить. Попробуй ещё раз.'})}
};
