const {spawn}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),net=require('node:net');
const root=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'tl-capy-'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const port=()=>new Promise(r=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>r(p));});});
let server,chrome,ws;const check=(x,s)=>{if(!x)throw Error(s);console.log('PASS '+s)};
(async()=>{
 fs.cpSync(path.join(root,'dist'),path.join(tmp,'embed'),{recursive:true});
 fs.writeFileSync(path.join(tmp,'index.html'),'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><style>body{background:#eef3fb;font:16px system-ui}button{background:red}</style><h1>Capybara preview</h1><script>window.TheLoiPetConfig={demo:true,theme:"dark"}</script><script type="module" src="/embed/widget.js"></script>');
 fs.writeFileSync(path.join(tmp,"behaviors.html"),fs.readFileSync(path.join(tmp,"index.html"),"utf8").replace('demo:true,theme:"dark"','demo:true,theme:"dark",idleSleepMs:10000'));
 const p=await port();server=spawn('python3',['-m','http.server',String(p),'--bind','127.0.0.1','--directory',tmp],{stdio:'ignore'});await sleep(250);
 const profile=path.join(tmp,'profile');chrome=spawn('/usr/bin/google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1280,800','about:blank'],{stdio:'ignore'});
 let cport;for(let i=0;i<70;i++){try{cport=fs.readFileSync(profile+'/DevToolsActivePort','utf8').split('\n')[0];break}catch{await sleep(100)}}
 check(cport,'Chrome launch');
 const targets=await(await fetch('http://127.0.0.1:'+cport+'/json/list')).json();
 ws=new WebSocket(targets.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let id=0;const pending=new Map(),errors=[],failed=[];
 ws.onmessage=e=>{let m=JSON.parse(e.data);if(m.id){let c=pending.get(m.id);if(c){pending.delete(m.id);m.error?c.reject(m.error):c.resolve(m.result)}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params);else if(m.method==='Network.responseReceived'&&m.params.response.status>=400)failed.push(m.params.response.url)};
 const call=(method,params={})=>new Promise((resolve,reject)=>{let n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}))});
 const ev=async expression=>{let x=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(x.exceptionDetails)throw Error(JSON.stringify(x.exceptionDetails));return x.result.value};
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');await call('Page.navigate',{url:'http://127.0.0.1:'+p+'/'});
 const sh="document.querySelector('theloi-pet-widget')?.shadowRoot";
 const q=s=>sh+".querySelector("+JSON.stringify(s)+")";
 for(let i=0;i<80;i++){if(await ev("!!"+sh+"?.querySelector('.support-pet__launcher')"))break;await sleep(100)}
 check(await ev("!!"+q('.support-pet__launcher')),'built widget loads');
 const initial=await ev("getComputedStyle("+q('.support-pet')+").position");check(initial==='fixed','fixed launcher layout');
 const img=await ev("getComputedStyle("+q('.support-pet__sprite')+").backgroundImage");
 check(img.includes('/embed/assets/capy-support-'),'sprite resolves from nested deployment path');
 const rect=await ev("(()=>{const r="+q('.support-pet__launcher')+".getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height*.75}})()");
 await sleep(1250);await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:50,y:60});await sleep(150);
 check(await ev(q('.support-pet__sprite')+".style.backgroundPosition.includes('-702px')||"+q('.support-pet__sprite')+".style.backgroundPosition.includes('-780px')"),'16-direction gaze frame');
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',...rect});await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...rect});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...rect});await sleep(250);
 check(await ev("!!"+q('.support-pet__panel')),'actual click opens chatbot');
 const avatarBox=await ev("(()=>{const a="+q('.support-pet__avatar')+".getBoundingClientRect(),s="+q('.support-pet__avatar .support-pet__sprite')+".getBoundingClientRect();return {ax:a.left+a.width/2,ay:a.top+a.height/2,sx:s.left+s.width/2,sy:s.top+s.height/2,leftPad:s.left-a.left,rightPad:a.right-s.right,topPad:s.top-a.top,bottomPad:a.bottom-s.bottom,ratio:s.width/s.height};})()");
 check(Math.abs(avatarBox.ax-avatarBox.sx)<=2&&Math.abs(avatarBox.ay-avatarBox.sy)<=2&&avatarBox.leftPad>=1.5&&avatarBox.rightPad>=1.5&&avatarBox.topPad>=1.5&&avatarBox.bottomPad>=1.5&&Math.abs(avatarBox.ratio-(192/208))<0.02,'header avatar full-body centered and unclipped');
 for(const emo of ['love','dizzy','sleeping']){
  await ev("window.dispatchEvent(new CustomEvent('capybara:emotion',{detail:"+JSON.stringify(emo)+"}))");await sleep(160);
  const sync1=await ev("(()=>{const h="+q('.support-pet__avatar .support-pet__sprite')+".dataset,m="+q('.support-pet__launcher .support-pet__sprite')+".dataset;return h.spriteAction===m.spriteAction&&h.spriteAtlas===m.spriteAtlas&&h.spriteRow===m.spriteRow&&h.spriteCol===m.spriteCol})()");
  await sleep(260);
  const sync2=await ev("(()=>{const h="+q('.support-pet__avatar .support-pet__sprite')+".dataset,m="+q('.support-pet__launcher .support-pet__sprite')+".dataset;return h.spriteAction===m.spriteAction&&h.spriteAtlas===m.spriteAtlas&&h.spriteRow===m.spriteRow&&h.spriteCol===m.spriteCol})()");
  check(sync1&&sync2,'shared pet engine syncs header avatar & main pet on '+emo);
 }
 check(await ev(q('.support-pet__composer input')+".maxLength===1500"),'composer enforces 1500-char limit');
 await ev(q('.support-pet__quick-list button')+".click()");await sleep(150);
 check(await ev(sh+".textContent.includes('Thiết kế website')"),'local answer and Markdown');
 await ev(q('.support-pet__header-actions button')+".click()");await sleep(100);
 check(await ev("!!"+q('.support-pet__settings')),'personalization settings');
 await ev(q('.support-pet__settings-done')+".click()");await sleep(100);
 await ev("(()=>{let i="+q('.support-pet__composer input')+";Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'Một câu hỏi khác');i.dispatchEvent(new Event('input',{bubbles:true,composed:true}));})()");await sleep(100);
 await ev(q('.support-pet__composer button')+".click()");await sleep(900);
 check(await ev(sh+".textContent.includes('phản hồi thử nghiệm')"),'explicit demo request and response');
 if(process.env.PET_CAPTURE==='1'){fs.mkdirSync(path.join(root,'previews'),{recursive:true});fs.writeFileSync(path.join(root,'previews/desktop.png'),Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'))}
 await ev(q('.support-pet__header-actions button:last-child')+".click()");await sleep(100);
 const r=await ev("(()=>{const r="+q('.support-pet__launcher')+".getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height*.75}})()");
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',...r});await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...r});await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:r.x-100,y:r.y-60,buttons:1});await sleep(100);
 check(await ev(q('.support-pet__launcher')+".classList.contains('is-dragging')"),'pointer drag');
 await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x:r.x-100,y:r.y-60});await sleep(120);
 check(await ev(q('.support-pet__launcher')+".classList.contains('is-returning')"),'return animation');
 await sleep(3600);check(await ev(q('.support-pet__launcher')+".style.transform==='translate3d(0px, 0px, 0px)'"),'returns to original position');
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await ev("window.dispatchEvent(new Event('theloi:open-support'))");await sleep(300);
 check(await ev("(()=>{let r="+q('.support-pet__panel')+".getBoundingClientRect();return r.left>=0&&r.right<=390&&r.top>=0&&r.bottom<=844})()"),'mobile viewport fit');
 if(process.env.PET_CAPTURE==='1')fs.writeFileSync(path.join(root,'previews/mobile.png'),Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'));
 await call('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
 await call('Page.navigate',{url:'http://127.0.0.1:'+p+'/embed/studio.html'});
 for(let i=0;i<60;i++){if(await ev("document.querySelectorAll('#actions button').length===9"))break;await sleep(100)}
 check(await ev("document.querySelectorAll('#actions button').length===9&&document.querySelectorAll('#directions button').length===16&&document.querySelectorAll('#missing button').length===0&&document.querySelectorAll('#extension button').length===12"),'studio classifies 21 actions, 16 directions and all mapped emotions');
 await ev("document.querySelectorAll('#actions button')[5].click()");await sleep(120);
 check(await ev("document.querySelector('#frameInfo').textContent.includes('R5')"),'studio selects original tear animation');
 await ev("document.querySelectorAll('#directions button')[11].click()");await sleep(100);
 check(await ev("document.querySelector('#frameInfo').textContent.includes('R10 · C3')"),'studio displays original left-facing frame');
 for(const [i,action] of ['talking','happy','laughing','sleeping','waking','surprised','dizzy','confused','love','petted','angry','anxious'].entries()){
 await ev("document.querySelectorAll('#extension button')["+i+"].click()");await sleep(140);
 check(await ev("document.querySelector('#frameInfo').textContent.includes('EXT · R"+i+"')&&"+q('.support-pet__launcher')+".dataset.petAction==="+JSON.stringify(action)+"&&"+q('.support-pet__launcher .support-pet__sprite')+".dataset.spriteAtlas==='extension'"),'live Studio and widget extension: '+action);
}
 await ev("document.querySelectorAll('#extension button')[3].click()");await sleep(650);
 check(await ev(q('.support-pet__launcher .support-pet__sprite')+".dataset.spriteCol!=='0'"),'sleep breathing advances actual frame');
 check(await ev('getComputedStyle('+q('.support-pet__launcher .support-pet__sprite')+').backgroundSize==="576px 936px"'),'extension atlas uses correct 12-row dimensions');
 if(process.env.PET_CAPTURE==='1')fs.writeFileSync(path.join(root,'previews/studio.png'),Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'));
 await call('Page.navigate',{url:'http://127.0.0.1:'+p+'/behaviors.html'});
 for(let i=0;i<60;i++){if(await ev("!!"+sh+"?.querySelector('.support-pet__launcher')"))break;await sleep(100)}
 await sleep(1250);
 const launcher=q('.support-pet__launcher'),pose=()=>ev(launcher+".dataset.petAction");
 const pet=await ev("(()=>{let r="+launcher+".getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height*.75}})()");
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',...pet});await sleep(1550);
 check(await pose()==='petted','hover dwell triggers petting expression');
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:100,y:80});
 for(let i=0;i<115;i++){if(await pose()==='sleeping')break;await sleep(100)}
 check(await pose()==='sleeping','inactivity triggers sleeping loop');
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:120,y:85});await sleep(200);
 check(await pose()==='waking','real pointer activity triggers waking animation');
 await sleep(2000);
 for(let i=0;i<18;i++){await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:pet.x-120+(i%2)*45,y:pet.y-135});await sleep(48);if(await pose()==='dizzy')break;}
 check(await pose()==='dizzy','rapid nearby direction reversals trigger dizziness');
 check(errors.length===0&&failed.length===0,'zero JS exceptions and HTTP failures');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{ws?.close();chrome?.kill();server?.kill();setTimeout(()=>{try{fs.rmSync(tmp,{recursive:true,force:true})}catch{}},500)});
