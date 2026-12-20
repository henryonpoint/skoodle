(()=>{
const key='skoodle.wallet.v1'
let state={tokens:100,owned:[],active:'Starter'}
try{state=JSON.parse(localStorage.getItem(key))||{...state,tokens:Number(localStorage.getItem('skoodle.tokens')??100)}}catch{}
function update(){
 $('coins').lastChild.textContent=state.tokens
 $('coins').setAttribute('aria-label',state.tokens+' tokens')
}
function commit(changes){
 state={...state,...changes};update()
 return persist(key,JSON.stringify(state))
}
update()
window.wallet={
 rewardOnce(id){try{state=JSON.parse(localStorage.getItem(key))||state}catch{};if(state.claimed?.includes(id))return true;return commit({tokens:state.tokens+100,claimed:[...(state.claimed||[]),id]})},
 get active(){return state.active},
 get themes(){return ['Starter',...state.owned]},
 select(name){if(this.themes.includes(name))commit({active:name})},
 earn(amount){return commit({tokens:state.tokens+amount})}
}
const shelf=document.createElement('main')
shelf.id='shelf';shelf.hidden=true
shelf.innerHTML=`
<div class="mast"><h1>Sketch Shop</h1><p>Pick a prompt pack for Speed</p></div>
<div id="exhibit">
<aside><div id="bubble">We have the latest!</div>
<svg viewBox="0 0 190 280" role="img" aria-label="Max’s stick figure shopkeeper" fill="none" stroke="#1a191a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
<path d="M60 65Q40 30 81 21C134 10 145 68 106 80Q76 89 60 65ZM71 75Q46 65 52 44M91 83L94 177M93 171L48 251M94 176L140 248M93 112L53 145L27 119M93 111Q132 135 146 112L170 79M162 81l7 5 9-4M23 123l5-6-4-7M86 44l1 5M108 42l-1 5M85 60q10 12 23-3M43 252l-12 1M140 249l15 2"/>
<path stroke="#254bfa" d="M154 70l-12-5m22-6-3-12m17 17 7-8M22 260l146-4-129 10 96-2"/>
</svg></aside>
<div id="frames"></div></div><footer>Each pack adds 6 easy and 6 hard prompts. Use game tokens only.</footer>`
$('world').after(shelf)
const prices={Animals:40,Food:40,Space:50}
function render(){
 $('frames').innerHTML=''
 Object.keys(prices).forEach((name,i)=>{
  const owned=state.owned.includes(name)
  const button=document.createElement('button')
  button.className='frame'
  button.innerHTML='<svg class="wire" viewBox="0 0 140 56" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 55L69 6L134 55"/><circle cx="69" cy="6" r="4" fill="currentColor"/></svg><span class="print" style="background-position:'+i*50+'% 50%"></span><b>'+name+'</b><span class="tag">'+(owned?'Play pack':svg(icons.coin)+prices[name]+' tokens')+'</span>'
  button.onclick=()=>details(name)
  $('frames').append(button)
 })
}
let returned,previous
function leave(){
 pop.close()
 shelf.hidden=true
 document.body.classList.remove('shopping')
 if(returned){document.body.classList.add('hub');$('world').hidden=false;$('home').hidden=true}
 else $('studio').hidden=false
 $('home').onclick=previous
}
function details(name){
 const cost=prices[name],owned=state.owned.includes(name),enough=state.tokens>=cost
 const actions=[]
 function play(){
  wallet.select(name);leave()
  if(!returned)previous()
  $('speed').onclick()
 }
 if(owned)actions.push(['Play in Speed',play])
 else if(enough)actions.push(['Buy for '+cost+' tokens',()=>{
  if(state.owned.includes(name)||state.tokens<cost)return
  const saved=commit({owned:[...state.owned,name],active:name,tokens:state.tokens-cost})
  beep('save');render()
  modal('Pack unlocked!', '<p>'+name+' is ready in Speed. You have '+state.tokens+' tokens left.</p>'+(saved?'':'<p>Storage full. This purchase lasts for this visit only.</p>'),[['Play now',play],['Keep shopping',()=>pop.close()]])
 }])
 else actions.push(['Race for tokens',()=>{leave();if(!returned)previous();$('speed').onclick()}])
 const info=owned?'You own this pack.':enough?'You’ll have '+(state.tokens-cost)+' tokens left.':'Win '+(cost-state.tokens)+' more tokens to unlock.'
 modal(name,'<p>12 prompts including '+packs[name].easy[0].toLowerCase()+' and '+packs[name].hard[0].toLowerCase()+'.</p><p>'+info+'</p>',actions)
}
$('shop').onclick=()=>{
 flushStudio()
 previous=$('home').onclick;returned=!$('world').hidden
 $('world').hidden=$('studio').hidden=true
 $('home').hidden=false
 document.body.classList.remove('hub');document.body.classList.add('shopping')
 $('home').onclick=leave;shelf.hidden=false;render();scrollTo(0,0)
}
addEventListener('storage',e=>{if(e.key===key&&e.newValue){state=JSON.parse(e.newValue);update();if(!shelf.hidden)render()}})
})()
