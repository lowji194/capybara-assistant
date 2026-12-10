const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
(async()=>{
 const code=ts.transpileModule(fs.readFileSync(path.join(root,'src/petEngine.ts'),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
 const m=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
 const hash=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'assets/capy-support.webp'))).digest('hex');
 assert.equal(hash,'0d235a7f1d5ca26eb076ff50d784b2a42d75a5c5f58774a4356ecfef5c2d0724');console.log('PASS original asset SHA-256');
 const frames=[];for(const [action,a] of Object.entries(m.PET_ANIMATIONS)){for(let i=0;i<a.frames;i++){assert.deepEqual(m.spriteFrame(action,i),{row:a.row,col:i});frames.push([a.row,i]);}for(const i of [-30,-1,0,10,31,NaN]){const f=m.spriteFrame(action,i);assert(f.col>=0&&f.col<a.frames)}}
 assert.equal(frames.length,58);console.log('PASS 9 native animation groups, 58 non-blank registered frames; frame index wrapped');
 for(let i=0;i<16;i++){const g=m.GAZE_FRAMES[i];const rad=i*Math.PI/8;assert.equal(m.directionFor(Math.sin(rad)*100,-Math.cos(rad)*100),i);assert.equal(m.spriteFrame('idle',0,i).col,g.col);frames.push([g.row,g.col]);}
 assert.equal(m.directionFor(0,0),null);assert.equal(new Set(frames.map(x=>x.join(':'))).size,74);console.log('PASS all 16 directional selections');
 const py=spawnSync('python3',['-c','import json,sys; from PIL import Image; i=Image.open(sys.argv[1]).convert("RGBA"); f=json.loads(sys.argv[2]); assert i.size==(1536,2288); actual={(r,c) for r in range(11) for c in range(8) if i.crop((c*192,r*208,(c+1)*192,(r+1)*208)).getchannel("A").getbbox()}; assert actual=={tuple(x) for x in f}, (actual,f)',path.join(root,'assets/capy-support.webp'),JSON.stringify(frames)],{encoding:'utf8'});
 assert.equal(py.status,0,py.stderr);console.log('PASS every occupied atlas cell accounted for, all 14 empty cells excluded');
 assert.deepEqual(m.spriteFrame('idle',6,null,true),{row:0,col:3});console.log('PASS rest holds original closed-eye frame');
 const base={dragging:false,returning:false,movement:'move-left',busy:false,action:null,hover:false,open:false,sleep:false};
 assert.equal(m.resolveAction({...base,busy:true}),'review');assert.equal(m.resolveAction({...base,busy:true,streaming:true}),'working');assert.equal(m.resolveAction({...base,busy:true,dragging:true}),'move-left');assert.equal(m.resolveAction({...base,action:'failed',hover:true}),'failed');assert.equal(m.resolveAction({...base,hover:true}),'wave');assert.equal(m.resolveAction({...base,open:true}),'waiting');assert.equal(m.resolveAction(base),'idle');console.log('PASS state priority and AI phase mapping');
 const counts={native:0,semantic:0,missing:0};for(const e of Object.values(m.EMOTIONS)){assert(m.isPetAction(e.action));counts[e.quality]++}assert.deepEqual(counts,{native:4,semantic:7,missing:10});assert.equal(m.EMOTIONS.angry.action,'idle');assert.equal(m.EMOTIONS.laughing.quality,'missing');assert.equal(m.EMOTIONS.crying.action,'failed');assert(!m.isEmotion('__proto__'));console.log('PASS honest emotion classification (4 native, 7 semantic, 10 missing)');
})().catch(e=>{console.error(e);process.exitCode=1});
