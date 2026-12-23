// Daily doodle: one prompt a day for everyone (a hard one on weekends).
// Match it for up to 3 stars to earn tokens once a day, and keep a streak going.
(()=>{
const key='skoodle.daily.v1'
const easy=['Apple','Sun','Balloon','Sock','Fish','House','Star','Umbrella','Cupcake','Kite','Leaf','Spoon','Snail','Pencil','Hat','Banana','Candle','Flower','Pizza slice','Backpack','Boot','Watermelon','Turtle','Teacup','Lollipop','Snowman','Acorn','Moon','Toothbrush','Rubber duck','Carrot','Mushroom','Glasses','Ladybug','Mitten','Ghost','Trophy','Soccer ball','Cat','Owl','Rocket']
const hard=['School bus','Robot','Lighthouse','Fire truck','Ferris wheel','Treehouse','Octopus','Sailboat','Helicopter','Sandcastle','Hot air balloon','Dinosaur','Guitar','Castle','Telescope','Windmill','Submarine','Bicycle','Dragon','Pirate ship','Treasure chest','Haunted house','Skateboard','Monster truck']
const pay=[0,20,35,50]
const stamp=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')
const today=()=>stamp(new Date())
const yesterday=()=>{const d=new Date();d.setDate(d.getDate()-1);return stamp(d)}
function prompt(){
 const d=new Date(),weekend=d.getDay()===0||d.getDay()===6
 let h=0;for(const ch of today())h=(h*31+ch.charCodeAt(0))>>>0
 const list=(weekend?hard:easy).filter(n=>window.examples[n])
 return {name:list[h%list.length],hard:weekend}
}
let state={last:'',streak:0,stars:0}
try{state={...state,...JSON.parse(localStorage.getItem(key))}}catch{}
const streak=()=>state.last===today()||state.last===yesterday()?state.streak:0
const thumb=name=>'<span class="thumb"><svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+window.examples[name]+'"/></svg></span>'
const nextRun=()=>state.last===yesterday()?state.streak+1:state.last===today()?state.streak:1
const most=p=>pay[3]*(p.hard?2:1)+Math.min(nextRun()-1,5)*5
const flame='<svg viewBox="0 0 24 24" style="width:1em;height:1em" fill="#ff7a1a" stroke="#d4461c" stroke-width="1.5"><path d="M12 2q5 6 5 11a5 5 0 0 1-10 0q0-3 2-5 0 3 2 3-1-5 1-9Z"/></svg>'
function card(){
 const p=prompt(),done=state.last===today(),s=streak()
 const b=$('daily')
 b.classList.toggle('done',done)
 b.innerHTML=thumb(p.name)+'<span class="txt"><b>Daily doodle'+(p.hard?' · Weekend':'')+'</b><span>'+(done?'Done! '+'★'.repeat(state.stars)+' New one tomorrow':esc(p.name)+' · up to +'+most(p)+' tokens')+'</span>'+(s?'<span class="streak">'+flame+' '+s+' day streak</span>':'')+'</span>'
 b.setAttribute('aria-label','Daily doodle: '+p.name+(done?'. Done today.':'. Earn up to '+most(p)+' tokens.')+(s?' '+s+' day streak.':''))
}
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')

const bar=document.createElement('section')
bar.id='dailyBar';bar.setAttribute('aria-label','Daily doodle')
$('studio').before(bar)
let back=null,today_=null,paid=false
function start(){
 const p=prompt();today_=p;paid=state.last===today()
 pop.close();flushStudio()
 $('world').hidden=true;$('studio').hidden=false;$('home').hidden=false
 document.body.classList.remove('hub');document.body.classList.add('daily')
 bar.innerHTML=thumb(p.name)+'<div class="who"><small>Daily doodle'+(paid?' · just for fun':' · up to +'+most(p)+' tokens')+'</small><strong>'+esc(p.name)+'</strong></div><button class="pill" id="dailyCheck">Check</button>'
 bar.querySelector('.thumb').onclick=e=>e.currentTarget.classList.toggle('big')
 $('dailyCheck').onclick=check
 back=$('home').onclick;$('home').onclick=exit
 openStudio(null,true);scrollTo(0,0)
 toast('Match the example. Tap it to see it bigger.')
}
function exit(){
 pop.close();document.body.classList.remove('daily')
 $('home').onclick=back;back?.();card()
}
function check(){
 if(!sketch()?.hasSketch()){toast('Add a few lines first!');return}
 const canvas=document.querySelector('#studio canvas')
 const r=judgeDrawing(canvas,today_.name)
 if(!r.stars){toast(r.hint||'No match yet. Match the outline!');const t=bar.querySelector('.thumb');t.classList.add('big');setTimeout(()=>t.classList.remove('big'),2200);return}
 const url=sketch().export()
 let msg
 if(!paid){
  const run=nextRun()
  const prize=pay[r.stars]*(today_.hard?2:1)+Math.min(run-1,5)*5
  state={last:today(),streak:run,stars:r.stars}
  try{localStorage.setItem(key,JSON.stringify(state))}catch{}
  wallet.earn(prize);paid=true
  msg='<p><b>+'+prize+' tokens!</b>'+(run>1?' '+flame+' '+run+' day streak.':' Come back tomorrow to start a streak.')+'</p>'
 }else msg='<p>You already earned today’s tokens. Nice practice!</p>'
 saveArt(url)
 modal('★'.repeat(r.stars)+'☆'.repeat(3-r.stars)+' '+esc(today_.name)+'!','<img class="big" src="'+url+'" alt="Your daily doodle">'+msg+'<p>Saved to your Gallery.</p>',[['Home',exit],['Keep drawing',()=>pop.close()]])
}
$('daily').onclick=start
card()
setInterval(card,60000)
})()
