(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const state = { files: [], active: 0, tab: 'resize', sprite: { zoom: 4, fit: false, rect: null, original: null, crop: null, flipX: false, flipY: false, history: [], drag: null } };
  const tabs = {
    resize: ['IMAGE TRANSFORM','Resize PNG','Set exact dimensions or scale pixel art by an integer factor.'],
    canvas: ['CANVAS EDITOR','Adjust Canvas','Change the transparent canvas without scaling the artwork.'],
    crop: ['IMAGE TRANSFORM','Crop PNG','Extract an exact rectangular region from the source image.'],
    batch: ['BATCH PROCESSING','Batch Resize','Apply the current resize settings to every selected PNG.'],
    inspect: ['IMAGE INFORMATION','Inspect PNG','Review image dimensions, file size and transparency.'],
    sprite: ['ART TRANSFORM','Art Transform','Move, scale and position artwork inside a fixed output frame.']
  };
  const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
  const activeFile = () => state.files[state.active];
  const formatBytes = n => n < 1024 ? n+' B' : n < 1048576 ? (n/1024).toFixed(1)+' KB' : (n/1048576).toFixed(2)+' MB';
  const safeName = name => name.replace(/\.png$/i,'').replace(/[^a-z0-9._-]+/gi,'-').replace(/^-+|-+$/g,'') || 'image';
  function showStatus(message, error=false){ $('status').textContent=message; $('status').style.color=error?'#ff9d9d':'var(--accent)'; }
  function loadImage(file){
    return new Promise((resolve,reject)=>{
      const url=URL.createObjectURL(file), img=new Image();
      img.onload=()=>resolve({file,img,url});
      img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Could not read '+file.name));};
      img.src=url;
    });
  }
  function currentDimensions(){ const f=activeFile(); return f?{w:f.img.naturalWidth,h:f.img.naturalHeight}:null; }
  function setDefaults(){
    const d=currentDimensions(); if(!d)return;
    $('width').value=128; $('height').value=192;
    $('canvas-width').value=d.w; $('canvas-height').value=d.h;
    $('crop-x').value=0; $('crop-y').value=0;
    $('crop-width').value=d.w; $('crop-height').value=d.h;
    $('filename').value=safeName(activeFile().file.name)+'-resized';
    $('sprite-filename').value=safeName(activeFile().file.name)+'-adjusted';
    initializeSprite();
  }
  function selectFile(index){
    state.active=clamp(index,0,state.files.length-1);
    const f=activeFile(); if(!f)return;
    $('source-thumb').src=f.url; $('source-preview').src=f.url;
    $('source-name').textContent=f.file.name;
    $('source-meta').textContent=f.img.naturalWidth+' × '+f.img.naturalHeight+' · '+formatBytes(f.file.size);
    $('source-size').textContent=f.img.naturalWidth+' × '+f.img.naturalHeight;
    $('file-count').textContent=(state.active+1)+' / '+state.files.length+' FILE'+(state.files.length===1?'':'S');
    setDefaults(); renderPreview();
  }
  async function addFiles(list){
    const files=Array.from(list||[]).filter(f=>f.type==='image/png'||f.name.toLowerCase().endsWith('.png'));
    if(!files.length){showStatus('Please choose PNG files.',true);return;}
    const loaded=await Promise.all(files.map(loadImage));
    state.files.forEach(f=>URL.revokeObjectURL(f.url));
    state.files=loaded; $('dropzone').classList.add('hidden'); $('editor').classList.remove('hidden');
    selectFile(0); showStatus('Loaded '+loaded.length+' PNG file'+(loaded.length===1?'.':'s.'));
    if(state.tab==='batch')renderPreview();
  }
  function dimensions(){
    const d=currentDimensions(); if(!d)return null;
    if(state.tab==='canvas') return {w:clamp(+$('canvas-width').value||d.w,1,12000),h:clamp(+$('canvas-height').value||d.h,1,12000)};
    if(state.tab==='crop') return {w:clamp(+$('crop-width').value||d.w,1,d.w),h:clamp(+$('crop-height').value||d.h,1,d.h)};
    return {w:clamp(+$('width').value||d.w,1,12000),h:clamp(+$('height').value||d.h,1,12000)};
  }
  function drawOutput(target){
    const f=activeFile(); if(!f)return null;
    const d=currentDimensions(), out=dimensions(), ctx=target.getContext('2d');
    target.width=out.w; target.height=out.h;
    ctx.clearRect(0,0,out.w,out.h);
    if(state.tab==='canvas'){
      const anchor=$('anchor').value;
      let x=Math.floor((out.w-d.w)/2),y=Math.floor((out.h-d.h)/2);
      if(anchor==='top-left'){x=0;y=0;} else if(anchor==='top'){y=0;} else if(anchor==='bottom'){y=out.h-d.h;}
      ctx.drawImage(f.img,x,y);
    } else if(state.tab==='crop'){
      const x=clamp(+$('crop-x').value||0,0,d.w-1),y=clamp(+$('crop-y').value||0,0,d.h-1);
      const w=clamp(out.w,1,d.w-x),h=clamp(out.h,1,d.h-y);
      target.width=w;target.height=h;ctx.drawImage(f.img,x,y,w,h,0,0,w,h);
    } else {
      ctx.imageSmoothingEnabled=$('resample').value==='smooth';
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(f.img,0,0,out.w,out.h);
    }
    return {w:target.width,h:target.height};
  }
  function renderPreview(){
    if(!activeFile())return;
    try{
      const result=drawOutput($('preview'));
      $('output-size').textContent=result.w+' × '+result.h;
      if(state.tab==='inspect')renderStats();
    }catch(e){showStatus(e.message,true);}
  }
  function renderStats(){
    const f=activeFile(),img=f.img;
    const c=document.createElement('canvas');c.width=1;c.height=1;
    const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,1,1);
    let alpha='Present / unknown';
    try{alpha=ctx.getImageData(0,0,1,1).data[3]<255?'Transparency detected':'No transparency in sampled pixel';}catch(_){}
    const items=[['Width',img.naturalWidth+' px'],['Height',img.naturalHeight+' px'],['Aspect ratio',(img.naturalWidth/img.naturalHeight).toFixed(3)],['File size',formatBytes(f.file.size)],['Format','PNG'],['Alpha channel',alpha]];
    $('stats').innerHTML=items.map(([k,v])=>'<div class="stat"><span>'+k+'</span><b>'+v+'</b></div>').join('');
  }
  function setTab(tab){
    state.tab=tab;
    document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
    $('module-kicker').textContent=tabs[tab][0];$('module-title').textContent=tabs[tab][1];$('module-desc').textContent=tabs[tab][2];
    ['resize','canvas','crop','batch','inspect','sprite'].forEach(k=>$('settings-'+k).classList.toggle('hidden',k!==tab));
    $('export-btn').textContent=tab==='inspect'?'↓ Download original':'↓ Export PNG';
    $('filename').parentElement.classList.toggle('hidden',tab==='inspect'||tab==='sprite');
    $('export-btn').classList.toggle('hidden',tab==='sprite');
    if(tab==='sprite') renderSprite(); else renderPreview();
  }
  function exportCanvas(canvas,name){
    return new Promise(resolve=>canvas.toBlob(blob=>{
      if(!blob){showStatus('PNG export failed.',true);resolve(false);return;}
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name+'.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);resolve(true);
    },'image/png'));
  }
  async function exportCurrent(){
    if(!activeFile())return;
    if(state.tab==='inspect'){
      const a=document.createElement('a');a.href=activeFile().url;a.download=activeFile().file.name;a.click();showStatus('Original PNG downloaded.');return;
    }
    if(state.tab==='batch'){
      const original=state.active, targetWidth=+$('width').value, targetHeight=+$('height').value;
      for(let i=0;i<state.files.length;i++){
        selectFile(i);
        $('width').value=targetWidth; $('height').value=targetHeight;
        const c=document.createElement('canvas');drawOutput(c);
        const d=dimensions(),suffix=$('suffix').checked?'-'+d.w+'x'+d.h:'';
        await exportCanvas(c,safeName(state.files[i].file.name)+suffix);
        await new Promise(r=>setTimeout(r,120));
      }
      selectFile(original);$('width').value=targetWidth;$('height').value=targetHeight;renderPreview();
      showStatus('Batch export started for '+state.files.length+' files.');return;
    }
    const c=document.createElement('canvas');drawOutput(c);
    const name=safeName($('filename').value||'image');
    const ok=await exportCanvas(c,name);if(ok)showStatus('Exported '+name+'.png');
  }

  // Art Transform: isolate the visible alpha bounds as a movable object.
  function initializeSprite(){
    const f=activeFile(); if(!f)return;
    const w=f.img.naturalWidth,h=f.img.naturalHeight;
    const scan=document.createElement('canvas');scan.width=w;scan.height=h;
    const sctx=scan.getContext('2d',{willReadFrequently:true});sctx.drawImage(f.img,0,0);
    const pixels=sctx.getImageData(0,0,w,h).data;
    let minX=w,minY=h,maxX=-1,maxY=-1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]>0){if(x<minX)minX=x;if(y<minY)minY=y;if(x>maxX)maxX=x;if(y>maxY)maxY=y;}
    if(maxX<0){minX=0;minY=0;maxX=w-1;maxY=h-1;}
    const crop={x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1};
    state.sprite.crop=crop;
    state.sprite.original={x:minX,y:minY,w:crop.w,h:crop.h};
    state.sprite.rect={...state.sprite.original};
    state.sprite.history=[];state.sprite.zoom=4;state.sprite.fit=false;state.sprite.flipX=false;state.sprite.flipY=false;state.sprite.drag=null;
    renderSprite();
  }
  function spriteZoom(){
    const f=activeFile();if(!f)return 4;
    if(!state.sprite.fit)return state.sprite.zoom;
    const stage=$('sprite-stage-wrap'),w=f.img.naturalWidth,h=f.img.naturalHeight;
    return Math.max(1,Math.min(4,(stage.clientWidth-28)/w,620/h));
  }
  function pushSpriteHistory(){
    state.sprite.history.push({rect:{...state.sprite.rect},flipX:state.sprite.flipX,flipY:state.sprite.flipY});
    if(state.sprite.history.length>40)state.sprite.history.shift();
  }
  function drawSpriteArtwork(ctx,image,crop,r,flipX,flipY){
    ctx.save();
    ctx.translate(r.x+(flipX?r.w:0),r.y+(flipY?r.h:0));
    ctx.scale(flipX?-1:1,flipY?-1:1);
    ctx.drawImage(image,crop.x,crop.y,crop.w,crop.h,0,0,r.w,r.h);
    ctx.restore();
  }
  function renderSprite(){
    const f=activeFile(),canvas=$('sprite-canvas');if(!f||!canvas)return;
    const w=f.img.naturalWidth,h=f.img.naturalHeight,zoom=spriteZoom(),r=state.sprite.rect;
    canvas.width=w;canvas.height=h;
    canvas.style.width=(w*zoom)+'px';canvas.style.height=(h*zoom)+'px';
    const ctx=canvas.getContext('2d');ctx.clearRect(0,0,w,h);ctx.imageSmoothingEnabled=false;
    drawSpriteArtwork(ctx,f.img,state.sprite.crop,r,state.sprite.flipX,state.sprite.flipY);
    // Selection boundary and four corner handles are editor-only overlays.
    ctx.save();ctx.strokeStyle='#00bfa5';ctx.lineWidth=Math.max(.35,1/zoom);ctx.setLineDash([2/zoom,2/zoom]);ctx.strokeRect(r.x,r.y,r.w,r.h);ctx.setLineDash([]);
    const handle=Math.max(2.2,4/zoom);
    [[r.x,r.y],[r.x+r.w,r.y],[r.x,r.y+r.h],[r.x+r.w,r.y+r.h]].forEach(([x,y])=>{ctx.fillStyle='#eafffa';ctx.strokeStyle='#008f7a';ctx.lineWidth=Math.max(.5,1/zoom);ctx.beginPath();ctx.rect(x-handle,y-handle,handle*2,handle*2);ctx.fill();ctx.stroke();});
    ctx.restore();
    $('sprite-frame-readout').textContent='OUTPUT FRAME '+w+' × '+h;
    $('sprite-scale-readout').textContent='ART SCALE '+Math.round(r.w/state.sprite.original.w*100)+'%';
    $('sprite-position-readout').textContent='POSITION '+Math.round(r.x)+', '+Math.round(r.y);
    document.querySelectorAll('[data-zoom]').forEach(b=>b.classList.toggle('selected',!state.sprite.fit&&+b.dataset.zoom===state.sprite.zoom));
  }
  function spritePoint(e){
    const canvas=$('sprite-canvas'),rect=canvas.getBoundingClientRect();
    return {x:(e.clientX-rect.left)*(canvas.width/rect.width),y:(e.clientY-rect.top)*(canvas.height/rect.height)};
  }
  function hitSpriteHandle(p,r){
    const radius=Math.max(5,8/spriteZoom());
    const handles=[['nw',r.x,r.y],['ne',r.x+r.w,r.y],['sw',r.x,r.y+r.h],['se',r.x+r.w,r.y+r.h]];
    for(const [name,x,y] of handles)if(Math.hypot(p.x-x,p.y-y)<=radius)return name;
    return null;
  }
  function spritePointerDown(e){
    if(state.tab!=='sprite'||!activeFile())return;
    const p=spritePoint(e),r=state.sprite.rect,handle=hitSpriteHandle(p,r);
    if(!handle&&(p.x<r.x||p.x>r.x+r.w||p.y<r.y||p.y>r.y+r.h))return;
    pushSpriteHistory();state.sprite.drag={mode:handle?'resize':'move',handle,start:p,rect:{...r}};
    $('sprite-canvas').setPointerCapture(e.pointerId);e.preventDefault();
  }
  function spritePointerMove(e){
    const drag=state.sprite.drag;if(!drag)return;
    const p=spritePoint(e),dx=p.x-drag.start.x,dy=p.y-drag.start.y,base=drag.rect;
    if(drag.mode==='move'){state.sprite.rect={...base,x:base.x+dx,y:base.y+dy};}
    else{
      const aspect=base.w/base.h,handle=drag.handle;
      const anchorX=handle.includes('w')?base.x+base.w:base.x;
      const anchorY=handle.includes('n')?base.y+base.h:base.y;
      const rawW=Math.abs(p.x-anchorX),rawH=Math.abs(p.y-anchorY);
      const width=Math.max(1,Math.max(rawW,rawH*aspect)),height=Math.max(1,width/aspect);
      state.sprite.rect={x:handle.includes('w')?anchorX-width:anchorX,y:handle.includes('n')?anchorY-height:anchorY,w:width,h:height};
    }
    renderSprite();e.preventDefault();
  }
  function spritePointerUp(){state.sprite.drag=null;}
  function resetSprite(){if(!state.sprite.original)return;pushSpriteHistory();state.sprite.rect={...state.sprite.original};state.sprite.flipX=false;state.sprite.flipY=false;renderSprite();}
  function flipSprite(axis){
    if(!state.sprite.rect)return;
    pushSpriteHistory();
    if(axis==='horizontal')state.sprite.flipX=!state.sprite.flipX;
    else state.sprite.flipY=!state.sprite.flipY;
    renderSprite();
  }
  function centerSprite(){if(!state.sprite.rect||!activeFile())return;pushSpriteHistory();const d=currentDimensions(),r=state.sprite.rect;state.sprite.rect={...r,x:(d.w-r.w)/2,y:(d.h-r.h)/2};renderSprite();}
  function undoSprite(){const previous=state.sprite.history.pop();if(previous){state.sprite.rect=previous.rect;state.sprite.flipX=previous.flipX;state.sprite.flipY=previous.flipY;renderSprite();}}
  async function exportSprite(){
    if(!activeFile()||!state.sprite.rect)return;
    const f=activeFile(),d=currentDimensions(),r=state.sprite.rect,c=document.createElement('canvas');
    c.width=d.w;c.height=d.h;
    const ctx=c.getContext('2d');ctx.clearRect(0,0,d.w,d.h);ctx.imageSmoothingEnabled=false;
    drawSpriteArtwork(ctx,f.img,state.sprite.crop,r,state.sprite.flipX,state.sprite.flipY);
    const ok=await exportCanvas(c,safeName($('sprite-filename').value||'sprite-adjusted'));
    if(ok)showStatus('Exported fixed-frame sprite: '+d.w+' × '+d.h+'.');
  }
  document.querySelectorAll('[data-zoom]').forEach(b=>b.addEventListener('click',()=>{state.sprite.zoom=+b.dataset.zoom;state.sprite.fit=false;renderSprite();}));
  $('fit-zoom').addEventListener('click',()=>{state.sprite.fit=true;renderSprite();});
  $('sprite-canvas').addEventListener('pointerdown',spritePointerDown);
  $('sprite-canvas').addEventListener('pointermove',spritePointerMove);
  $('sprite-canvas').addEventListener('pointerup',spritePointerUp);
  $('sprite-canvas').addEventListener('pointercancel',spritePointerUp);
  $('sprite-flip-h').addEventListener('click',()=>flipSprite('horizontal'));
  $('sprite-flip-v').addEventListener('click',()=>flipSprite('vertical'));
  $('sprite-reset').addEventListener('click',resetSprite);
  $('sprite-center').addEventListener('click',centerSprite);
  $('sprite-undo').addEventListener('click',undoSprite);
  $('sprite-export').addEventListener('click',exportSprite);

  $('dropzone').addEventListener('click',()=>$('file-input').click());
  $('dropzone').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('file-input').click();}});
  $('file-input').addEventListener('change',e=>addFiles(e.target.files));
  $('dropzone').addEventListener('dragover',e=>{e.preventDefault();$('dropzone').classList.add('dragover');});
  $('dropzone').addEventListener('dragleave',()=>$('dropzone').classList.remove('dragover'));
  $('dropzone').addEventListener('drop',e=>{e.preventDefault();$('dropzone').classList.remove('dragover');addFiles(e.dataTransfer.files);});
  document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.tab)));
  ['width','height','canvas-width','canvas-height','crop-x','crop-y','crop-width','crop-height','anchor','resample'].forEach(id=>$(id).addEventListener('input',e=>{
    if(id==='width'&&$('lock-ratio').checked&&currentDimensions())$('height').value=Math.max(1,Math.round((+$('width').value||1)*currentDimensions().h/currentDimensions().w));
    if(id==='height'&&$('lock-ratio').checked&&currentDimensions())$('width').value=Math.max(1,Math.round((+$('height').value||1)*currentDimensions().w/currentDimensions().h));
    renderPreview();
  }));
  document.querySelectorAll('[data-scale]').forEach(b=>b.addEventListener('click',()=>{
    const d=currentDimensions(),s=+b.dataset.scale;if(!d)return;
    $('width').value=Math.max(1,Math.round(d.w*s));$('height').value=Math.max(1,Math.round(d.h*s));renderPreview();
  }));
  $('export-btn').addEventListener('click',exportCurrent);
  $('clear-btn').addEventListener('click',()=>{
    state.files.forEach(f=>URL.revokeObjectURL(f.url));state.files=[];state.active=0;
    $('editor').classList.add('hidden');$('dropzone').classList.remove('hidden');$('file-input').value='';showStatus('');
  });
  window.addEventListener('beforeunload',()=>state.files.forEach(f=>URL.revokeObjectURL(f.url)));
})();