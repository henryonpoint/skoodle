(()=>{
const colors=['#2652ed','#bc421a','#6f37bb','#08745e']
const names=['Blue','Orange','Purple','Green']
const reactions=['','👋','👏','❤️','⭐','😂']
const shapes={
 Blank:'<path d="M23 6h40l14 14v48H23zM63 6v14h14"/>',
 Island:'<path d="M5 59Q50 34 95 59Q51 73 5 59ZM45 48Q56 32 43 19M54 48Q60 33 47 19M46 19Q26 9 20 34L46 19Q64 9 78 30L46 19Q57 4 70 8M46 19Q36 2 29 8"/>',
 'T-shirt':'<path d="M35 6Q50 27 65 6L91 19L80 37L70 32V66H30V32L20 37L9 19Z"/>',
 Planet:'<circle cx="50" cy="37" r="26"/><ellipse cx="50" cy="38" rx="46" ry="9" transform="rotate(-22 50 38)"/><path d="M12 7v10m-5-5h10M86 53v10m-5-5h10"/>'
}
let room=null,opening=false
const back=$('home').onclick
const paper=document.querySelector('.s-paper')
const bar=document.createElement('section')
bar.id='roomBar'
bar.innerHTML='<button class="pill" id="copyRoom"></button><div id="artists"></div><button class="pill" id="react" aria-label="Send an emote">👋</button><button class="pill" id="finishArt">Finish</button><div id="faces" hidden></div>'
$('studio').before(bar)
for(let i=1;i<reactions.length;i++){
 const b=document.createElement('button');b.textContent=reactions[i];b.onclick=()=>{if(room){room.emote=i;queue(room,0)}$('faces').hidden=true};$('faces').append(b)
}
$('react').onclick=()=>$('faces').hidden=!$('faces').hidden
const records=()=>{
 try{return JSON.parse(localStorage.getItem('skoodle.sessions')||'[]').filter(x=>Date.now()-x.at<86400000)}catch{return []}
}
function remember(r){
 const saved=records()
 const record={code:r.code,secret:r.secret,seat:r.me,at:r.at,finished:r.finished,sold:r.sold,template:r.template}
 persist('skoodle.sessions',JSON.stringify([record,...saved.filter(x=>x.secret!==r.secret)].slice(0,24)))
}
async function request(body){
 if(window.player&&(body.action!=='sync'||!body.after))body={...body,name:player.name}
 const server=window.SKOODLE_ROOM_SERVER
 if(!server&&window.skoodleRooms)return window.skoodleRooms(body)
 let raw
 try{raw=await fetch((server||'')+'/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)})}
 catch(e){throw Object.assign(new Error('Can\u2019t reach the room server. Check your internet and try again.'),{known:body.action!=='sync'})}
 const data=await raw.json().catch(()=>({error:'The room server had a problem. Try again.'}))
 if(data.error||!raw.ok)throw Object.assign(new Error(data.error||'Try again.'),{known:true})
 return data
}
function lobby(){
 modal('Collab','<p>Draw together with 2–4 friends.</p><div id="inspo"></div><button class="pill action" id="createRoom">Create room</button><form id="joinForm"><input id="invite" autocomplete="off" autocapitalize="characters" placeholder="Room code" aria-label="Room code" maxlength="6" required><button class="pill">Join</button></form><div id="notice" role="status"></div><div id="past"></div><small>Rooms last 24 hours. Only share your code with friends.'+(window.skoodleRooms&&!window.SKOODLE_ROOM_SERVER?' The host keeps Skoodle World open while friends draw.':'')+'</small>')
 let choice='Blank'
 for(const [name,path] of Object.entries(shapes)){
  const b=document.createElement('button')
  b.innerHTML='<svg viewBox="0 0 100 75" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="3">'+path+'</svg>'+name
  b.setAttribute('aria-pressed',choice===name)
  b.onclick=()=>{choice=name;for(const el of $('inspo').children)el.setAttribute('aria-pressed',el===b)}
  $('inspo').append(b)
 }
 $('createRoom').onclick=()=>enter({action:'create',template:choice})
 $('joinForm').onsubmit=e=>{e.preventDefault();const code=$('invite').value.trim().toUpperCase();if(!/^[A-Z0-9]{6}$/.test(code))return $('notice').textContent='Enter the six letters or numbers.';enter({action:'join',code})}
 for(const record of records().slice(0,6)){
  const b=document.createElement('button')
  b.textContent=(record.finished?'View ':'Resume ')+record.code+' · '+names[record.seat]
  b.onclick=()=>enter({action:'sync',code:record.code,secret:record.secret},record.at)
  $('past').append(b)
 }
}
$('collab').onclick=lobby
async function enter(input,at=Date.now()){
 if(opening||room)return
 opening=true
 const secret=input.secret||crypto.randomUUID()
 const notice=$('notice')
 if(notice)notice.textContent='Opening room…'
 try{
  const data=await request({...input,secret,after:0})
  if(notice&&(!pop.open||!notice.isConnected))return
  pop.close();flushStudio()
  const r=room={secret,code:data.code,me:data.me,template:data.template,at,log:[],out:[],after:0,seen:{},pins:[],busy:false}
  document.body.className='together'
  $('world').hidden=true;$('studio').hidden=false;$('home').hidden=false
  $('faces').hidden=true;$('finishArt').hidden=r.me!==0
  $('home').onclick=()=>leavePrompt(r)
  $('copyRoom').textContent='Room '+r.code
  $('copyRoom').onclick=async()=>{try{await navigator.clipboard.writeText(r.code);toast('Room code copied!')}catch{toast('Room code '+r.code)}}
  await openStudio(null,true,(canvas,changed)=>{
   r.canvas=canvas
   r.board=joint(canvas,r.template,event=>{r.out.push(event);queue(r,0)},changed,(x,y)=>{r.cursor={x:Math.round(Math.max(0,Math.min(999,x))),y:Math.round(Math.max(0,Math.min(699,y)))}})
   return r.board
  })
  const swatches=document.querySelectorAll('.s-swatch')
  swatches[[7,3,8,5][r.me]].click()
  update(r,data);remember(r);queue(r,300);scrollTo(0,0)
 }catch(e){const msg=e.known?e.message:'Couldn’t connect. Try again.';if(room)leave(room);if(notice?.isConnected)notice.textContent=msg;else toast(msg)}
 finally{opening=false}
}
function queue(r,delay){
 if(room!==r||r.busy||r.sold)return
 clearTimeout(r.timer);r.timer=setTimeout(()=>poll(r),delay)
}
async function poll(r){
 if(r.busy||r!==room)return
 r.busy=true
 const events=r.out.slice(0,12),emote=r.emote,cursor=r.cursor
 const action=events.length?'sync':r.intent||'sync'
 r.cursor=r.emote=undefined
 let delay=450
 try{
  const data=await request({action,secret:r.secret,code:r.code,after:r.after,events,emote,cursor})
  if(room!==r)return
  if(action!=='sync')r.intent=null
  r.out.splice(0,events.length)
  update(r,data)
  delay=r.out.length||r.intent?0:r.finished?2200:document.hidden?1600:380
 }catch(e){
  if(room!==r)return
  if(e.known){
    r.intent=null
    if(action!=='sync')toast(e.message)
    else {leave(r);toast(e.message);return}
  }else{$('artists').textContent='Reconnecting…';delay=1800}
 }finally{r.busy=false;queue(r,delay)}
}
function update(r,d){
 const first=!r.players
 const freshlyDone=d.finished&&!r.finished
 const sale=d.sold&&!r.sold
 r.players=d.players;r.artists=d.artists;r.finished=d.finished;r.sold=d.sold
 for(const e of d.events)if(e.seq>r.after){r.log.push(e);r.after=e.seq}
 if(first||d.events.length||freshlyDone)r.board.sync(r.log,r.me,d.finished)
 if(freshlyDone||sale){
  document.body.classList.add('complete')
  r.out=[];r.intent=null;remember(r)
  if(freshlyDone){r.board.destroy();document.getElementById('studio').inert=true}if(freshlyDone)saveArt(r.board.export())
  if(sale)credit(r)
  if(sale&&r.me===0)window.listOnMarket?.(r.code,r.secret,r.board.export())
  summary(r)
 }
 $('finishArt').textContent=r.finished?'Artwork':'Finish'
 $('finishArt').hidden=r.me!==0&&!r.finished
 $('artists').replaceChildren()
 const rect=r.canvas.getBoundingClientRect()
 for(const p of d.players){
  const badge=document.createElement('span');badge.style.color=colors[p.seat];badge.textContent=p.seat===r.me?'You':(p.name||names[p.seat])
  badge.title=names[p.seat]+(p.seat===0?' · Host':'')
  if(d.artists.includes(p.seat))badge.textContent+=' ✓'
  $('artists').append(badge)
  if(p.emote&&p.time>0&&p.time!==r.seen[p.seat]&&(!first||Math.abs(Date.now()-p.time)<4000))toast((p.name||names[p.seat])+' '+reactions[p.emote])
  r.seen[p.seat]=p.time
  if(p.seat===r.me)continue
  let pin=r.pins[p.seat]
  if(!pin){
   pin=r.pins[p.seat]=document.createElement('div');pin.className='penPin';pin.style.color=colors[p.seat];pin.innerHTML='<svg viewBox="0 0 35 35"><path d="M2 33L5 22 25 2 33 10 13 30Z" fill="currentColor" stroke="#191919" stroke-width="1.5"/><path d="M5 22L13 30 2 33Z" fill="#fff1cd" stroke="#191919"/></svg>';pin.append(p.name||names[p.seat]);document.body.append(pin)
  }
  pin.hidden=r.finished||!p.seen||Math.abs(Date.now()-p.seen)>4500
  pin.style.left=rect.left+rect.width*p.x/1000+'px';pin.style.top=rect.top+rect.height*p.y/700+'px'
 }
 if(d.players.length===1)$('artists').append('Invite a friend')
}
function credit(r){
 if(!r.artists.includes(r.me))return
 const pay=()=>wallet.rewardOnce(r.code+'-'+r.me)
 if(navigator.locks)navigator.locks.request('skoodle-pay',pay);else pay()
}
function leave(r){
 if(room!==r)return
 $('studio').inert=false;clearTimeout(r.timer);r.board?.destroy();r.pins.forEach(p=>p.remove());room=null;pop.close()
 document.body.className='hub';$('home').onclick=back;back()
}
function leavePrompt(r){
 if(r.finished)return leave(r)
 if(r.out.length)return toast('Saving strokes… Try again in a moment.')
 modal('Leave room?','<p>Rejoin from Collab within 24 hours.</p>',[['Stay',()=>pop.close()],['Leave',()=>leave(r)]])
}
$('finishArt').onclick=()=>{
 const r=room
 if(r.finished)return summary(r)
 if(r.artists.length<2)return toast('Two artists need to draw before finishing.')
 modal('Finish together?','<p>This will stop drawing and save a copy to everyone’s gallery.</p>',[['Finish & save',()=>{pop.close();r.intent='finish';queue(r,0)}],['Keep drawing',()=>pop.close()]])
}
function summary(r){
 const price=r.artists.length*100
 const msg=r.sold?'Sold for '+price+' tokens. Each artist earns 100.':r.me===0?'The Shop offers '+price+' tokens. Each artist gets 100.':'Saved to your gallery. The host can sell this for '+price+' tokens.'
 const actions=[]
 if(!r.sold&&r.me===0)actions.push(['Sell to Shop',()=>{pop.close();r.intent='sell';queue(r,0)}])
 actions.push(['Home',()=>leave(r)])
 modal(r.sold?'Sold!':'Team artwork','<img id="teamPrint" alt="Finished team drawing"><p>'+msg+'</p>',actions)
 $('teamPrint').src=r.board.export()
}

// Recover work completed while this browser was away.
async function catchUp(){
 for(const rec of records().filter(x=>!x.sold)){
  try{
   if(room?.code===rec.code)continue
   const data=await request({action:'sync',code:rec.code,secret:rec.secret,after:rec.finished?Number.MAX_SAFE_INTEGER:0})
   if(!data.finished||room?.code===rec.code)continue
   if(!rec.finished){
    const copy=joint(document.createElement('canvas'),data.template,()=>{})
    copy.sync(data.events,data.me,true)
    saveArt(copy.export());copy.destroy()
   }
   const r={...data,secret:rec.secret,at:rec.at}
   if(data.sold)credit(r)
   remember(r)
  }catch{}
 }
}
const shopOpen=$('shop').onclick
$('shop').onclick=()=>{
 shopOpen()
 $('sellShelf')?.remove()
 const shelf=document.createElement('div');shelf.id='sellShelf'
 $('exhibit').before(shelf)
 for(const rec of records().filter(x=>x.seat===0&&x.finished&&!x.sold)){
  const b=document.createElement('button');b.className='pill';b.textContent='Sell team art · '+rec.code
  b.onclick=()=>{
   $('home').onclick()
   if(!$('studio').hidden)$('home').onclick()
   enter({action:'sync',code:rec.code,secret:rec.secret},rec.at)
  }
  shelf.append(b)
 }
}
catchUp()
})()
