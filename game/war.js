// War: run across the island to paint its tiles your colour. Walking over
// someone else's tile takes it back. A paintball gun from the Shop paints a
// splat of tiles from a distance. Most tiles when the clock runs out wins.
(()=>{
const W=1000,H=640,R=17,DX=R*2,DY=R*1.732,X0=40,Y0=34
const colors=['#2652ed','#e8622a','#8a4fd8','#139a72']
const names=['You','Computer 1','Computer 2','Computer 3']
const prizes={60:25,120:50}
const nm=()=>(window.player?.name||'You').replace(/[&<>"']/g,'')
const format=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
let seconds=60,game=null,raf=0
const home=$('home').onclick

const stage=document.createElement('main')
stage.id='warZone';stage.hidden=true
stage.innerHTML=`<div id="warTop"><div id="warLog" aria-live="polite"></div><strong id="warClock"></strong></div>
<div id="warBars" aria-label="Tiles owned"></div>
<div id="warField"><canvas id="warCanvas" width="${W}" height="${H}" aria-label="War island. Use the arrow keys or WASD, or hold the screen where you want to run."></canvas></div>
<div id="warPad"><span>Arrow keys or WASD to run. On a phone, hold where you want to go.</span><button class="pill" id="warShoot" hidden>Shoot</button><button class="pill" id="warBomb" hidden>Splat bomb</button></div>`
$('world').after(stage)
const canvas=$('warCanvas'),ctx=canvas.getContext('2d')

// ---------- the island ----------
function island(seedValue){
 const tiles=[],grid=[]
 const seed=seedValue!=null?(seedValue%6283)/1000:Math.random()*6
 for(let r=0;Y0+r*DY<H-R;r++){
  grid[r]=[]
  for(let c=0;X0+c*DX+(r%2)*R<W-R;c++){
   const x=X0+c*DX+(r%2)*R,y=Y0+r*DY
   const a=Math.atan2(y-H/2,x-W/2)
   const edge=1+.08*Math.sin(3*a+seed)+.05*Math.sin(5*a-seed*2)
   const inside=((x-W/2)/432)**2+((y-H/2)/272)**2<edge*edge
   if(!inside){grid[r][c]=null;continue}
   const t={x,y,r,c,owner:-1,wob:Math.random()*6.28,k:tiles.length}
   grid[r][c]=t;tiles.push(t)
  }
 }
 return {tiles,grid}
}
function tileAt(x,y){
 const r0=Math.round((y-Y0)/DY);let best=null,bd=R*R*1.6
 for(let r=r0-1;r<=r0+1;r++){
  const row=game.grid[r];if(!row)continue
  const c0=Math.round((x-X0-(r%2)*R)/DX)
  for(let c=c0-1;c<=c0+1;c++){const t=row[c];if(!t)continue;const d=(t.x-x)**2+(t.y-y)**2;if(d<bd){bd=d;best=t}}
 }
 return best
}
function sketchLayer(tiles){
 const layer=document.createElement('canvas');layer.width=W;layer.height=H
 const g=layer.getContext('2d')
 g.strokeStyle='#2a2a2e';g.lineWidth=1.6;g.lineCap='round'
 for(const t of tiles){
  g.beginPath()
  for(let i=0;i<=26;i++){
   const a=t.wob+i/24*Math.PI*2,rr=R-2.5+Math.sin(a*2+t.wob)*.7
   const px=t.x+Math.cos(a)*rr,py=t.y+Math.sin(a)*rr
   i?g.lineTo(px,py):g.moveTo(px,py)
  }
  g.stroke()
 }
 return layer
}

// ---------- round ----------
$('war').onclick=()=>{
 const gun=wallet.owns?.('Paintball gun')
 modal('War','<div class="warArt" aria-hidden="true"></div><p>Run across the island to paint tiles your colour. Run over other tiles to steal them back. Most tiles when time runs out wins!</p><p class="warGear">'+(gearLine()||'Get gear in the Shop: a paintball gun, speed sneakers, a paint roller or a splat bomb.')+'</p><div id="warTimes"><button value="60">1 min</button><button value="120">2 min</button></div><p id="warPrize"></p>',
 [['Start war',begin],...(window.SKOODLE_ROOM_SERVER?[['Play with friends',friends]]:[]),...(gun?[]:[['Visit Shop',()=>{pop.close();$('shop').onclick()}]])])
 const pick=t=>{seconds=t;for(const b of $('warTimes').children)b.setAttribute('aria-pressed',+b.value===t);$('warPrize').textContent='First place earns '+prizes[t]+' tokens'}
 for(const b of $('warTimes').children)b.onclick=()=>pick(+b.value)
 pick(seconds)
}
function gearLine(){
 const g=[['Paintball gun','paintball gun (Space)'],['Speed sneakers','speed sneakers'],['Paint roller','paint roller'],['Splat bomb','splat bomb (B)']].filter(([n])=>wallet.owns?.(n)).map(x=>x[1])
 return g.length?'Your gear: '+g.join(', ')+'.':''
}
function begin(round){
 const online=round&&round.seed!==undefined?round:null
 pop.close();flushStudio?.()
 if(online)seconds=online.seconds
 const {tiles,grid}=island(online?.seed)
 const spots=[[.22,.3],[.78,.3],[.22,.72],[.78,.72]]
 game={tiles,grid,layer:sketchLayer(tiles),start:performance.now(),last:performance.now(),balls:[],splats:[],keys:new Set(),aim:null,gun:Boolean(wallet.owns?.('Paintball gun')),shoes:Boolean(wallet.owns?.('Speed sneakers')),roller:Boolean(wallet.owns?.('Paint roller')),bombs:wallet.owns?.('Splat bomb')?1:0,leader:-1}
 // Online: you are always player 0 here; colours and start spots follow each seat.
 const lineup=online?[online.players.find(p=>p.seat===online.seat),...online.players.filter(p=>p.seat!==online.seat)]:names.map((name,i)=>({seat:i,name}))
 game.net=online;game.bySeat=new Map();game.pending=[];game.sentAt=0
 if(online)game.start=performance.now()+online.startIn
 game.players=lineup.map((who,i)=>{
  const at=who.seat
  let t=null
  for(let k=0;!t&&k<40;k++)t=tileAt(W*spots[at][0]+(at%2?-1:1)*k*R,H*spots[at][1])
  t??=tiles[0]
  game.bySeat.set(at,i)
  return {i,seat:at,name:online&&i>0?who.name:names[i],color:colors[at],x:t.x,y:t.y,tx:t.x,ty:t.y,fx:at%2?-1:1,fy:0,bot:!online&&i>0,remote:Boolean(online)&&i>0,target:null,think:0,step:0,score:0,cool:0}
 })
 document.body.className='warring'
 $('world').hidden=true;$('studio').hidden=true;stage.hidden=false;$('home').hidden=false
 $('warShoot').hidden=!game.gun
 $('warBomb').hidden=!game.bombs
 $('home').onclick=leavePrompt
 $('warLog').innerHTML=''
 const hue=['Blue','Orange','Purple','Green']
 log((window.player?.name||'You')+' (You!) is '+hue[game.players[0].seat])
 game.players.slice(1).forEach(p=>log(p.name+' is '+hue[p.seat]))
 scrollTo(0,0)
 cancelAnimationFrame(raf);raf=requestAnimationFrame(frame)
}
function log(text){
 const line=document.createElement('div');line.textContent=text
 $('warLog').append(line)
 while($('warLog').children.length>4)$('warLog').firstChild.remove()
}
function stop(){cancelAnimationFrame(raf);game=null}
function leave(){stop();hangUp();pop.close();stage.hidden=true;document.body.classList.remove('warring');$('home').onclick=home;home()}
function leavePrompt(){
 if(!game)return leave()
 modal('Leave the war?','<p>Leaving ends the round without a prize.</p>',[['Keep playing',()=>pop.close()],['Leave',leave]])
}

// ---------- controls ----------
const keymap={ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1],ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]}
addEventListener('keydown',e=>{
 if(!game||pop.open)return
 if(keymap[e.code]){game.keys.add(e.code);e.preventDefault()}
 if(e.code==='Space'){e.preventDefault();shoot(game.players[0])}
 if(e.code==='KeyB')bomb()
})
addEventListener('keyup',e=>game?.keys.delete(e.code))
addEventListener('blur',()=>game?.keys.clear())
function point(e){const b=canvas.getBoundingClientRect();return {x:(e.clientX-b.left)*W/b.width,y:(e.clientY-b.top)*H/b.height}}
canvas.addEventListener('pointerdown',e=>{if(!game)return;e.preventDefault();canvas.setPointerCapture?.(e.pointerId);game.aim=point(e)})
canvas.addEventListener('pointermove',e=>{if(game?.aim)game.aim=point(e)})
for(const t of ['pointerup','pointercancel'])canvas.addEventListener(t,()=>{if(game)game.aim=null})
$('warShoot').onclick=()=>game&&shoot(game.players[0])
$('warBomb').onclick=()=>bomb()
// Splat bomb from the Shop: one giant splat around you per round.
function bomb(){
 if(!game||!game.bombs||game.net&&performance.now()<game.start)return
 game.bombs--;$('warBomb').hidden=true
 const me=game.players[0]
 splat({x:me.x,y:me.y,owner:0,reach:118})
 log('SPLAT! '+(window.player?.name||'You')+' dropped a bomb!')
 beep('save')
}

function shoot(p){
 if(!game||!game.gun&&!p.bot||p.cool>0)return
 p.cool=.75
 const ball={x:p.x+p.fx*14,y:p.y+p.fy*14,dx:p.fx,dy:p.fy,left:250,owner:p.i}
 game.balls.push(ball)
 if(game.net&&p.i===0)sendNet({t:'ball',x:ball.x,y:ball.y,dx:ball.dx,dy:ball.dy})
 if(!p.bot)beep('draw')
}
function splat(b){
 // Online, a splat only paints for the player who fired it; the room shares it.
 if(!b.remote)for(const t of game.tiles)if((t.x-b.x)**2+(t.y-b.y)**2<(b.reach||48)**2){if(game.net&&t.owner!==b.owner)game.pending.push(t.k);t.owner=b.owner}
 game.splats.push({x:b.x,y:b.y,owner:b.owner,life:.5,big:(b.reach||48)/48})
 if(b.owner===0)beep()
}

// ---------- simulation ----------
function move(p,vx,vy,dt,speed){
 const len=Math.hypot(vx,vy);if(len<.01){p.step=0;return}
 vx/=len;vy/=len;p.fx=vx;p.fy=vy
 const nx=p.x+vx*speed*dt,ny=p.y+vy*speed*dt
 if(tileAt(nx,p.y))p.x=nx
 if(tileAt(p.x,ny))p.y=ny
 p.step+=dt*12
}
function thinkBot(p,dt){
 p.think-=dt
 if(!p.target||p.think<=0||p.target.owner===p.i&&Math.random()<.5){
  // Head for nearby tiles that aren't ours, preferring the leader's.
  let best=null,score=-1e9
  for(let k=0;k<40;k++){
   const t=game.tiles[(Math.random()*game.tiles.length)|0]
   if(t.owner===p.i)continue
   const d=Math.hypot(t.x-p.x,t.y-p.y)
   const s=-d+(t.owner===game.leader&&t.owner!==p.i?120:0)+(t.owner===-1?60:0)+Math.random()*80
   if(s>score){score=s;best=t}
  }
  p.target=best;p.think=1+Math.random()*1.5
 }
 if(p.target)move(p,p.target.x-p.x+Math.sin(p.step)*6,p.target.y-p.y,dt,150)
 if(game.gun&&p.i===2&&Math.random()<dt*.35)shoot(p)
}
function update(dt){
 const me=game.players[0]
 let vx=0,vy=0
 for(const k of game.keys){vx+=keymap[k][0];vy+=keymap[k][1]}
 if(game.aim&&Math.hypot(game.aim.x-me.x,game.aim.y-me.y)>8){vx=game.aim.x-me.x;vy=game.aim.y-me.y}
 move(me,vx,vy,dt,game.shoes?228:175)
 for(const p of game.players){
  if(p.remote){
   // Ease other players toward where the room last saw them.
   const k=Math.min(1,dt*12);const dx=p.tx-p.x,dy=p.ty-p.y
   p.x+=dx*k;p.y+=dy*k;p.step=Math.hypot(dx,dy)>1?p.step+dt*12:0
   continue
  }
  if(p.bot)thinkBot(p,dt)
  p.cool=Math.max(0,p.cool-dt)
  const t=tileAt(p.x,p.y)
  if(t&&t.owner!==p.i){
   if(t.owner===0&&p.bot&&Math.random()<.02)log(p.name+' is stealing your tiles!')
   if(game.net)game.pending.push(t.k)
   t.owner=p.i;if(!p.bot)beep('draw')
  }
  // Paint roller from the Shop: also paints the tiles touching yours.
  if(game.roller&&p.i===0&&t&&t!==p.rolled){
   p.rolled=t
   for(let r=t.r-1;r<=t.r+1;r++)for(let c=t.c-1;c<=t.c+1;c++){
    const n=game.grid[r]?.[c]
    if(n&&n.owner!==0&&(n.x-t.x)**2+(n.y-t.y)**2<(DX*1.1)**2){if(game.net)game.pending.push(n.k);n.owner=0}
   }
  }
 }
 for(const b of game.balls){const step=520*dt;b.x+=b.dx*step;b.y+=b.dy*step;b.left-=step;if(b.left<=0||!tileAt(b.x,b.y)){b.done=true;splat(b)}}
 game.balls=game.balls.filter(b=>!b.done)
 for(const s of game.splats)s.life-=dt
 game.splats=game.splats.filter(s=>s.life>0)
 for(const p of game.players)p.score=0
 for(const t of game.tiles)if(t.owner>=0)game.players[t.owner].score++
 const lead=[...game.players].sort((a,b)=>b.score-a.score)[0]
 if(lead.score>0&&lead.i!==game.leader){game.leader=lead.i;log(lead.i===0?'You took the lead!':lead.name+' took the lead!')}
}

// ---------- drawing ----------
function draw(now){
 ctx.clearRect(0,0,W,H)
 for(const t of game.tiles){
  if(t.owner<0)continue
  ctx.fillStyle=colors[t.owner];ctx.globalAlpha=.82
  ctx.beginPath();ctx.arc(t.x,t.y,R-3,0,Math.PI*2);ctx.fill()
 }
 ctx.globalAlpha=1
 ctx.drawImage(game.layer,0,0)
 for(const s of game.splats){
  ctx.fillStyle=colors[s.owner];ctx.globalAlpha=s.life*1.6
  for(let k=0;k<7;k++){const a=k*.9+s.x,d=((1-s.life)*80+10)*(s.big||1);ctx.beginPath();ctx.arc(s.x+Math.cos(a)*d,s.y+Math.sin(a)*d,5*(s.big||1),0,7);ctx.fill()}
 }
 ctx.globalAlpha=1
 for(const b of game.balls){ctx.fillStyle=colors[b.owner];ctx.strokeStyle='#171718';ctx.lineWidth=2;ctx.beginPath();ctx.arc(b.x,b.y,7,0,7);ctx.fill();ctx.stroke()}
 for(const p of [...game.players].sort((a,b)=>a.y-b.y))drawPlayer(p,now)
}
function drawPlayer(p,now){
 const bob=Math.sin(p.step)*2
 ctx.save();ctx.translate(p.x,p.y+bob)
 ctx.fillStyle='rgba(23,23,24,.18)';ctx.beginPath();ctx.ellipse(0,15-bob,13,4,0,0,7);ctx.fill()
 ctx.strokeStyle='#171718';ctx.lineWidth=2.4;ctx.lineJoin='round'
 if(p.i===1){ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(-12,-12);ctx.lineTo(-10,-27);ctx.lineTo(-2,-17);ctx.moveTo(12,-12);ctx.lineTo(10,-27);ctx.lineTo(2,-17);ctx.fill();ctx.stroke()}
 ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(0,0,15,0,7);ctx.fill();ctx.stroke()
 ctx.fillStyle='#fff';const ex=p.fx*4,ey=p.fy*3
 for(const s of [-5,5]){ctx.beginPath();ctx.arc(s+ex,-3+ey,4.2,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#171718';ctx.beginPath();ctx.arc(s+ex*1.4,-3+ey*1.4,1.8,0,7);ctx.fill();ctx.fillStyle='#fff'}
 if(p.i===2){ctx.fillStyle='#ffb02a';ctx.beginPath();ctx.moveTo(-8,-13);ctx.quadraticCurveTo(-2,-30,2,-14);ctx.quadraticCurveTo(6,-26,9,-12);ctx.fill();ctx.stroke()}
 if(p.i===3){ctx.beginPath();ctx.moveTo(-9,-11);ctx.lineTo(9,-11);ctx.lineTo(7,-19);ctx.lineTo(-7,-19);ctx.closePath();ctx.fillStyle='#171718';ctx.fill()}
 ctx.restore()
 ctx.font='600 15px Round, sans-serif';ctx.textAlign='center'
 const label=p.i===0?'You!':p.name,y=p.y-30+bob
 const w=ctx.measureText(label).width+12
 ctx.fillStyle=p.i===0?'#ffdc63':'rgba(255,254,250,.9)';ctx.strokeStyle='#171718';ctx.lineWidth=1.5
 ctx.beginPath();ctx.roundRect?ctx.roundRect(p.x-w/2,y-13,w,19,4):ctx.rect(p.x-w/2,y-13,w,19);ctx.fill();ctx.stroke()
 ctx.fillStyle='#171718';ctx.fillText(label,p.x,y+1)
}
function hud(left){
 $('warClock').textContent=format(Math.max(0,left))
 $('warClock').classList.toggle('urgent',left<=10)
 const total=game.tiles.length
 $('warBars').innerHTML=game.players.map(p=>'<span style="--c:'+p.color+';--w:'+(p.score/total*100).toFixed(1)+'%"><b>'+(p.i===0?nm():p.name)+'</b>'+p.score+'</span>').join('')
}

function frame(now){
 if(!game)return
 const raw=now-game.last,dt=Math.min(.05,raw/1000);game.last=now
 if(game.net){
  // Online rounds keep running even with a dialog open, and start together.
  if(now>=game.start)update(dt)
  if(now-game.sentAt>=100){
   game.sentAt=now
   const me=game.players[0]
   sendNet({t:'pos',x:Math.round(me.x),y:Math.round(me.y),fx:+me.fx.toFixed(2),fy:+me.fy.toFixed(2)})
   if(game.pending.length)sendNet({t:'paint',tiles:[...new Set(game.pending.splice(0))].slice(0,60)})
  }
 }else if(pop.open)game.start+=raw;else update(dt)
 const left=Math.ceil(seconds-(now-game.start)/1000)
 draw(now)
 if(game.net&&now<game.start){
  ctx.fillStyle='rgba(255,254,250,.7)';ctx.fillRect(0,0,W,H)
  ctx.fillStyle='#171718';ctx.font='120px Sketch, sans-serif';ctx.textAlign='center';ctx.fillText(String(Math.ceil((game.start-now)/1000)),W/2,H/2+40)
 }
 if(!(now-(game.hudAt||0)<200)){game.hudAt=now;hud(Math.min(seconds,left))}
 if(left<=0)return finish()
 raf=requestAnimationFrame(frame)
}
function finish(){
 hud(0)
 const ranked=[...game.players].sort((a,b)=>b.score-a.score)
 const me=game.players[0],won=me.score===ranked[0].score&&me.score>0
 const tie=won&&ranked[1].score===me.score
 const prize=won?prizes[seconds]:0
 const online=game.net
 stop()
 let saved=true
 if(won){saved=wallet.earn(prize);beep('save')}else beep()
 const board=ranked.map(p=>'<div class="rank '+(p.i===0?'mine':'')+'"><span>'+(1+ranked.findIndex(q=>q.score===p.score))+'</span><b style="color:'+p.color+'">'+(p.i===0?nm():p.name)+'</b><span>'+p.score+' tiles</span></div>').join('')
 modal(tie?'Tied for first!':won?'You won the war!':'Time’s up!','<p class="reward">'+(won?'+'+prize+' tokens'+(saved?'':' this visit'):'Try another round!')+'</p>'+board,
  online?[['Back to war room',()=>{pop.close();stage.hidden=true;document.body.classList.remove('warring');$('home').onclick=home;home();showLobby()}],['Home',leave]]:[['Play again',begin],['Home',leave]])
}

// ---------- War with friends (needs the room server) ----------
let net=null
const codeChars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>codeChars[b%codeChars.length]).join('')
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
function sendNet(m){try{if(net?.ws.readyState===1)net.ws.send(JSON.stringify(m))}catch{}}
function hangUp(){const n=net;net=null;try{n?.ws.close()}catch{}}
function friends(){
 modal('War with friends','<p>Paint the island against 1 to 3 friends. One of you creates a war and shares the code.</p><button class="pill action" id="warCreate">Create a war</button><form id="warJoin"><input id="warCode" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="War code" aria-label="War code" required><button class="pill">Join</button></form><div id="warNote" role="status"></div>')
 $('warCreate').onclick=()=>connect(newCode())
 $('warJoin').onsubmit=e=>{e.preventDefault();const code=$('warCode').value.trim().toUpperCase();if(!/^[0-9A-Z]{6}$/.test(code)){$('warNote').textContent='Enter the six letters or numbers.';return}connect(code)}
}
function connect(code){
 hangUp()
 const note=t=>{if($('warNote'))$('warNote').textContent=t}
 note('Connecting…')
 let ws
 try{ws=new WebSocket(window.SKOODLE_ROOM_SERVER.replace(/^http/,'ws')+'/war/'+code)}catch{return note('Can’t reach the war server.')}
 const me={ws,code,seat:null,players:[],host:0,phase:'lobby'}
 net=me
 ws.onopen=()=>ws.send(JSON.stringify({t:'hello',name:window.player?.name||'',face:window.player?.face||'cat'}))
 ws.onmessage=e=>{if(net===me)onNet(JSON.parse(e.data))}
 ws.onclose=()=>{
  if(net!==me)return
  net=null
  if(game?.net){log('Lost the connection to the war.');return}
  if(pop.open&&$('warLobby'))modal('War ended','<p>The connection to the war room closed.</p>',[['OK',()=>pop.close()]])
  else note('Can’t reach the war server. Check your internet and try again.')
 }
}
function onNet(m){
 if(m.t==='welcome'){net.seat=m.seat}
 else if(m.t==='busy'){if($('warNote'))$('warNote').textContent=m.error}
 else if(m.t==='lobby'){
  const joined=game?.net&&net.players.filter(p=>!m.players.some(q=>q.seat===p.seat))
  net.players=m.players;net.host=m.host;net.phase=m.phase
  if(joined?.length)joined.forEach(p=>log(p.name+' left the war.'))
  if(!game)showLobby()
 }
 else if(m.t==='note'){toast(m.text)}
 else if(m.t==='start'){
  net.players=m.players
  begin({seed:m.seed,seconds:m.seconds,startIn:m.startIn,seat:net.seat,players:m.players})
 }
 else if(m.t==='state'&&game?.net){
  for(const p of m.players){const i=game.bySeat.get(p.seat);if(i>0){const q=game.players[i];q.tx=p.x;q.ty=p.y;q.fx=p.fx;q.fy=p.fy}}
  for(const [k,seat] of m.paint){const t=game.tiles[k],i=game.bySeat.get(seat);if(t&&i!==undefined)t.owner=i}
 }
 else if(m.t==='ball'&&game?.net){
  const i=game.bySeat.get(m.seat);if(i>0)game.balls.push({x:m.x,y:m.y,dx:m.dx,dy:m.dy,left:250,owner:i,remote:true})
 }
}
function showLobby(){
 if(!net)return
 const host=net.seat===net.host,count=net.players.length
 const list=net.players.map(p=>'<li style="--c:'+colors[p.seat]+'">'+avatarSVG?.(p.face,30)+'<b>'+esc(p.name)+'</b>'+(p.seat===net.host?'<small>Host</small>':'')+(p.seat===net.seat?'<small>You</small>':'')+'</li>').join('')
 modal('War room '+net.code,'<div id="warLobby"><p>Share this code with friends: <b class="warCode">'+net.code+'</b></p><ul class="warPlayers">'+list+'</ul>'+(host?'<div id="warTimes"><button value="60">1 min</button><button value="120">2 min</button></div><p>'+(count<2?'Waiting for a friend to join…':count+' players ready!')+'</p>':'<p>Waiting for the host to start…</p>')+'</div>',
  host?[['Start war',()=>sendNet({t:'start',seconds})],['Leave',()=>{hangUp();pop.close()}]]:[['Leave',()=>{hangUp();pop.close()}]])
 if(host){
  const pick=t=>{seconds=t;for(const b of $('warTimes').children)b.setAttribute('aria-pressed',+b.value===t)}
  for(const b of $('warTimes').children)b.onclick=()=>pick(+b.value)
  pick(seconds===120?120:60)
 }
}
})()
