const $=id=>document.getElementById(id)
const icons={
shop:'<path fill="#ffdb64" d="M4 10h16v11H4z"/><path fill="#fff" d="M9 21v-7h6v7"/><path fill="#ff7981" d="M5 3h14l3 6q-2 5-5 1-2 4-5 0-2 4-5 0-3 4-5-1Z"/><path stroke="white" d="M9 5 8 8m7-3 1 3"/>',
gallery:'<rect x="2" y="3" width="20" height="18" rx="3" fill="#86e5ff"/><circle cx="8" cy="9" r="2" fill="#ffdb49"/><path fill="#84e78d" d="m3 17 5-4 3 2 5-6 6 7v3l-2 2H5l-2-1Z"/>',
coin:'<circle cx="12" cy="12" r="10" fill="#ffb02a"/><circle cx="12" cy="12" r="7.4" stroke="#ffe976" fill="#ffcf36"/><path fill="#fff799" stroke="#994e10" stroke-width="1" d="m12 5 2 4.5 5 .5-4 3.5 1.1 5-4.1-2.6-4.1 2.6 1-5L5 10l5-.5Z"/>',
home:'<path fill="#71dece" d="M4 10v11h6v-7h4v7h6V10"/><path fill="#ff787d" d="m1 11 11-9 11 9-2 2-9-7-9 7Z"/>',
pencil:'<path fill="#ff9857" d="M3 15 16 2l6 6L9 21l-7 1Z"/><path fill="#ffdba2" d="M3 15l6 6-7 1Z"/><path fill="#ff8199" d="m13 5 3-3q2-2 6 4v2l-3 3Z"/><path d="m11 7 6 6M3 19l2 2"/>',
sound:'<path fill="#69d8ff" d="M2 9h5l6-5v16l-6-5H2Z"/>'}
const svg=body=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none">'+body+'</svg>'
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',svg(icons[el.dataset.icon])))
let ctx,timer,muted=false,pics=[],current=null
function toast(msg){$('toast').hidden=false;$('toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,2200)}
try{muted=localStorage.muted==='true';pics=JSON.parse(localStorage.art||'[]');current=localStorage.sketch||null}catch{}
function persist(key,value){try{localStorage.setItem(key,value);return true}catch{return false}}
window.beep=type=>{
 if(muted)return
 try{ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume()
 const notes=type==='save'?[523,659,784,1046]:type==='draw'?[330]:[540,710]
 notes.forEach((n,i)=>{let o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+.075*i;o.connect(g).connect(ctx.destination);o.frequency.setValueAtTime(n,t);o.frequency.exponentialRampToValueAtTime(n*1.21,t+.09);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(type==='draw'?.023:.075,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+.125);o.start(t);o.stop(t+.13)})
 }catch{}
}
function sound(){ $('sound').innerHTML=svg(icons.sound+(muted?'<path d="m17 10 5 5m0-5-5 5"/>':'<path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>'));$('sound').setAttribute('aria-pressed',!muted)}
sound();$('sound').onclick=()=>{muted=!muted;persist('muted',muted);sound()}
document.addEventListener('click',e=>{if(e.target.closest('button')&&!e.target.closest('#studio'))beep()})
const pop=$('popup'),content=$('content')
$('close').onclick=()=>pop.close()
pop.onclick=e=>{if(e.target===pop&& !pop.matches(':hover'))pop.close()}
function modal(title,body,actions=[]){
 content.innerHTML='<h2>'+title+'</h2>'+body
 for(const [text,fn] of actions){const b=document.createElement('button');b.textContent=text;b.className='pill action';b.onclick=fn;content.append(b)}
 if(!pop.open)pop.showModal()
}
// When each drawing was saved, for the date on its gallery frame.
const artKey=url=>url.length+'.'+url.slice(-24)
let artDates={}
try{artDates=JSON.parse(localStorage.artDates||'{}')}catch{}
function stamp(url){if(!artDates[artKey(url)]){artDates[artKey(url)]=Date.now();persist('artDates',JSON.stringify(artDates))}}
window.artDate=url=>artDates[artKey(url)]
window.draft=url=>{current=url;if(!persist('sketch',url||''))toast('Draft kept for this visit only')}
window.saveArt=url=>{
 try{pics=Array.from(new Set([...pics,...JSON.parse(localStorage.art||'[]')]))}catch{}
 if(!pics.includes(url))pics.unshift(url)
 stamp(url)
 beep('save'); toast(persist('art',JSON.stringify(pics))?'Saved to your gallery!':'Saved for this visit only. Storage is full.')
}
function draw(url){
 pop.close();flushStudio();$('world').hidden=true;$('studio').hidden=false;$('home').hidden=false;document.body.classList.remove('hub');openStudio(url);draft(url);scrollTo(0,0)
}
$('home').onclick=()=>{flushStudio();$('studio').hidden=true;$('world').hidden=false;$('home').hidden=true;document.body.classList.add('hub');scrollTo(0,0)}
window.addEventListener('pagehide',()=>flushStudio())
$('draw').onclick=()=>current?modal('Free Draw','<p>Keep drawing or start on a fresh page?</p>',[['Keep drawing',()=>draw(current)],['New page',()=>fresh(null)]]):draw(null)
function fresh(url){
 flushStudio()
 if(current&&!pics.includes(current)&&current!==url)modal('Save your sketch?','<p>Keep a copy before changing pages.</p>',[['Save and go',()=>{saveArt(current);draw(url)}],['Discard sketch',()=>draw(url)]])
 else draw(url)
}
// The gallery is a hall with columns and framed drawings, from Max's sketch.
const hall=document.createElement('main')
hall.id='hall';hall.hidden=true
hall.innerHTML='<div class="mast"><h1>Your Gallery</h1><p id="hallCount"></p></div><div id="wall" tabindex="0" aria-label="Your drawings"></div><div id="hallNav"><button class="pill" id="hallPrev" aria-label="Scroll left">←</button><button class="pill" id="hallNext" aria-label="Scroll right">→</button></div>'
$('world').after(hall)
let hallBack,hallHome
const wire='<svg class="wire" viewBox="0 0 140 56" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 55L69 6L134 55"/><circle cx="69" cy="6" r="4" fill="currentColor"/></svg>'
const day=t=>{const d=new Date(t);return (d.getMonth()+1)+'/'+d.getDate()+'/'+String(d.getFullYear()).slice(2)}
function hang(){
 try{pics=Array.from(new Set([...pics,...JSON.parse(localStorage.art||'[]')]))}catch{}
 $('hallCount').textContent=pics.length?pics.length+' drawing'+(pics.length===1?'':'s')+' on the wall':'Save a drawing in Free Draw to hang it here!'
 const slots=[...pics];while(slots.length<4||slots.length%2)slots.push(null)
 const wall=$('wall');wall.innerHTML='<div class="pillar"></div>'
 for(let i=0;i<slots.length;i+=2){
  const bay=document.createElement('div');bay.className='bay'
  for(const url of slots.slice(i,i+2)){
   const b=document.createElement('button');b.className='frame'
   if(url){
    const im=new Image();im.src=url;im.alt='Your drawing'+(artDate(url)?' from '+day(artDate(url)):'')
    b.innerHTML=wire;b.append(im)
    if(artDate(url))b.insertAdjacentHTML('beforeend','<span class="date">'+day(artDate(url))+'</span>')
    b.onclick=()=>{modal('Your drawing','<img alt="Saved drawing" class="big">',[['Draw on a copy',()=>{leaveHall();fresh(url)}],['Back',()=>pop.close()]]);content.querySelector('img').src=url}
   }else{
    b.classList.add('empty');b.innerHTML=wire+'<span>Your next masterpiece</span>'
    b.onclick=()=>{leaveHall();$('draw').onclick()}
   }
   bay.append(b)
  }
  wall.append(bay);wall.insertAdjacentHTML('beforeend','<div class="pillar"></div>')
 }
}
function leaveHall(){
 hall.hidden=true;document.body.classList.remove('viewing')
 if(hallBack){document.body.classList.add('hub');$('world').hidden=false;$('home').hidden=true}
 else $('studio').hidden=false
 $('home').onclick=hallHome
}
const slide=d=>{const w=$('wall'),b=w.querySelector('.bay');w.scrollBy({left:d*(b?b.offsetWidth+60:300),behavior:'smooth'})}
$('hallPrev').onclick=()=>slide(-1);$('hallNext').onclick=()=>slide(1)
$('wall').addEventListener('keydown',e=>{if(e.key==='ArrowRight')slide(1);if(e.key==='ArrowLeft')slide(-1)})
$('gallery').onclick=()=>{
 flushStudio();pop.close()
 if(!hall.hidden)return
 hallHome=$('home').onclick;hallBack=!$('world').hidden
 $('world').hidden=$('studio').hidden=true;$('home').hidden=false
 document.body.classList.remove('hub');document.body.classList.add('viewing')
 $('home').onclick=leaveHall;hang();hall.hidden=false;scrollTo(0,0)
}
for(const [id,title,desc] of [
 ['collab','Collab','Draw on one page with a group of 2 to 4. Sell your team’s art for 100 tokens per artist!'],
 ['war','War','Run across tiles to paint them. The player with the most tiles when time runs out wins!'],
 ['shop','Shop','Save your tokens for new brushes, drawing packs and paint gear.']]){
 $(id).onclick=()=>modal(title,'<p>Coming soon</p><p>'+desc+'</p>',[['Open Free Draw',()=>{pop.close();if($('studio').hidden)$('draw').onclick()}]])
}
addEventListener('storage',e=>{if(e.key==='art'&&e.newValue)pics=JSON.parse(e.newValue)})
