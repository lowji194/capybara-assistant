export const PET_ANIMATIONS = {
 idle:{row:0,frames:7,interval:520},'move-right':{row:1,frames:8,interval:115},'move-left':{row:2,frames:8,interval:115},wave:{row:3,frames:4,interval:190},jump:{row:4,frames:5,interval:135},failed:{row:5,frames:8,interval:180},waiting:{row:6,frames:6,interval:360},working:{row:7,frames:6,interval:155},review:{row:8,frames:6,interval:240}
} as const
export type PetAction=keyof typeof PET_ANIMATIONS
export const EMOTIONS={
 happy:{action:'jump',symbol:'✨'},sad:{action:'failed',symbol:'💧'},love:{action:'wave',symbol:'♥'},surprised:{action:'jump',symbol:'!'},angry:{action:'failed',symbol:'💢'},anxious:{action:'waiting',symbol:'💦'},thinking:{action:'review',symbol:'…'},sleeping:{action:'idle',symbol:'Zz'},waking:{action:'wave',symbol:'☀'},laughing:{action:'jump',symbol:'✦'},crying:{action:'failed',symbol:'💧'},greeting:{action:'wave',symbol:'👋'},confused:{action:'review',symbol:'?'},coding:{action:'working',symbol:'</>'},celebrating:{action:'jump',symbol:'🎉'},patient:{action:'waiting',symbol:'…'},listening:{action:'review',symbol:'◉'},speaking:{action:'working',symbol:'…'},offline:{action:'failed',symbol:'!' },dizzy:{action:'failed',symbol:'🌀'},petted:{action:'wave',symbol:'♥'}
} as const satisfies Record<string,{action:PetAction;symbol:string}>
export type Emotion=keyof typeof EMOTIONS
export function resolveAction(s:{dragging:boolean;returning:boolean;movement:PetAction;busy:boolean;action:PetAction|null;hover:boolean;open:boolean;sleep:boolean}):PetAction{
 if(s.dragging||s.returning)return s.movement
 if(s.busy)return 'working'
 if(s.action)return s.action
 if(s.hover)return 'wave'
 if(s.open)return 'waiting'
 return 'idle'
}
export function isEmotion(s:unknown):s is Emotion{return typeof s==='string'&&Object.prototype.hasOwnProperty.call(EMOTIONS,s)}

