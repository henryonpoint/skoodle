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
 get themes(){return ['Starter',...state.owned.filter(n=>window.packs?.[n])]},
 owns(name){return state.owned.includes(name)},
 select(name){if(this.themes.includes(name))commit({active:name})},
 earn(amount){return commit({tokens:state.tokens+amount})},
 spend(amount){if(!(amount>0)||state.tokens<amount)return false;commit({tokens:state.tokens-amount});return true},
 get tokens(){return state.tokens}
}
const shelf=document.createElement('main')
shelf.id='shelf';shelf.hidden=true
shelf.innerHTML=`
<div class="mast"><h1>Sketch Shop</h1><p>Prompt packs for Speed. Paint gear for War. Art supplies for Collab.</p></div>
<div id="exhibit">
<aside><div id="bubble">We have the latest!</div>
<svg viewBox="0 0 190 280" role="img" aria-label="Max’s stick figure shopkeeper" fill="none" stroke="#1a191a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
<path d="M60 65Q40 30 81 21C134 10 145 68 106 80Q76 89 60 65ZM71 75Q46 65 52 44M91 83L94 177M93 171L48 251M94 176L140 248M93 112L53 145L27 119M93 111Q132 135 146 112L170 79M162 81l7 5 9-4M23 123l5-6-4-7M86 44l1 5M108 42l-1 5M85 60q10 12 23-3M43 252l-12 1M140 249l15 2"/>
<path stroke="#254bfa" d="M154 70l-12-5m22-6-3-12m17 17 7-8M22 260l146-4-129 10 96-2"/>
</svg></aside>
<div id="frames"></div></div><footer>Each pack adds 6 easy and 6 hard prompts. Gear works in every War round. Supplies add colors to Collab and Free Draw. Use game tokens only.</footer>`
$('world').after(shelf)
const catalog={
 Animals:{kind:'pack',price:40,art:'<span class="print" style="background-position:0% 50%"></span>'},
 Food:{kind:'pack',price:40,art:'<span class="print" style="background-position:50% 50%"></span>'},
 Space:{kind:'pack',price:50,art:'<span class="print" style="background-position:100% 50%"></span>'},
 'Paintball gun':{kind:'gear',price:60,art:'<span class="print crop gun"></span>',about:'Fire paint splats in War to grab tiles from far away. Press Space or tap Shoot.'},
 'Neon colors':{kind:'supply',price:30,art:'<span class="print crop kit neon"></span>',colors:[['Neon pink','#ff2ea6'],['Neon green','#39e81a'],['Neon blue','#00d5ff'],['Neon yellow','#ffe600'],['Neon orange','#ff6b00']]},
 'Pastel colors':{kind:'supply',price:30,art:'<span class="print crop kit pastel"></span>',colors:[['Pastel pink','#ffc2d9'],['Pastel blue','#b8dcff'],['Mint','#bff0c4'],['Butter','#fff3a8'],['Lilac','#e1c6f7']]},
 'Metallic colors':{kind:'supply',price:40,art:'<span class="print crop kit metal"></span>',colors:[['Gold','#d4a72c'],['Silver','#b9bec4'],['Copper','#b8693a'],['Steel','#4f6273'],['Bronze','#8c6b2f']]}
}
const sections=[['pack','Prompt packs for Speed'],['gear','Gear for War'],['supply','Art supplies for Collab']]
const verbs={pack:['Play in Speed','speed','is ready in Speed.','Pack unlocked!'],gear:['Play War','war','is ready in War.','Gear unlocked!'],supply:['Draw in Collab','collab','is in your color palette.','Supplies unlocked!']}
window.supplyColors=()=>Object.entries(catalog).filter(([n,c])=>c.kind==='supply'&&state.owned.includes(n)).flatMap(([,c])=>c.colors)
const restock=()=>window.addSupplyColors?.(supplyColors())
restock()
function render(){
 $('frames').innerHTML=''
 for(const [kind,title] of sections){
  $('frames').insertAdjacentHTML('beforeend','<h2 class="aisle">'+title+'</h2>')
  for(const [name,item] of Object.entries(catalog)){
   if(item.kind!==kind)continue
   const owned=state.owned.includes(name)
   const button=document.createElement('button')
   button.className='frame'
   button.innerHTML='<svg class="wire" viewBox="0 0 140 56" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 55L69 6L134 55"/><circle cx="69" cy="6" r="4" fill="currentColor"/></svg>'+item.art+'<b>'+name+'</b>'+(item.colors?'<span class="chips">'+item.colors.map(([n,c])=>'<i style="background:'+c+'" title="'+n+'"></i>').join('')+'</span>':'')+'<span class="tag">'+(owned?(kind==='pack'?'Play pack':'Owned'):svg(icons.coin)+item.price+' tokens')+'</span>'
   button.onclick=()=>details(name)
   $('frames').append(button)
  }
 }
 window.renderMarket?.($('frames'))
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
 const item=catalog[name],cost=item.price,owned=state.owned.includes(name),enough=state.tokens>=cost
 const [verb,mode,ready,unlocked]=verbs[item.kind]
 const actions=[]
 function play(){
  if(item.kind==='pack')wallet.select(name)
  leave()
  if(!returned)previous()
  $(mode).onclick()
 }
 if(owned)actions.push([verb,play])
 else if(enough)actions.push(['Buy for '+cost+' tokens',()=>{
  if(state.owned.includes(name)||state.tokens<cost)return
  const saved=commit({owned:[...state.owned,name],active:item.kind==='pack'?name:state.active,tokens:state.tokens-cost})
  beep('save');restock();render()
  modal(unlocked,'<p>'+name+' '+ready+' You have '+state.tokens+' tokens left.</p>'+(saved?'':'<p>Storage full. This purchase lasts for this visit only.</p>'),[['Play now',play],['Keep shopping',()=>pop.close()]])
 }])
 else actions.push(['Race for tokens',()=>{leave();if(!returned)previous();$('speed').onclick()}])
 const about=item.about||(item.colors?'Adds '+item.colors.map(c=>c[0].toLowerCase()).join(', ')+' to your colors in Collab and Free Draw.':'12 prompts including '+packs[name].easy[0].toLowerCase()+' and '+packs[name].hard[0].toLowerCase()+'.')
 const info=owned?'You own this.':enough?'You’ll have '+(state.tokens-cost)+' tokens left.':'Win '+(cost-state.tokens)+' more tokens to unlock.'
 modal(name,'<p>'+about+'</p><p>'+info+'</p>',actions)
}
$('shop').onclick=()=>{
 flushStudio()
 previous=$('home').onclick;returned=!$('world').hidden
 $('world').hidden=$('studio').hidden=true
 $('home').hidden=false
 document.body.classList.remove('hub');document.body.classList.add('shopping')
 $('home').onclick=leave;shelf.hidden=false;render();scrollTo(0,0)
}
addEventListener('storage',e=>{if(e.key===key&&e.newValue){state=JSON.parse(e.newValue);update();restock();if(!shelf.hidden)render()}})
})()
