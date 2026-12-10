import './widget'
import sprite from '../assets/capy-support.webp?url'
import extension from '../assets/capy-expressions.webp?url'
import {PET_ANIMATIONS,EXTENSION_ATLAS,ORIGINAL_ANIMATIONS,EXTENSION_ANIMATIONS,EMOTIONS,GAZE_FRAMES,spriteFrame,spriteAtlas,type PetAction,type Emotion} from './petEngine'
const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T
const preview=el<HTMLSpanElement>('preview'),status=el('status'),speed=el<HTMLInputElement>('speed')
preview.style.backgroundImage='url("'+sprite+'")'
let timer=0,action:PetAction='idle',frame=0
let detail='',rest=false,look:number|null=null
function draw(){const {row,col}=spriteFrame(action,frame,look,rest);const atlas=spriteAtlas(action,look,rest);preview.style.backgroundImage='url("'+(atlas==='extension'?extension:sprite)+'")';preview.style.backgroundSize=atlas==='extension'?'1152px '+EXTENSION_ATLAS.displayHeight*2+'px':'1152px 1716px';preview.dataset.action=look===null?action:'idle';preview.style.transform=action==='dizzy'&&look===null?'rotate('+[0,3,5,2,0,-3,-5,-2][col]+'deg)':'';preview.style.backgroundPosition=(-col*144)+'px '+(-row*156)+'px';el('frameInfo').textContent=(atlas==='extension'?'EXT · ':'')+'R'+row+' · C'+col+' · 192×208px'}
function play(a:PetAction,description='',hold=false){window.clearInterval(timer);action=a;detail=description;rest=hold;look=null;frame=0;const p=PET_ANIMATIONS[a];draw();status.textContent=detail||p.label+' — '+p.description;if(!rest)timer=window.setInterval(()=>{if(!document.hidden){frame=(frame+1)%p.frames;draw()}},p.interval/Number(speed.value))}
function button(parent:string,label:string,fn:()=>void){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;el(parent).append(b)}
for(const a of Object.keys(ORIGINAL_ANIMATIONS) as PetAction[])button('actions',PET_ANIMATIONS[a].label+' · '+PET_ANIMATIONS[a].frames+'f',()=>{play(a);window.dispatchEvent(new CustomEvent('capybara:action',{detail:a}))})
for(const a of Object.keys(EXTENSION_ANIMATIONS) as PetAction[])button('extension',PET_ANIMATIONS[a].label+' · '+PET_ANIMATIONS[a].frames+'f',()=>{play(a);window.dispatchEvent(new CustomEvent('capybara:action',{detail:a}))})
const groups={native:'native',semantic:'semantic',missing:'missing',extended:'extended'} as const
for(const e of Object.keys(EMOTIONS) as Emotion[]){const entry=EMOTIONS[e];button(groups[entry.quality],entry.symbol+' '+e,()=>{play(entry.action,e+' — '+entry.note);window.dispatchEvent(new CustomEvent('capybara:emotion',{detail:e}))})}
for(const [i,g] of GAZE_FRAMES.entries())button('directions',String(g.angle)+'°',()=>{clearInterval(timer);look=i;draw();status.textContent='Hướng '+i+' · '+g.angle+'°'})
speed.oninput=()=>{el('speedValue').textContent=speed.value+'x';if(look===null)play(action,detail,rest)}
el('chat').onclick=()=>window.dispatchEvent(new Event('theloi:open-support'))
play('idle')
