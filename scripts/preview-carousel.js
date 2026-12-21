const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const {pathToFileURL} = require('url');
const root = path.resolve(__dirname, '..');
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const evidence = path.join(root, 'docs', 'evidencias');
function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
async function main() {
  const profile = path.join(os.tmpdir(), 'deltaflix-carousel-preview-' + Date.now());
  const chrome = cp.spawn(chromePath, ['--headless','--no-sandbox','--allow-file-access-from-files','--disable-gpu','--disable-gpu-sandbox','--disable-gpu-compositing','--disable-accelerated-2d-canvas','--disable-features=Vulkan,UseSkiaRenderer,CanvasOopRasterization,UseDMSAAForTiles','--no-first-run','--no-default-browser-check','--remote-debugging-pipe','--window-size=1920,1080','--force-device-scale-factor=1','--user-data-dir=' + profile,'about:blank'], {stdio:['ignore','ignore','pipe','pipe','pipe']});
  let logs=''; chrome.stderr.on('data',b=>logs+=b.toString());
  let buffer = Buffer.alloc(0), nextId=0; const pending = new Map();
  chrome.stdio[4].on('data', chunk => {
    buffer = Buffer.concat([buffer,chunk]); let at;
    while ((at=buffer.indexOf(0))>=0) {
      const raw=buffer.subarray(0,at).toString(); buffer=buffer.subarray(at+1);
      if (!raw) continue; let msg; try { msg=JSON.parse(raw); } catch(e) { continue; }
      if (msg.id && pending.has(msg.id)) { const item=pending.get(msg.id); pending.delete(msg.id); if (msg.error) item.reject(new Error(msg.error.message)); else item.resolve(msg.result); }
    }
  });
  function send(method, params={}, sessionId) {
    const id=++nextId; const payload={id,method,params}; if(sessionId) payload.sessionId=sessionId;
    return new Promise((res,rej)=>{pending.set(id,{resolve:res,reject:rej}); chrome.stdio[3].write(Buffer.concat([Buffer.from(JSON.stringify(payload)),Buffer.from([0])])); setTimeout(()=>{if(pending.has(id)){pending.delete(id);rej(new Error('CDP timeout: '+method));}},10000);});
  }
  async function evaluate(session, expression) {
    const response=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true},session);
    if(response.exceptionDetails) throw new Error((response.exceptionDetails.exception && response.exceptionDetails.exception.description) || response.exceptionDetails.text || 'Runtime evaluation failed');
    return response.result.value;
  }
  async function screenshot(session,name) {
    const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:true},session);
    fs.writeFileSync(path.join(evidence,name),Buffer.from(shot.data,'base64'));
  }
  try {
    let target; for(let i=0;i<30;i++){ try { target=await send('Target.createTarget',{url:'about:blank'}); break; } catch(e) { await wait(200); } }
    if(!target) throw new Error('Chrome remote debugging pipe did not initialize: '+logs);
    const attached=await send('Target.attachToTarget',{targetId:target.targetId,flatten:true}); const sid=attached.sessionId;
    await send('Page.enable',{},sid); await send('Runtime.enable',{},sid);
    await send('Page.addScriptToEvaluateOnNewDocument',{source:'window.__dfxCarouselTrace=[];'},sid);
    await send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false},sid);
    await send('Emulation.setPageScaleFactor',{pageScaleFactor:1},sid);
    await send('Page.navigate',{url:pathToFileURL(path.join(root,'index.html')).href},sid); await wait(1500);
    const pageState=await evaluate(sid,"({location:location.href,ready:document.readyState,title:document.title,body:document.body?document.body.innerText.slice(0,300):null,ids:['tela-perfis','perfis-grid','inicio'].map(function(id){return !!document.getElementById(id);})})");
    console.log('PAGE',JSON.stringify(pageState));
    const profileState=await evaluate(sid,"({open:!!document.getElementById('tela-perfis')&&!document.getElementById('tela-perfis').hidden,tiles:document.querySelectorAll('#perfis-grid [data-perfil-selecao]').length,home:!!document.getElementById('inicio')&&!document.getElementById('inicio').hidden})");
    if(profileState.open){ await evaluate(sid,"document.querySelector('#perfis-grid [data-perfil-selecao]').click(); true"); await wait(400); }
    const rows=await evaluate(sid,"Array.prototype.map.call(document.querySelectorAll('#rows-container .catalog-row'),function(s){var r=s.querySelector('.poster-row');return {id:s.getAttribute('data-row'),title:(s.querySelector('.row-title')||{}).textContent||'',count:r?r.querySelectorAll('.poster-card').length:0,width:r?r.clientWidth:0,scroll:r?r.scrollWidth:0,initial:r?r.scrollLeft:0};})");
    const overflow=rows.filter(r=>r.scroll>r.width+2 && r.count>0);
    const summaries=[];
    for(const row of overflow.slice(0,4)){
      const selector=".catalog-row[data-row='"+row.id+"'] .poster-row";
      await evaluate(sid,"document.querySelector(\""+selector+"\").scrollIntoView({block:'center'}); true"); await wait(350);
      const before=await evaluate(sid,"(function(){var r=document.querySelector(\""+selector+"\");var s=r.parentNode.querySelector('[data-row-arrow=right]');return {scroll:r.scrollLeft,width:r.clientWidth,total:r.scrollWidth,first:r.querySelector('.poster-card').getBoundingClientRect().left,last:r.querySelectorAll('.poster-card')[r.querySelectorAll('.poster-card').length-1].getBoundingClientRect().right,firstTitle:r.querySelector('.poster-card').getAttribute('data-title'),arrowVisible:!!s&&!s.hidden};})()");
      await screenshot(sid,'preview-rolagem-'+row.id+'-inicio-1920x1080.png');
      const siblingBefore=await evaluate(sid,"Array.prototype.map.call(document.querySelectorAll('#rows-container .poster-row'),function(r){return r.scrollLeft;})");
      await evaluate(sid,"document.querySelector(\""+selector+"\").parentNode.querySelector('[data-row-arrow=right]').click(); true"); await wait(330);
      const middle=await evaluate(sid,"(function(){var r=document.querySelector(\""+selector+"\");var c=r.querySelectorAll('.poster-card');return {scroll:r.scrollLeft,width:r.clientWidth,total:r.scrollWidth,first:c[0].getBoundingClientRect().left,last:c[c.length-1].getBoundingClientRect().right,focus:document.activeElement.getAttribute('data-title'),leftVisible:!r.parentNode.querySelector('[data-row-arrow=left]').hidden,rightVisible:!r.parentNode.querySelector('[data-row-arrow=right]').hidden};})()");
      const siblingAfter=await evaluate(sid,"Array.prototype.map.call(document.querySelectorAll('#rows-container .poster-row'),function(r){return r.scrollLeft;})");
      await screenshot(sid,'preview-rolagem-'+row.id+'-avanco-1920x1080.png');
      let steps=0;
      while(steps<20){const hasRight=await evaluate(sid,"!document.querySelector(\""+selector+"\").parentNode.querySelector('[data-row-arrow=right]').hidden");if(!hasRight)break;await evaluate(sid,"document.querySelector(\""+selector+"\").parentNode.querySelector('[data-row-arrow=right]').click(); true");await wait(290);steps++;}
      const end=await evaluate(sid,"(function(){var r=document.querySelector(\""+selector+"\");var c=r.querySelectorAll('.poster-card');return {scroll:r.scrollLeft,width:r.clientWidth,total:r.scrollWidth,max:r.scrollWidth-r.clientWidth,lastLeft:c[c.length-1].getBoundingClientRect().left,lastRight:c[c.length-1].getBoundingClientRect().right,rowLeft:r.getBoundingClientRect().left,rowRight:r.getBoundingClientRect().right,lastTitle:c[c.length-1].getAttribute('data-title'),focus:document.activeElement.getAttribute('data-title'),rightVisible:!r.parentNode.querySelector('[data-row-arrow=right]').hidden};})()");
      await screenshot(sid,'preview-rolagem-'+row.id+'-fim-1920x1080.png');
      let backSteps=0;
      while(backSteps<20){const hasLeft=await evaluate(sid,"!document.querySelector(\""+selector+"\").parentNode.querySelector('[data-row-arrow=left]').hidden");if(!hasLeft)break;await evaluate(sid,"document.querySelector(\""+selector+"\").parentNode.querySelector('[data-row-arrow=left]').click(); true");await wait(290);backSteps++;}
      const returnStart=await evaluate(sid,"(function(){var r=document.querySelector(\""+selector+"\");var c=r.querySelectorAll('.poster-card');var a=c[0].getBoundingClientRect(),b=r.getBoundingClientRect();return {scroll:r.scrollLeft,firstTitle:c[0].getAttribute('data-title'),firstFullyVisible:a.left>=b.left-1&&a.right<=b.right+1,leftVisible:!r.parentNode.querySelector('[data-row-arrow=left]').hidden,rightVisible:!r.parentNode.querySelector('[data-row-arrow=right]').hidden,focus:document.activeElement.getAttribute('data-title')};})()");
      await screenshot(sid,'preview-rolagem-'+row.id+'-retorno-1920x1080.png');
      const remoteStart=await evaluate(sid,"(function(){var r=document.querySelector(\""+selector+"\");var c=r.querySelectorAll('.poster-card');c[0].focus();return {index:Array.prototype.indexOf.call(c,document.activeElement),title:document.activeElement.getAttribute('data-title'),scroll:r.scrollLeft,width:r.clientWidth,wrapper:r.parentNode.className};})()");
      let remoteSteps=0; const remoteTrace=[];
      while(remoteSteps<row.count+3){await send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39,nativeVirtualKeyCode:39},sid);await send('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39,nativeVirtualKeyCode:39},sid);await wait(300);remoteSteps++;remoteTrace.push(await evaluate(sid,"(function(){var r=document.querySelector(\""+selector+"\");var c=r.querySelectorAll('.poster-card');var a=document.activeElement.getBoundingClientRect(),b=r.getBoundingClientRect();return {index:Array.prototype.indexOf.call(c,document.activeElement),title:document.activeElement.getAttribute('data-title'),scroll:r.scrollLeft,width:r.clientWidth,cardRight:a.right,rowRight:b.right,wrapper:r.parentNode.className,trace:window.__dfxCarouselTrace.splice(0)};})()"));const found=await evaluate(sid,"(function(){var r=document.querySelector(\""+selector+"\");var c=r.querySelectorAll('.poster-card');return document.activeElement===c[c.length-1];})()");if(found)break;}
      const remoteEnd=await evaluate(sid,"(function(){var r=document.querySelector(\""+selector+"\");var c=r.querySelectorAll('.poster-card');var a=c[c.length-1].getBoundingClientRect(),b=r.getBoundingClientRect();return {scroll:r.scrollLeft,width:r.clientWidth,total:r.scrollWidth,rowLeft:b.left,rowRight:b.right,cardLeft:a.left,cardRight:a.right,wrapper:r.parentNode.className,lastFocused:document.activeElement===c[c.length-1],lastFullyVisible:a.left>=b.left-1&&a.right<=b.right+1,lastTitle:c[c.length-1].getAttribute('data-title')};})()");
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,nativeVirtualKeyCode:13},sid);await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,nativeVirtualKeyCode:13},sid);await wait(250);
      const detailOpen=await evaluate(sid,"(function(){var r=document.querySelector(\""+selector+"\");var c=r.querySelectorAll('.poster-card');var a=c[c.length-1].getBoundingClientRect(),b=r.getBoundingClientRect();return {open:!document.getElementById('detalhes').hidden,scroll:r.scrollLeft,cardRight:a.right,rowRight:b.right,fullyVisible:a.left>=b.left-1&&a.right<=b.right+1};})()");
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27,nativeVirtualKeyCode:27},sid);await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27,nativeVirtualKeyCode:27},sid);await wait(200);
      const returned=await evaluate(sid,"(function(){var r=document.querySelector(\""+selector+"\");var c=r.querySelectorAll('.poster-card');var a=c[c.length-1].getBoundingClientRect(),b=r.getBoundingClientRect();return {rowScroll:r.scrollLeft,width:r.clientWidth,total:r.scrollWidth,rowLeft:b.left,rowRight:b.right,cardLeft:a.left,cardRight:a.right,wrapper:r.parentNode.className,marginLeft:getComputedStyle(r).marginLeft,focusRestored:document.activeElement===c[c.length-1],lastFullyVisible:a.left>=b.left-1&&a.right<=b.right+1,detailsHidden:document.getElementById('detalhes').hidden};})()");
      const targetIndex=rows.filter(r=>r.count>0).findIndex(r=>r.id===row.id);
      summaries.push({id:row.id,title:row.title,count:row.count,before,middle,end,returnStart,siblingScrollStart:siblingBefore,siblingScrollAfterFirst:siblingAfter,otherRowsUnmoved:siblingBefore.every((v,i)=>i===targetIndex||Math.abs(v-siblingAfter[i])<1),remoteStart,remoteEnd,remoteTrace,detailOpen,returned,scrollPreservedAfterDetails:Math.abs(returned.rowScroll-remoteEnd.scroll)<1,arrowsToEnd:steps,arrowsToStart:backSteps});
    }
    const action=await evaluate(sid,"(function(){var s=document.querySelector('.catalog-row[data-row=\"acao\"]');if(!s)return null;var r=s.querySelector('.poster-row');return {title:s.querySelector('.row-title').textContent,count:r.querySelectorAll('.poster-card').length,width:r.clientWidth,scroll:r.scrollWidth,leftHidden:r.parentNode.querySelector('[data-row-arrow=left]').hidden,rightHidden:r.parentNode.querySelector('[data-row-arrow=right]').hidden};})()");
    fs.writeFileSync(path.join(evidence,'preview-rolagem-relatorio.json'),JSON.stringify({resolution:'1920x1080',deviceScaleFactor:1,pageScaleFactor:1,profileSelected:profileState.open,initialRows:rows,action,overflowRows:summaries},null,2),'utf8');
    console.log(JSON.stringify({profileState,rows,action,summaries},null,2));
  } catch(e){ console.error(e.stack+'\n'+logs); process.exitCode=1; }
  finally { try{chrome.kill();}catch(_){} }
}
main().catch(e=>{console.error(e.stack);process.exit(1);});
