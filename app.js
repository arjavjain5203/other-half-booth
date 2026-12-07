import {decodeInvite,validateInvite} from './codec.js';
import {invitationRequest} from './api-client.js';
const $ = id => document.getElementById(id);
const state = {left:[],right:[],side:'left',filter:'color',color:'#fffaf2',caption:'',date:new Date().toISOString().slice(0,10),busy:false,facing:'user',stream:null,video:null,position:0};
const filters={color:'none',mono:'grayscale(1)',warm:'sepia(.4) saturate(.85) contrast(1.06)'};
let shareData = null;
let audio = null;
function status(message=''){$('status').textContent=message;}
function stopCamera(){if(state.stream)state.stream.getTracks().forEach(track=>track.stop());state.stream=null;state.video=null;}
function render(){
  const frames=$('frames');frames.replaceChildren();
  for(let i=0;i<4;i++){
    const row=document.createElement('div');row.className='frame';
    for(const side of ['left','right']){
      const half=document.createElement('div');half.className='half'+(side==='right'?' theirs':'');half.dataset.side=side;half.dataset.index=i;
      if(state[side][i]){const img=new Image();img.src=state[side][i];img.alt=`${side==='left'?'First':'Second'} person's pose ${i+1}`;half.append(img);}
      else if(state.video && side===state.side && i===state.position){state.video.style.filter=filters[state.filter];half.append(state.video);}
      else {const placeholder=document.createElement('span');placeholder.className='placeholder';const doodle=document.createElement('span');doodle.className='doodle';doodle.textContent=side==='left'?['✳','✧','☼','♡'][i]:['♡','✳','✧','☽'][i];const label=document.createElement('span');label.textContent=side===state.side?'your half':(state.side==='left'?'their half':'your person');placeholder.append(doodle,label);half.append(placeholder);}
      row.append(half);
    }
    if(!state.left[i]&&!state.right[i]){const heart=document.createElement('span');heart.className='center-heart';heart.textContent='♡';row.append(heart);}
    const num=document.createElement('span');num.className='frame-index';num.textContent=String(i+1).padStart(2,'0');row.append(num);frames.append(row);
  }
  $('paper').style.setProperty('--paper',state.color);
  document.querySelectorAll('[data-color]').forEach(b=>b.classList.toggle('selected',b.dataset.color===state.color));
  $('strip-caption').textContent=state.caption||'different places, same us';
  $('strip-date').textContent=new Date(state.date+'T12:00:00').toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}).toUpperCase();
}
function result(){stopCamera();state.busy=false;document.body.classList.remove('capturing');$('controls').hidden=true;$('session-controls').hidden=true;$('result-controls').hidden=false;$('caption').value=state.caption;
  const complete=state.left.length===4&&state.right.length===4;
  $('description').textContent=complete?'Two places. Four little moments. Your shared keepsake is ready to save, and send back to your person.':'Your half is ready. Send a little invitation and let your person complete the picture.';
  $('share').firstChild.textContent=complete?'send our finished strip ':'send to my other half ';
  $('download').textContent=complete?'save our photo strip':'save my half';
  $('booth-label').textContent=complete?'TWO PLACES. ONE LITTLE MOMENT.':'HALF A STRIP. A WHOLE LOT OF LOVE.';
  $('step1').classList.remove('active');$('step2').classList.toggle('active',!complete);$('step3').classList.toggle('active',complete);
  status(complete?'Made together ♡':'Ready for your other half.');render();persist();
}
function persist(){try{sessionStorage.setItem('other-half-draft',JSON.stringify({left:state.left,right:state.right,side:state.side,color:state.color,caption:state.caption,date:state.date}));}catch{}}
async function camera(){
  if(state.busy)return;
  status('Opening your camera…');$('start').disabled=true;
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('Camera unavailable in this browser. Open in Chrome or Safari, or choose four photos.');
    stopCamera();state.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:state.facing,width:{ideal:1280},height:{ideal:720}},audio:false});
    const video=document.createElement('video');video.autoplay=true;video.muted=true;video.playsInline=true;video.srcObject=state.stream;await video.play();state.video=video;state.position=0;
    $('controls').hidden=true;$('result-controls').hidden=true;$('session-controls').hidden=false;$('capture').disabled=false;render();status('Get comfy. Each pose has a three-second countdown.');
  }catch(e){stopCamera();status(e.name==='NotAllowedError'?'Camera permission was declined. Allow it in your browser settings, or choose four photos.':e.name==='NotFoundError'?'No camera found. You can choose four photos instead.':e.message||'Could not open the camera. Try choosing photos.');}
  finally{$('start').disabled=false;}
}
function beep(freq=660){try{audio??=new(window.AudioContext||window.webkitAudioContext)();audio.resume();const oscillator=audio.createOscillator(),gain=audio.createGain();oscillator.type='sine';oscillator.frequency.value=freq;gain.gain.setValueAtTime(.035,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.12);oscillator.connect(gain);gain.connect(audio.destination);oscillator.start();oscillator.stop(audio.currentTime+.13);}catch{}}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function crop(source,mirror=false){
  const canvas=document.createElement('canvas');canvas.width=224;canvas.height=164;const ctx=canvas.getContext('2d');
  const width=source.videoWidth||source.naturalWidth,height=source.videoHeight||source.naturalHeight;
  if(!width||!height)throw new Error('This photo could not be read. Choose a JPG, PNG, or WebP image.');
  const ratio=canvas.width/canvas.height;let sw=width,sh=height;if(width/height>ratio)sw=height*ratio;else sh=width/ratio;
  ctx.filter=filters[state.filter];if(mirror){ctx.translate(canvas.width,0);ctx.scale(-1,1);}ctx.drawImage(source,(width-sw)/2,(height-sh)/2,sw,sh,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',.63);
}
async function capture(){
  if(state.busy||!state.video)return;state.busy=true;document.body.classList.add('capturing');$('capture').disabled=true;$('switch').disabled=true;$('upload-active').disabled=true;
  try{beep(440);state[state.side]=[];
    for(let i=0;i<4;i++){
      state.position=i;render();const half=$('frames').children[i].querySelector(`[data-side="${state.side}"]`);const timer=document.createElement('span');timer.className='countdown';half.append(timer);
      for(let count=3;count>0;count--){timer.textContent=count;status(`Pose ${i+1} of 4 · ${count}`);beep(count===1?880:660);await delay(1000);if(!state.stream?.active)throw new Error('Your camera stopped. Reopen it or choose photos instead.');}
      state[state.side].push(crop(state.video,state.facing==='user'));timer.remove();beep(1100);$('paper').classList.remove('flash');void $('paper').offsetWidth;$('paper').classList.add('flash');await delay(250);
    }result();
  }catch(e){state[state.side]=[];state.position=0;status(e.message);render();}
  finally{state.busy=false;$('capture').disabled=false;$('switch').disabled=false;$('upload-active').disabled=false;document.body.classList.remove('capturing');}
}
async function uploadPhotos(event){
  const files=Array.from(event.target.files||[]);event.target.value='';if(!files.length)return;if(files.length!==4){status('Choose exactly four photos, one for each pose.');return;}
  if(files.some(f=>f.size>20*1024*1024)){status('Please choose photos smaller than 20 MB each.');return;}
  state.busy=true;status('Getting your photos ready…');
  try{const photos=[];for(const file of files){const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();photos.push(crop(img));}finally{URL.revokeObjectURL(url);}}state[state.side]=photos;result();}
  catch{status('One of these photos could not be opened. Try four JPG, PNG, or WebP photos.');}
  finally{state.busy=false;}
}
function payload(){return {v:1,left:state.left,...(state.right.length===4?{right:state.right}:{}),caption:state.caption,color:state.color,date:state.date};}
async function share(){
  $('share').disabled=true;status('Saving your invitation… The photo booth may take a minute to wake up.');
  try{
    shareData=payload();
    const result=await invitationRequest('/api/invitations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(shareData)});
    const url=new URL(location.pathname,location.origin);url.searchParams.set('s',result.id);
    $('share-link').value=url.href;$('share-status').textContent='Your invitation is ready. This link works for 7 days.';
    $('share-title').textContent=state.right.length===4?'Made together. Keep it forever.':'Your other half is waiting.';
    status('Your short invitation is ready ♡');$('share-dialog').showModal();
  }catch(e){status(e.message);}finally{$('share').disabled=false;}
}
function saveBlob(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function download(){
  $('download').disabled=true;status('Printing your little keepsake…');
  try{
    await document.fonts.ready;const canvas=document.createElement('canvas');canvas.width=1000;canvas.height=1750;const ctx=canvas.getContext('2d');ctx.fillStyle=state.color;ctx.fillRect(0,0,1000,1750);ctx.fillStyle='#81766a';ctx.font='18px sans-serif';ctx.fillText('OTHER HALF',50,48);ctx.textAlign='right';ctx.fillText('YOU + ME',950,48);ctx.textAlign='left';
    for(let i=0;i<4;i++)for(const [col,side] of ['left','right'].entries()){
      const x=50+col*450,y=80+i*366;ctx.fillStyle=col?'#e9e2d7':'#d0c3b0';ctx.fillRect(x,y,450,346);
      if(state[side][i]){const img=new Image();img.src=state[side][i];await img.decode();ctx.drawImage(img,x,y,450,346);}else{ctx.fillStyle='#a89a86';ctx.font='italic 26px Georgia';ctx.textAlign='center';ctx.fillText('waiting for your half ♡',x+225,y+180);ctx.textAlign='left';}
    }
    ctx.textAlign='center';ctx.fillStyle='#292722';ctx.font='italic 34px "DM Serif Display", Georgia';ctx.fillText(state.caption||'different places, same us',500,1604,900);ctx.fillStyle='#a4433c';ctx.font='45px Georgia';ctx.fillText('♡',500,1660);ctx.fillStyle='#9d9385';ctx.font='17px sans-serif';ctx.fillText($('strip-date').textContent,500,1710);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('Could not create the image. Please try again.');saveBlob(blob,'our-other-half.png');status('Your strip is ready. Keep this little moment ♡');
  }catch(e){status(e.message||'Could not save the strip. Please try again.');}finally{$('download').disabled=false;}
}
async function acceptInvite(value){
  const invite=validateInvite(value);stopCamera();Object.assign(state,invite,{side:invite.right?'left':'right',right:invite.right||[],position:0});$('caption').value=state.caption;$('step1').classList.remove('active');$('step2').classList.add('active');$('result-controls').hidden=true;$('session-controls').hidden=true;$('controls').hidden=false;
  if(invite.right){result();$('retry').hidden=true;}else{$('description').textContent='Someone saved a space just for you. Take four poses beside their photos, and make this little moment yours.';$('start').firstChild.textContent='finish our photo strip ';$('booth-label').textContent='THEY SAVED A SPACE FOR YOU';status('Your person’s half is here. It’s your turn ♡');render();persist();}
}
$('start').onclick=camera;$('capture').onclick=capture;
for(const id of ['upload','upload-active'])$(id).onclick=()=>{if(!state.busy)$('file-input').click();};$('file-input').onchange=uploadPhotos;
$('switch').onclick=async()=>{state.facing=state.facing==='user'?'environment':'user';await camera();};
for(const button of document.querySelectorAll('[data-filter]'))button.onclick=()=>{state.filter=button.dataset.filter;document.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('selected',b===button));if(state.video)state.video.style.filter=filters[state.filter];};
for(const button of document.querySelectorAll('[data-color]'))button.onclick=()=>{state.color=button.dataset.color;document.querySelectorAll('[data-color]').forEach(b=>b.classList.toggle('selected',b===button));render();persist();};
$('caption').oninput=event=>{state.caption=event.target.value;render();persist();};$('share').onclick=share;$('download').onclick=download;
$('retry').onclick=()=>{state[state.side]=[];$('result-controls').hidden=true;$('controls').hidden=false;$('session-controls').hidden=true;status('A fresh start for your half.');render();persist();};
$('help').onclick=()=>$('help-dialog').showModal();$('close-help').onclick=$('help-done').onclick=()=>$('help-dialog').close();$('close-share').onclick=()=>$('share-dialog').close();
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('share-link').value);$('share-status').textContent='Copied. Send a little love ♡';}catch{$('share-link').focus();$('share-link').select();$('share-status').textContent='Select and copy the link above.';}};
$('native-share').onclick=async()=>{try{if(!navigator.share){$('copy').click();return;}await navigator.share({title:'Your other half ♡',text:'I saved a space for you. Finish our photo strip!',url:$('share-link').value});$('share-status').textContent='A little closer ♡';}catch(e){if(e.name!=='AbortError')$('share-status').textContent='This app could not share the invitation. Try copying the link instead.';}};
$('save-invite').onclick=()=>saveBlob(new Blob([JSON.stringify(shareData)],{type:'application/json'}),'for-my-other-half.otherhalf');
$('open-invite').onclick=()=>$('invite-input').click();$('invite-input').onchange=async event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;if(file.size>800000){status('This invitation file is too large. Ask for a fresh one.');return;}try{await acceptInvite(JSON.parse(await file.text()));history.replaceState(null,'',location.pathname);}catch(e){status(e.message||'This invitation could not be read.');}};
window.addEventListener('pagehide',stopCamera);
render();
try{
  const shortId=new URLSearchParams(location.search).get('s');
  const fragment=new URLSearchParams(location.hash.slice(1));
  if(shortId){
    if(!/^[A-Za-z0-9_-]{24}$/.test(shortId))throw new Error('This invitation link is incomplete. Ask your person for a new link.');
    $('start').disabled=true;$('upload').disabled=true;status('Opening your invitation… The photo booth may take a minute to wake up.');
    try{const result=await invitationRequest('/api/invitations/'+shortId);await acceptInvite(result.invitation);}finally{$('start').disabled=false;$('upload').disabled=false;}
  }
  else if(fragment.has('invite'))await acceptInvite(await decodeInvite(fragment.get('invite')));
  else{let saved;try{saved=JSON.parse(sessionStorage.getItem('other-half-draft'));}catch{}if(saved&&saved.left?.length===4){validateInvite({v:1,...saved,right:saved.right?.length===4?saved.right:undefined});Object.assign(state,saved);if(state[state.side]?.length===4)result();else await acceptInvite({v:1,...saved,right:undefined});}}
}catch(e){status(e.message);}
