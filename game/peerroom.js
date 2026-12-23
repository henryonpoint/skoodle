// Peer-to-peer Collab rooms for static hosting such as GitHub Pages.
// The host's browser keeps the room and answers the same requests the
// Worker's /api/room endpoint does, so collab.js works unchanged.
// Friends connect to the host directly through PeerJS. Loaded only on
// hosts without the room server; window.Peer must be present.
(()=>{
if(!window.Peer){
 window.skoodleRooms=async()=>{throw Object.assign(new Error('Multiplayer did not load. Refresh the page and try again.'),{known:true})}
 return
}
const templates=['Blank','Island','T-shirt','Planet']
const drawTools=['brush','eraser','fill','undo','redo','clear']
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const lifetime=24*60*60*1000
const prefix='skoodle-world-room-'
const options=window.SKOODLE_PEER_OPTIONS||{}

class Known extends Error{constructor(message,status=400){super(message);this.known=true;this.status=status}}
const fail=(message,status)=>{throw new Known(message,status)}
const inBounds=(v,limit)=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=limit

function validateEvent(input){
 if(!input||typeof input!=='object')return null
 const {id,tool,color,size,points}=input
 if(typeof id!=='string'||!uuid.test(id)||typeof tool!=='string'||!drawTools.includes(tool))return null
 const event={id:id.toLowerCase(),tool}
 if(color!==undefined){if(typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color))return null;event.color=color}
 if(size!==undefined){if(!inBounds(size,90)||size===0)return null;event.size=size}
 if(points!==undefined){
  if(!Array.isArray(points)||points.length>2400||points.length%2||!points.every((v,i)=>inBounds(v,i%2===0?999:699)))return null
  event.points=points
 }
 if(tool==='brush'||tool==='eraser'||tool==='fill'){
  if(!event.points?.length)return null
  event.color??='#000000';event.size??=12
 }
 return event
}
function randomCode(){
 let code=''
 while(code.length<6){const b=crypto.getRandomValues(new Uint8Array(1))[0];if(b<252)code+=alphabet[b%alphabet.length]}
 return code
}

// ---------- rooms this browser hosts ----------
const hosted={}
const storeKey=code=>'skoodle.hosted.'+code
function load(code){
 if(hosted[code])return hosted[code]
 try{
  const r=JSON.parse(localStorage.getItem(storeKey(code)))
  if(r&&r.expires>Date.now()){r.ids=new Set(r.events.map(e=>e.player+':'+e.id));return hosted[code]=r}
 }catch{}
 return null
}
function save(r){
 if(r.saveTimer)return
 r.saveTimer=setTimeout(()=>{
  r.saveTimer=null
  const {ids,saveTimer,peer,opening,...data}=r
  try{localStorage.setItem(storeKey(r.code),JSON.stringify(data))}catch{}
 },800)
}
const artists=r=>[...new Set(r.events.filter(e=>e.tool==='brush'||e.tool==='fill').map(e=>e.player))].sort((a,b)=>a-b)
function snapshot(r,me,after){
 return {
  code:r.code,me,template:r.template,
  players:r.players.map(({secret,...p})=>p),
  events:r.events.filter(e=>e.seq>after),
  finished:Boolean(r.finished),sold:Boolean(r.sold),artists:artists(r)
 }
}
function handle(r,body){
 const now=Date.now()
 const {action,after=0,events,emote,cursor}=body||{}
 if(typeof body?.secret!=='string'||!uuid.test(body.secret))fail('A player key is required.')
 if(typeof after!=='number'||!Number.isSafeInteger(after)||after<0)fail('Invalid event position.')
 if(!r||r.expires<=now)fail('That room is missing or expired.',404)
 const secret=body.secret.toLowerCase()
 if(action==='join'){
  if(r.finished)fail('This drawing is already finished.',409)
  if(!r.players.some(p=>p.secret===secret)){
   if(r.players.length>=4)fail('This room has four players.',409)
   r.players.push({seat:r.players.length,secret,emote:0,time:0,x:0,y:0,seen:0})
  }
 }
 const member=r.players.find(p=>p.secret===secret)
 const cleanName=typeof body.name==='string'?body.name.trim().replace(/\s+/g,' '):''
 if(member&&/^[A-Za-z0-9_!.\- ]{1,14}$/.test(cleanName)&&action!=='finish'&&action!=='sell')member.name=cleanName
 if(!member)fail(action==='join'?'This room has four players.':'Join the room first.',action==='join'?409:403)
 const me=member.seat
 if(action==='sync'){
  if(events!==undefined){
   if(!Array.isArray(events)||events.length>12)fail('Send up to 12 drawing actions at a time.')
   const valid=events.map(validateEvent)
   if(valid.some(e=>!e))fail('Invalid drawing action.')
   if(!r.finished)for(const e of valid){
    const key=me+':'+e.id
    if(r.ids.has(key))continue
    r.ids.add(key);r.events.push({...e,seq:++r.seq,player:me})
   }
  }
  if(emote!==undefined){
   if(!inBounds(emote,5)||emote===0)fail('Choose a valid emote.')
   if(member.time<=now){member.emote=emote;member.time=now}
  }
  if(cursor!==undefined){
   if(!cursor||typeof cursor!=='object'||!inBounds(cursor.x,999)||!inBounds(cursor.y,699))fail('Invalid cursor position.')
   member.x=cursor.x;member.y=cursor.y;member.seen=now
  }
 }else if(action==='finish'){
  if(me!==0)fail('Only the host can do that.',403)
  if(!r.finished){if(artists(r).length<2)fail('At least two players need to draw before finishing.',409);r.finished=1}
 }else if(action==='sell'){
  if(me!==0)fail('Only the host can do that.',403)
  if(!r.finished)fail('Finish the drawing before selling.',409)
  r.sold=1
 }else if(action!=='join'&&action!=='create')fail('Unknown room action.')
 save(r)
 return snapshot(r,me,after)
}

// Use a local message channel when two players share a browser profile.
// Only the tab that owns the live PeerJS ID answers for the room.
let channel=null
try{channel=new BroadcastChannel('skoodle.collab.v1')}catch{}
const localRequests=new Map()
const sameBrowser=new Set()
if(channel)channel.onmessage=({data:m})=>{
 if(m?.reply){
  localRequests.get(m.reply)?.(m)
  return
 }
 if(!m?.id||!m.body||m.body.action==='create')return
 const r=hosted[m.body.code]
 if(!r?.peer||r.peer.destroyed)return
 try{channel.postMessage({reply:m.id,data:handle(r,m.body)})}
 catch(e){channel.postMessage({reply:m.id,error:e.known?e.message:'Try again.'})}
}
function nearby(code,body){
 return new Promise((resolve,reject)=>{
  const id=crypto.randomUUID()
  const timer=setTimeout(()=>{
   localRequests.delete(id)
   sameBrowser.delete(code)
   resolve(null)
  },sameBrowser.has(code)?1800:350)
  localRequests.set(id,m=>{
   clearTimeout(timer)
   localRequests.delete(id)
   sameBrowser.add(code)
   if(m.error)reject(new Known(m.error))
   else resolve(m.data)
  })
  channel.postMessage({id,body})
 })
}

// ---------- PeerJS plumbing ----------
function openPeer(id){
 return new Promise((resolve,reject)=>{
  const p=id?new Peer(id,options):new Peer(options)
  const timer=setTimeout(()=>{p.destroy();reject(new Error('timeout'))},12000)
  p.on('open',()=>{clearTimeout(timer);resolve(p)})
  p.on('error',e=>{clearTimeout(timer);reject(e)})
  p.on('disconnected',()=>{if(!p.destroyed)setTimeout(()=>{try{p.reconnect()}catch{}},1500)})
 })
}
async function startHosting(r){
 if(r.peer&&!r.peer.destroyed){
  if(r.peer.disconnected)try{r.peer.reconnect()}catch{}
  return r.peer
 }
 if(r.opening)return r.opening
 r.opening=openPeer(prefix+r.code.toLowerCase()).then(p=>{
  r.peer=p
  p.on('error',e=>console.warn('Skoodle room',r.code,e.type||e))
  p.on('connection',conn=>{
   conn.on('data',msg=>{
    if(!msg||typeof msg!=='object'||typeof msg.rid!=='number')return
    let body={}
    try{body=JSON.parse(JSON.stringify(msg.body??{}))}catch{}
    let reply
    try{
     if(body.action==='create'||String(body.code||'').toUpperCase()!==r.code)fail('Unknown room action.')
     reply={rid:msg.rid,data:handle(r,body)}
    }catch(e){reply={rid:msg.rid,error:e.known?e.message:'The room hit a problem. Try again.'}}
    try{conn.send(reply)}catch{}
   })
  })
  return p
 }).finally(()=>{r.opening=null})
 return r.opening
}

let guest=null
const links={}
async function guestPeer(){
 if(guest&&!guest.destroyed){
  if(guest.disconnected)try{guest.reconnect()}catch{}
  return guest
 }
 // Generate the guest ID locally, just like the host. Avoid an extra
 // network request to allocate an ID before signaling can start.
 guest=openPeer('skoodle-guest-'+crypto.randomUUID()).catch(e=>{guest=null;throw e})
 guest=await guest
 guest.on('error',e=>{
  console.warn('Skoodle guest',e.type||e)
  if(e.type==='peer-unavailable'){
   const code=String(e.message||'').match(/skoodle-world-room-([0-9a-z]{6})/i)?.[1]?.toUpperCase()
   if(code&&links[code])links[code].fail(new Error('peer-unavailable'))
  }
 })
 return guest
}
function link(code){
 const existing=links[code]
 if(existing&&!existing.dead)return existing.ready
 const l=links[code]={pending:new Map(),rid:0,dead:false}
 l.fail=err=>{
  l.dead=true;if(links[code]===l)delete links[code]
  for(const {reject} of l.pending.values())reject(err)
  l.pending.clear();l.reject?.(err)
 }
 l.ready=new Promise(async(resolve,reject)=>{
  l.reject=reject
  try{
   const p=await guestPeer()
   const conn=p.connect(prefix+code.toLowerCase(),{reliable:true})
   l.conn=conn
   const timer=setTimeout(()=>{try{conn.close()}catch{};l.fail(new Error('timeout'))},12000)
   conn.on('open',()=>{clearTimeout(timer);l.reject=null;resolve(l)})
   conn.on('data',msg=>{const w=msg&&l.pending.get(msg.rid);if(!w)return;l.pending.delete(msg.rid);msg.error?w.reject(new Known(msg.error)):w.resolve(msg.data)})
   conn.on('close',()=>l.fail(new Error('closed')))
   conn.on('error',e=>l.fail(e))
  }catch(e){l.fail(e)}
 })
 return l.ready
}
async function ask(code,body){
 const l=await link(code)
 return new Promise((resolve,reject)=>{
  const rid=++l.rid
  const timer=setTimeout(()=>{l.fail(new Error('timeout'));try{l.conn.close()}catch{}},12000)
  l.pending.set(rid,{resolve:v=>{clearTimeout(timer);resolve(v)},reject:e=>{clearTimeout(timer);reject(e)}})
  try{l.conn.send({rid,body})}catch(e){l.pending.delete(rid);clearTimeout(timer);reject(e)}
 })
}

// ---------- the request function collab.js calls ----------
window.skoodleRooms=async input=>{
 // Match what the server sees: JSON drops undefined fields.
 const body=JSON.parse(JSON.stringify(input??null))
 if(!body||typeof body!=='object'||Array.isArray(body))fail('Expected a room action.')
 if(body.action==='create'){
  if(typeof body.secret!=='string'||!uuid.test(body.secret))fail('A player key is required.')
  if(!templates.includes(body.template))fail('Choose a valid template.')
  for(let attempt=0;attempt<4;attempt++){
   const code=randomCode()
   const r=hosted[code]={code,template:body.template,expires:Date.now()+lifetime,finished:0,sold:0,seq:0,events:[],ids:new Set(),
    players:[{seat:0,secret:body.secret.toLowerCase(),emote:0,time:0,x:0,y:0,seen:0}]}
   try{await startHosting(r)}catch(e){
    delete hosted[code]
    if(e?.type==='unavailable-id')continue
    fail('Couldn\u2019t open a room. Check your internet and try again.',503)
   }
   save(r)
   return handle(r,{...body,action:'create'})
  }
  fail('Try creating the room again.',503)
 }
 const code=typeof body.code==='string'?body.code.trim().toUpperCase():''
 if(!/^[0-9A-Z]{6}$/.test(code))fail('Enter a six-character room code.')
 if(channel&&!hosted[code]?.peer&&(sameBrowser.has(code)||!links[code])){
  const local=await nearby(code,{...body,code})
  if(local)return local
 }
 const mine=load(code)
 if(mine&&mine.players[0]?.secret===String(body.secret).toLowerCase()){
  // This browser is the host: keep the room open for friends and answer locally.
  try{await startHosting(mine)}catch(e){
   // A second tab must never write a stale local copy over the live host.
   if(e?.type==='unavailable-id')return ask(code,{...body,code})
   fail('Couldn’t reconnect to this room. Try again.',503)
  }
  return handle(mine,{...body,code})
 }
 try{
  return await ask(code,{...body,code})
 }catch(e){
  if(e.known)throw e
  const why=/[?&]debug\b/.test(location.search)?' ('+(e?.type||e?.message||e)+')':''
  if(body.action==='join')fail('Can\u2019t reach room '+code+'. Check the code and keep the host tab open. If it still fails, try another network.'+why,503)
  throw e
 }
}
window.skoodleRooms.peerToPeer=true
})()
