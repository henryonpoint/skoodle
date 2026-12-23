(()=>{
let seconds=120,game=null,clock,start,level,submissions
warmJudge()
$('coins').insertAdjacentHTML('beforebegin','<div id="raceStats"><strong id="clock"></strong><b id="points"></b></div>')
$('studio').insertAdjacentHTML('beforebegin','<section id="rivals" aria-label="Other players"></section>')
$('studio').insertAdjacentHTML('beforebegin','<section id="prompts" aria-label="Choose your drawing"><button id="easy"></button><button id="hard"></button><button id="skip">Skip</button><button id="done">Done</button></section>')
document.body.insertAdjacentHTML('beforeend','<div id="peek" hidden aria-live="polite"><svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path/></svg><span></span></div>')
let peekTimer
function peek(){
 if(!game)return
 const name=game.pair[level]
 $('peek').querySelector('path').setAttribute('d',examples[name]||'')
 $('peek').querySelector('span').textContent='Match this '+name.toLowerCase()
 $('peek').hidden=false
 clearTimeout(peekTimer);peekTimer=setTimeout(()=>$('peek').hidden=true,4000)
}
// Computer rivals draw on mini pages above your canvas, like Max's sketch.
const robot='<svg class="bot" viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="#171718" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4v5"/><circle cx="20" cy="4" r="2" fill="#171718"/><rect x="7" y="9" width="26" height="22" rx="6" fill="var(--c)"/><circle cx="15" cy="19" r="3" fill="#fff"/><circle cx="25" cy="19" r="3" fill="#fff"/><path d="M15 26h10M4 18v6M36 18v6"/></svg>'
const rivalColors=['#9dd4ff','#ffc46b','#c9b0ff']
let rivals=[]
function pickPrompt(){const k=Object.keys(examples);return k[(Math.random()*k.length)|0]}
function setupRivals(){
 $('rivals').innerHTML=game.bots.map((b,i)=>'<div class="rival" style="--c:'+rivalColors[i%3]+'">'+robot+'<div class="rinfo"><b>'+b.name+'</b><span class="rscore">0 pts</span></div><svg class="rpage" viewBox="0 0 100 100" fill="none" stroke="#171718" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path/></svg></div>').join('')
 rivals=game.bots.map((b,i)=>{const card=$('rivals').children[i];const r={b,card,i:0,path:card.querySelector('path'),score:0};drawPrompt(r);return r})
}
function drawPrompt(r){
 r.path.setAttribute('d',examples[pickPrompt()]);r.len=r.path.getTotalLength?.()||300
 r.path.style.strokeDasharray=r.len;r.path.style.strokeDashoffset=r.len
}
function moveRivals(elapsed){
 for(const r of rivals){
  const ev=r.b.events
  let changed=false
  while(r.i<ev.length&&ev[r.i].time<=elapsed){r.score=ev[r.i].score;r.i++;changed=true}
  if(changed){
   r.card.querySelector('.rscore').textContent=r.score+(r.score===1?' pt':' pts')
   r.card.animate?.([{transform:'translateY(-5px) rotate(-2deg)'},{transform:'none'}],350)
   drawPrompt(r)
  }
  const prev=r.i?ev[r.i-1].time:0,next=r.i<ev.length?ev[r.i].time:seconds
  const p=Math.min(1,Math.max(0,(elapsed-prev)/Math.max(.1,next-prev)))
  r.path.style.strokeDashoffset=r.len*(1-p)
 }
}
const home=$('home').onclick
const prizes={30:10,60:25,120:50}
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const format=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
$('speed').onclick=()=>{
 modal('Speed','<div class="raceArt" aria-hidden="true"></div><p>Pick a sketch and match its shape. Tap <b>Done</b> to earn up to 3 stars. One star or more scores points.</p><div class="rules"><span>Easy · 1 point</span><span>Hard · 2 points</span></div><p><label>Pack <select id="themes"></select></label></p><div id="times"><button value="30">30 sec</button><button value="60">1 min</button><button value="120">2 min</button></div><p id="prize"></p>',[['Start round',begin]])
 for(const name of wallet.themes) $('themes').add(new Option(name,name,false,name===wallet.active))
 $('themes').onchange=()=>wallet.select($('themes').value)
 function select(time){
   seconds=time
   for(const b of $('times').children)b.setAttribute('aria-pressed',+b.value===seconds)
   $('prize').textContent='First place earns '+prizes[seconds]+' tokens'
 }
 for(const b of $('times').children)b.onclick=()=>select(+b.value)
 select(seconds)
}
function begin(){
 pop.close();flushStudio()
 game=makeRace(seconds,packs[wallet.active]);submissions=[]
 document.body.className='racing'
 $('studio').hidden=false;$('world').hidden=true;$('home').hidden=false
 scrollTo(0,0)
 setupRivals()
 next()
 start=performance.now()
 clock=setInterval(tick,100);tick()
}
function choose(l,tapped){
 if(!game)return
 if(tapped&&level===l){peek();return}
 if(!sketch().isBlank()&&level!==l){toast('Clear the page to switch prompts');return}
 level=l
 for(const id of ['easy','hard']) $(id).setAttribute('aria-pressed',id===l)
}
$('easy').onclick=()=>choose('easy',true)
$('hard').onclick=()=>choose('hard',true)
$('skip').onclick=()=>{if(game){game.skip();next();$('toast').hidden=true}}
function next(){
 for(const id of ['easy','hard']) $(id).innerHTML='<svg class="sample" aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="'+examples[game.pair[id]]+'"/></svg><small>'+(id==='easy'?'Easy · 1 pt':'Hard · 2 pts')+'</small><strong>'+game.pair[id]+'</strong>'
 $('points').textContent=game.score+(game.score===1?' pt':' pts')
 openStudio(null,true)
 choose('easy')
}
function tick(){
 if(!game)return
 const elapsed=(performance.now()-start)/1000
 const left=Math.ceil(seconds-elapsed)
 moveRivals(elapsed)
 $('clock').style.setProperty('--p',Math.max(0,1-elapsed/seconds))
 $('clock').classList.toggle('urgent',left<=10)
 if(left<=0){finish();return}
 if($('clock').textContent!==format(left)&&left<=3)beep()
 $('clock').textContent=format(left)
}
$('done').onclick=()=>{
 if(!game)return
 if(performance.now()-start>=seconds*1000)return finish()
 if(!sketch().hasSketch()){toast('Add a few lines first!');return}
 const canvas=document.querySelector('#studio canvas')
 const result=judgeDrawing(canvas,game.pair[level])
 if(!result.stars){toast('No match yet. Match the outline!');peek();return}
 const mini=document.createElement('canvas')
 const scale=Math.min(1,480/Math.max(canvas.width,canvas.height))
 mini.width=Math.round(canvas.width*scale);mini.height=Math.round(canvas.height*scale)
 mini.getContext('2d').drawImage(canvas,0,0,mini.width,mini.height)
 submissions.push({url:mini.toDataURL(),name:game.pair[level],stars:result.stars,match:result.match})
 const drawn=game.pair[level]
 const scored=game.submit(level)
 beep('save')
 toast('★'.repeat(result.stars)+'  '+drawn+'  +'+scored)
 next()
 $('points').animate?.([{transform:'scale(1.3)',color:'#254bfa'},{transform:'scale(1)'}],350)
 $('points').setAttribute('aria-label','Scored '+scored+'. Total '+game.score)
}
function exit(){
 clearInterval(clock);game=null;$('peek').hidden=true
 pop.close();document.body.classList.remove('racing');home()
}
$('home').onclick=()=>{
 if(!game)return home()
 modal('End this round?','<p>The clock is still running. Leaving ends the round without a prize.</p>',[['Keep playing',()=>pop.close()],['Leave',exit]])
}
function finish(){
 const standings=game.standings(seconds)
 const won=game.score===standings[0].score&&game.score>0
 const tie=won&&game.score===standings[1].score
 const prize=won?prizes[seconds]:0
 exit()
 let saved=true
 if(won){saved=wallet.earn(prize);beep('save')}else beep()
 const board=standings.map((entry,i)=>'<div class="rank '+(entry.name==='You'?'mine':'')+'"><span>'+(1+standings.findIndex(e=>e.score===entry.score))+'</span><b>'+(entry.name==='You'&&window.player?avatarSVG(player.face,22)+' '+esc(player.name):entry.name)+'</b><span>'+entry.score+(entry.score===1?' pt':' pts')+'</span></div>').join('')
 const label=won?'+'+prize+' tokens'+(saved?'':' this visit'):'Try another round!'
 modal(tie?'Tied for first!':won?'You won!':'Time’s up!', '<p class="reward">'+label+'</p>'+board+'<p>'+submissions.length+' drawing'+(submissions.length===1?'':'s')+' in '+format(seconds)+'</p><div id="reel"></div>',[['Play again',begin],['Home',()=>pop.close()]])
 submissions.sort((a,b)=>b.match-a.match)
 for(const item of submissions){
  const figure=document.createElement('figure'),img=new Image(),caption=document.createElement('figcaption')
  img.src=item.url;img.alt=item.name;caption.innerHTML='<b>'+ '★'.repeat(item.stars)+'</b>'+item.name;
  if(item===submissions[0]){caption.className='topPick';caption.prepend('Top match')}figure.append(img,caption);$('reel').append(figure)
 }
 content.parentElement.scrollTop=0
}
})()
