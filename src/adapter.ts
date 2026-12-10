import { useEffect,useState } from 'react'
export type ChatConfig={endpoint?:string;demo?:boolean;theme?:'original'|'dark';contactUrl?:string;githubUrl?:string}
declare global {interface Window {TheLoiPetConfig?:ChatConfig}}
export const config=()=>window.TheLoiPetConfig||{}
export function useLocation(){const [pathname,set]=useState(window.location.pathname);useEffect(()=>{const fn=()=>set(window.location.pathname);window.addEventListener('popstate',fn);return()=>window.removeEventListener('popstate',fn)},[]);return {pathname}}
const safeUrl=(raw:string|undefined,fallback:string)=>{try{const u=new URL(raw||fallback,location.origin);return ['https:','http:'].includes(u.protocol)?u.href:fallback}catch{return fallback}}
export function useAppSettings(){const c=config();return {supportUrl:safeUrl(c.contactUrl,'https://theloi.io.vn/contact/'),supportPhone:'',guideYoutubeUrl:safeUrl(c.githubUrl,'https://github.com/lowji194')}}
type Message={role:'user'|'assistant';content:string}
type Input={message:string;history:Message[];pagePath:string;pageTitle:string;personalization:{profile:string;address:string;responseLength:string;proactive:boolean}}
export default {async post<T>(_path:string,input:Input):Promise<{data:T}>{
 const c=config();
 if(c.demo===true){await new Promise(r=>setTimeout(r,650));return {data:{reply:'### Demo\n\nĐây là phản hồi thử nghiệm, chưa gọi AI thật. Bạn có thể xem [dự án](https://theloi.io.vn/projects/) hoặc [liên hệ](https://theloi.io.vn/contact/).'} as T}}
 if(!c.endpoint)throw Error('Chat endpoint not configured');
 const url=new URL(c.endpoint,location.href);if(url.origin!==location.origin)throw Error('Same-origin endpoint required');
 const messages=[...input.history.slice(-8),{role:'user',content:input.message}];
 let chars=0;const bounded:typeof messages=[];for(const m of messages.reverse()){if(chars+m.content.length>8000)break;chars+=m.content.length;bounded.unshift(m);}
 const response=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-TheLoi-Chat':'1'},body:JSON.stringify({messages:bounded,lang:'vi',pagePath:input.pagePath,pageTitle:input.pageTitle,personalization:input.personalization}),signal:AbortSignal.timeout(65000)});
 if(!response.ok)throw Error('Request failed');
 if(response.headers.get('content-type')?.includes('application/x-ndjson')){const body=await response.text();let reply='',done=false;for(const line of body.split('\n')){if(!line.trim())continue;const e=JSON.parse(line);if(e.type==='error')throw Error('AI error');if(e.type==='delta'&&typeof e.text==='string')reply+=e.text;if(e.type==='done')done=true;}if(!done||!reply.trim())throw Error('Incomplete AI response');return {data:{reply} as T}}
 const data=await response.json();if(typeof data.reply!=='string'||!data.reply.trim())throw Error('Invalid reply');return {data:data as T}
}}

