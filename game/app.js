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
window.draft=url=>{current=url;if(!persist('sketch',url||''))toast('Draft kept for this visit only')}
window.saveArt=url=>{
 try{pics=Array.from(new Set([...pics,...JSON.parse(localStorage.art||'[]')]))}catch{}
 if(!pics.includes(url))pics.unshift(url)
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
$('gallery').onclick=()=>{
 flushStudio()
 modal('My gallery',pics.length?'<div id="grid"></div>':'<p>Save a drawing in Free Draw to hang it here!</p>',pics.length?[]:[['Free Draw',()=>draw(current)]])
 pics.forEach((url,i)=>{let b=document.createElement('button'),im=new Image();im.src=url;im.alt='Drawing '+(pics.length-i);b.append(im);$('grid').append(b);b.onclick=()=>{modal('Your drawing','<img alt="Saved drawing">',[['Draw on a copy',()=>fresh(url)],['Back',()=> $('gallery').onclick()]]);content.querySelector('img').src=url}})
}
for(const [id,title,desc] of [
 ['collab','Collab','Draw on one page with a group of 2 to 4. Sell your team’s art for 100 tokens per artist!'],
 ['war','War','Run across tiles to paint them. The player with the most tiles when time runs out wins!'],
 ['shop','Shop','Save your tokens for new brushes, drawing packs and paint gear.']]){
 $(id).onclick=()=>modal(title,'<p>Coming soon</p><p>'+desc+'</p>',[['Open Free Draw',()=>{pop.close();if($('studio').hidden)$('draw').onclick()}]])
}
addEventListener('storage',e=>{if(e.key==='art'&&e.newValue)pics=JSON.parse(e.newValue)})
