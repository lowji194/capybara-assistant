/** Source atlas: the original, unmodified HeyZalo sprite. Rows/columns are zero-based. */
export const ATLAS = {width:1536,height:2288,columns:8,rows:11,cellWidth:192,cellHeight:208,displayWidth:72,displayHeight:78} as const
export const EXTENSION_ATLAS={width:1536,height:2496,columns:8,rows:12,displayWidth:576,displayHeight:936} as const
export const ORIGINAL_ANIMATIONS = {
 idle:{row:0,frames:7,interval:520,label:'Đứng yên / chớp mắt',category:'rest',description:'Đứng chính diện, thở nhẹ, chớp mắt.'},
 'move-right':{row:1,frames:8,interval:115,label:'Chạy sang phải',category:'movement',description:'Thân nằm ngang, mõm hướng phải, chân chuyển động.'},
 'move-left':{row:2,frames:8,interval:115,label:'Chạy sang trái',category:'movement',description:'Thân nằm ngang, mõm hướng trái, chân chuyển động.'},
 wave:{row:3,frames:4,interval:190,label:'Vẫy tay / chào',category:'interaction',description:'Đứng chính diện, giơ một tay.'},
 jump:{row:4,frames:5,interval:135,label:'Nhún người / ăn mừng',category:'reaction',description:'Thân co giãn, hai tay mở; không phải miệng cười.'},
 failed:{row:5,frames:8,interval:180,label:'Buồn / rơi nước mắt',category:'emotion',description:'Chính diện, một giọt nước mắt xuất hiện rồi biến mất.'},
 waiting:{row:6,frames:6,interval:360,label:'Chờ đợi',category:'rest',description:'Đứng yên, thay đổi mắt và tư thế nhẹ.'},
 working:{row:7,frames:6,interval:155,label:'Động tác hai tay',category:'interaction',description:'Hai tay thay đổi vị trí; dùng minh họa đang xử lý hoặc trả lời, không có laptop hay khẩu hình.'},
 review:{row:8,frames:6,interval:240,label:'Suy nghĩ / xem xét',category:'interaction',description:'Nghiêng nhẹ đầu, đưa tay lên mõm và chắp tay.'}
} as const
export const EXTENSION_ANIMATIONS={
 talking:{row:0,frames:8,interval:130,label:'Đang trả lời',category:'interaction',description:'Thay đổi miệng tại đúng mõm, giữ mũi và mắt gốc.'},
 happy:{row:1,frames:6,interval:220,label:'Vui vẻ',category:'emotion',description:'Mắt cười và miệng cười trên khuôn mặt chính diện.'},
 laughing:{row:2,frames:8,interval:140,label:'Cười lớn',category:'emotion',description:'Miệng mở và mắt cười kết hợp động tác nhún thân gốc.'},
 sleeping:{row:3,frames:6,interval:520,label:'Ngủ / thở nhẹ',category:'rest',description:'Mắt nhắm gốc, thở nhẹ với chân cố định.'},
 waking:{row:4,frames:6,interval:210,label:'Thức dậy / ngáp',category:'rest',description:'Mắt nhắm chuyển sang mở, miệng ngáp tại mõm.'},
 surprised:{row:5,frames:6,interval:200,label:'Ngạc nhiên',category:'emotion',description:'Mắt mở lớn, miệng mở tại mõm.'},
 dizzy:{row:6,frames:8,interval:160,label:'Chóng mặt',category:'emotion',description:'Mắt chéo xen mắt nhắm, nghiêng thân nhẹ.'},
 confused:{row:7,frames:6,interval:250,label:'Bối rối',category:'emotion',description:'Hai mắt thay đổi không đối xứng.'},
 love:{row:8,frames:6,interval:230,label:'Yêu thích',category:'emotion',description:'Mắt cười và nhắm mắt, miệng cười.'},
 petted:{row:9,frames:6,interval:260,label:'Được vuốt ve',category:'interaction',description:'Nhắm mắt, mỉm cười, thân nhún nhẹ.'},
 angry:{row:10,frames:6,interval:210,label:'Tức giận',category:'emotion',description:'Hai mắt xếch xuống phía mõm.'},
 anxious:{row:11,frames:6,interval:240,label:'Lo lắng',category:'emotion',description:'Mắt lo lắng, miệng đóng mở nhỏ.'}
} as const
export const PET_ANIMATIONS={...ORIGINAL_ANIMATIONS,...EXTENSION_ANIMATIONS} as const
export type PetAction=keyof typeof PET_ANIMATIONS
export function isExtensionAction(a:PetAction){return Object.prototype.hasOwnProperty.call(EXTENSION_ANIMATIONS,a)}
export function spriteAtlas(action:PetAction,look:number|null=null,rest=false):'original'|'extension'{
 return look!==null||rest||!isExtensionAction(action)?'original':'extension'
}
export const REST_FRAME={row:0,col:3} as const // closed-eye idle frame, not a dedicated sleep sequence
export const GAZE_FRAMES=Array.from({length:16},(_,i)=>({row:i<8?9:10,col:i%8,angle:i*22.5}))
export function directionFor(dx:number,dy:number):number|null{
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.hypot(dx,dy)<42)return null
 return Math.round(((Math.atan2(dx,-dy)*180/Math.PI+360)%360)/22.5)%16
}
export function spriteFrame(action:PetAction,frame:number,look:number|null=null,rest=false){
 if(look!==null&&Number.isFinite(look))return GAZE_FRAMES[((Math.trunc(look)%16)+16)%16]
 if(rest)return REST_FRAME
 const a=PET_ANIMATIONS[action];return {row:a.row,col:((Math.trunc(Number.isFinite(frame)?frame:0)%a.frames)+a.frames)%a.frames}
}
export function isPetAction(s:unknown):s is PetAction{return typeof s==='string'&&Object.prototype.hasOwnProperty.call(PET_ANIMATIONS,s)}
type EmotionSpec={action:PetAction;symbol:string;quality:'native'|'semantic'|'missing'|'extended';note:string}
/** Native = visibly present in original. Semantic = suitable use of an existing gesture.
 * Missing = no dedicated graphic; neutral fallback plus UI symbol, not a newly drawn emotion. */
export const EMOTIONS={
 happy:{action:'happy',symbol:'✨',quality:'extended',note:'Mắt và miệng cười, 6 frame mới.'},
 sad:{action:'failed',symbol:'💧',quality:'native',note:'Có hoạt ảnh rơi nước mắt.'},
 love:{action:'love',symbol:'♥',quality:'extended',note:'6 frame mắt cười và miệng cười.'},
 surprised:{action:'surprised',symbol:'!',quality:'extended',note:'6 frame mở mắt và miệng.'},
 angry:{action:'angry',symbol:'💢',quality:'extended',note:'6 frame mắt giận.'},
 anxious:{action:'anxious',symbol:'💦',quality:'extended',note:'6 frame mắt lo lắng.'},
 thinking:{action:'review',symbol:'…',quality:'semantic',note:'Động tác tay lên mõm phù hợp suy nghĩ.'},
 sleeping:{action:'sleeping',symbol:'Zz',quality:'extended',note:'6 frame nhắm mắt và thở nhẹ.'},
 waking:{action:'waking',symbol:'☀',quality:'extended',note:'6 frame ngáp và mở mắt.'},
 laughing:{action:'laughing',symbol:'✦',quality:'extended',note:'8 frame cười và nhún thân.'},
 crying:{action:'failed',symbol:'💧',quality:'native',note:'Dùng đúng chuỗi nước mắt gốc.'},
 greeting:{action:'wave',symbol:'👋',quality:'native',note:'Có vẫy tay.'},
 confused:{action:'confused',symbol:'?',quality:'extended',note:'6 frame mắt không đối xứng.'},
 coding:{action:'working',symbol:'</>',quality:'semantic',note:'Động tác tay, chưa có đạo cụ máy tính.'},
 celebrating:{action:'jump',symbol:'🎉',quality:'semantic',note:'Nhún người ăn mừng, chưa có pháo giấy trong sprite.'},
 patient:{action:'waiting',symbol:'…',quality:'native',note:'Có chuỗi chờ.'},
 listening:{action:'waiting',symbol:'◉',quality:'semantic',note:'Tư thế chờ, chưa có động tác lắng nghe riêng.'},
 speaking:{action:'talking',symbol:'…',quality:'extended',note:'8 frame miệng đóng/mở, không đồng bộ âm vị.'},
 offline:{action:'failed',symbol:'!',quality:'semantic',note:'Phản ứng buồn khi lỗi kết nối.'},
 dizzy:{action:'dizzy',symbol:'🌀',quality:'extended',note:'8 frame mắt chéo/nhắm và nghiêng người.'},
 petted:{action:'petted',symbol:'♥',quality:'extended',note:'6 frame nhắm mắt cười và nhún nhẹ.'}
} as const satisfies Record<string,EmotionSpec>
export type Emotion=keyof typeof EMOTIONS
export function resolveAction(s:{dragging:boolean;returning:boolean;movement:PetAction;busy:boolean;streaming?:boolean;action:PetAction|null;hover:boolean;open:boolean;sleep:boolean;typing?:boolean}):PetAction{
 if(s.dragging||s.returning)return s.movement
 if(s.busy)return s.streaming?'talking':'review'
 if(s.action)return s.action
 if(s.hover)return 'wave'
 if(s.typing||s.open)return 'waiting'
 if(s.sleep)return 'sleeping'
 return 'idle'
}
export function resolveSpriteRenderState(action:PetAction,frameIndex:number,lookDirection:number|null=null,paused=false){
 const lookIndex=lookDirection===null||!Number.isFinite(lookDirection)?null:((Math.trunc(lookDirection)%16)+16)%16
 const {row,col}=spriteFrame(action,frameIndex,lookIndex,paused)
 const atlas=spriteAtlas(action,lookIndex,paused)
 const tiltDeg=action==='dizzy'?`${[0,3,5,2,0,-3,-5,-2][col]??0}deg`:undefined
 return {action,atlas,row,col,tiltDeg,lookIndex}
}
export function isEmotion(s:unknown):s is Emotion{return typeof s==='string'&&Object.prototype.hasOwnProperty.call(EMOTIONS,s)}
