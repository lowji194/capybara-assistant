import './widget'
import sprite from '../assets/capy-support.webp?url'
import {PET_ANIMATIONS,EMOTIONS,type PetAction,type Emotion} from './petEngine'
const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T
const preview=el<HTMLSpanElement>('preview'),status=el('status'),speed=el<HTMLInputElement>('speed')
preview.style.backgroundImage='url("'+sprite+'")'
let timer=0,action:PetAction='idle',frame=0
function draw(row:number,index:number){preview.style.backgroundPosition=(-index*144)+'px '+(-row*156)+'px'}
function play(a:PetAction,detail=''){window.clearInterval(timer);action=a;frame=0;const p=PET_ANIMATIONS[a];draw(p.row,0);status.textContent=detail||a;timer=window.setInterval(()=>{if(!document.hidden){frame=(frame+1)%p.frames;draw(p.row,frame)}},p.interval/Number(speed.value))}
function button(parent:string,label:string,fn:()=>void){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;el(parent).append(b)}
for(const a of Object.keys(PET_ANIMATIONS) as PetAction[])button('actions',a,()=>play(a))
for(const e of Object.keys(EMOTIONS) as Emotion[])button('emotions',EMOTIONS[e].symbol+' '+e,()=>{play(EMOTIONS[e].action,e+' → '+EMOTIONS[e].action+' (sprite gốc)');window.dispatchEvent(new CustomEvent('capybara:emotion',{detail:e}))})
for(let i=0;i<16;i++)button('directions',String(i*22.5)+'°',()=>{clearInterval(timer);draw(i<8?9:10,i%8);status.textContent='Direction '+i})
speed.oninput=()=>{el('speedValue').textContent=speed.value+'x';play(action)}
el('chat').onclick=()=>window.dispatchEvent(new Event('theloi:open-support'))
play('idle')
