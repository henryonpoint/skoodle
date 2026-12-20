(()=>{
let seconds=120,game=null,clock,start,level,submissions
warmJudge()
$('coins').insertAdjacentHTML('beforebegin','<div id="raceStats"><strong id="clock"></strong><b id="points"></b></div>')
$('studio').insertAdjacentHTML('beforebegin','<section id="prompts" aria-label="Choose your drawing"><button id="easy"></button><button id="hard"></button><button id="skip">Skip</button><button id="done">Done</button></section>')
const home=$('home').onclick
const prizes={30:10,60:25,120:50}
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
 next()
 start=performance.now()
 clock=setInterval(tick,100);tick()
}
function choose(l){
 if(!game)return
 if(!sketch().isBlank()&&level!==l){toast('Clear the page to switch prompts');return}
 level=l
 for(const id of ['easy','hard']) $(id).setAttribute('aria-pressed',id===l)
}
$('easy').onclick=()=>choose('easy')
$('hard').onclick=()=>choose('hard')
$('skip').onclick=()=>{if(game){game.skip();next();$('toast').hidden=true}}
function next(){
 for(const id of ['easy','hard']) $(id).innerHTML='<svg class="sample" aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="'+examples[game.pair[id]]+'"/></svg><small>'+(id==='easy'?'Easy · 1 pt':'Hard · 2 pts')+'</small><strong>'+game.pair[id]+'</strong>'
 $('points').textContent=game.score+(game.score===1?' pt':' pts')
 openStudio(null,true)
 choose('easy')
}
function tick(){
 if(!game)return
 const left=Math.ceil(seconds-(performance.now()-start)/1000)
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
 if(!result.stars){toast('No match yet. '+result.hint);return}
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
 clearInterval(clock);game=null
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
 const board=standings.map((entry,i)=>'<div class="rank '+(entry.name==='You'?'mine':'')+'"><span>'+(1+standings.findIndex(e=>e.score===entry.score))+'</span><b>'+entry.name+'</b><span>'+entry.score+(entry.score===1?' pt':' pts')+'</span></div>').join('')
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
