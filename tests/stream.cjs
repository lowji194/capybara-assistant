const {spawn}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const root=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'capy-stream-')),sleep=ms=>new Promise(r=>setTimeout(r,ms));
let chrome,ws,server;const check=(x,s)=>{if(!x)throw Error(s);console.log('PASS '+s)};
(async()=>{
 const html='<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=icon href="data:,"><script>window.CapybaraAssistantConfig={endpoint:"/chat",storage:"session"}</script><script type=module src="/embed/widget.js"></script>';
 let calls=0,aborted=0;
 server=http.createServer((req,res)=>{
  if(req.url==='/chat'){req.resume();calls++;res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store'});const start=setTimeout(()=>res.write('{"type":"delta","text":"First chunk"}\n'),500);const t=setTimeout(()=>{res.write('{"type":"delta","text":" Second chunk"}\n{"type":"emotion","value":"love"}\n{"type":"done"}\n');res.end()},2400);res.on('close',()=>{if(!res.writableEnded)aborted++;clearTimeout(t);clearTimeout(start)});return}
  if(req.url==='/'){res.setHeader('Content-Type','text/html');res.end(html);return}
  const f=path.join(root,'dist',req.url.replace(/^\/embed\//,''));if(req.url.startsWith('/embed/')&&fs.existsSync(f)&&fs.statSync(f).isFile()){res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':'image/webp');fs.createReadStream(f).pipe(res)}else{res.writeHead(404);res.end()}
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const profile=path.join(tmp,'chrome');chrome=spawn('/usr/bin/google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 let port;for(let i=0;i<80;i++){try{port=fs.readFileSync(profile+'/DevToolsActivePort','utf8').split('\n')[0];break}catch{await sleep(100)}}check(port,'Chrome launch');
 const targets=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(targets.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let id=0;const pending=new Map(),errors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const c=pending.get(m.id);if(c){pending.delete(m.id);m.error?c.reject(m.error):c.resolve(m.result)}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params)};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}))});
 const ev=async expression=>{const x=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(x.exceptionDetails)throw Error(JSON.stringify(x.exceptionDetails));return x.result.value};
 const sh="document.querySelector('theloi-pet-widget')?.shadowRoot",q=s=>sh+".querySelector("+JSON.stringify(s)+")";
 const wait=async(fn,label)=>{for(let i=0;i<50;i++){if(await fn()){check(true,label);return}await sleep(100)}throw Error(label)};
 const open=async()=>{await wait(()=>ev("!!"+sh+"?.querySelector('.support-pet__launcher')"),'widget ready');await ev("window.dispatchEvent(new Event('theloi:open-support'))");await sleep(120)};
 const ask=async(text)=>{await ev("(()=>{let i="+q('.support-pet__composer input')+";Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,"+JSON.stringify(text)+");i.dispatchEvent(new Event('input',{bubbles:true,composed:true}));})()");await sleep(100);await ev(q('.support-pet__send')+".click()")};
 await call('Runtime.enable');await call('Page.enable');await call('Page.navigate',{url:origin});await open();await ask('Stream test');
 await wait(()=>ev(q('.support-pet__launcher')+".dataset.petAction==='review'"),'thinking uses original review animation before first token');
 await wait(()=>ev("!!"+q('.support-pet__message--typing')+"&&"+q('.support-pet__message--typing')+".textContent.includes('First chunk')"),'first chunk rendered before HTTP completion');
 check(await ev(q('.support-pet__send')+".disabled===true&&"+q('.support-pet__composer input')+".disabled===true"),'send button and input disabled while streaming');
 check(await ev("!"+sh+".textContent.includes('Second chunk')"),'not buffered until final response');
 check(await ev(q('.support-pet__launcher')+".dataset.petAction==='talking'"),'streaming uses dedicated talking animation');
 check(await ev(q('.support-pet__launcher .support-pet__sprite')+".dataset.spriteAtlas==='extension'"),'live streaming uses extension atlas');
 await wait(()=>ev(sh+".textContent.includes('Second chunk')&&!"+q('.support-pet__message--typing')),'final chunk rendered');
 check(await ev(q('.support-pet__speech')+".textContent.includes('♥')"),'validated AI emotion received');
 await ask('Stop test');await wait(()=>ev("!!"+q('.support-pet__message--typing')+"&&"+q('.support-pet__message--typing')+".textContent.includes('First chunk')"),'second request streaming');
 await ev(q('.support-pet__stop')+".click()");await wait(()=>ev(sh+".textContent.includes('Đã dừng')"),'stop keeps partial answer');
 await wait(()=>aborted>0,'HTTP stream aborted');
 await call('Page.reload');await open();check(await ev(sh+".textContent.includes('Đã dừng')"),'session history restored after reload');
 await ev(q('button[aria-label="Hội thoại mới"]')+".click()");await sleep(150);check(await ev("!"+sh+".textContent.includes('Đã dừng')"),'new conversation clears history');
 check(calls===2&&errors.length===0,'two HTTP requests and zero JS exceptions');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{ws?.close();chrome?.kill();server?.closeAllConnections();server?.close();setTimeout(()=>{try{fs.rmSync(tmp,{recursive:true,force:true})}catch{}},500)});
