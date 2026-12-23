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
function dress(){
 const f=catalog?.[state.frame]?.frame
 document.getElementById('hall')?.setAttribute('data-frame',f||'')
 window.refreshPlayer?.()
}
window.wallet={
 rewardOnce(id){try{state=JSON.parse(localStorage.getItem(key))||state}catch{};if(state.claimed?.includes(id))return true;return commit({tokens:state.tokens+100,claimed:[...(state.claimed||[]),id]})},
 get active(){return state.active},
 get themes(){return ['Starter',...state.owned.filter(n=>window.packs?.[n])]},
 owns(name){return state.owned.includes(name)},
 select(name){if(this.themes.includes(name))commit({active:name})},
 earn(amount){return commit({tokens:state.tokens+amount})},
 spend(amount){if(!(amount>0)||state.tokens<amount)return false;commit({tokens:state.tokens-amount});return true},
 get tokens(){return state.tokens},
 get frame(){return state.frame||''},
 get hat(){return state.hat||''},
 equip(kind,name){commit({[kind]:name});dress()}
}
const shelf=document.createElement('main')
shelf.id='shelf';shelf.hidden=true
shelf.innerHTML=`
<div class="mast"><h1>Sketch Shop</h1><p>Prompt packs, War gear, art supplies, Gallery frames and hats.</p></div>
<div id="exhibit">
<aside><div id="bubble">We have the latest!</div>
<svg viewBox="0 0 190 280" role="img" aria-label="Max’s stick figure shopkeeper" fill="none" stroke="#1a191a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
<path d="M60 65Q40 30 81 21C134 10 145 68 106 80Q76 89 60 65ZM71 75Q46 65 52 44M91 83L94 177M93 171L48 251M94 176L140 248M93 112L53 145L27 119M93 111Q132 135 146 112L170 79M162 81l7 5 9-4M23 123l5-6-4-7M86 44l1 5M108 42l-1 5M85 60q10 12 23-3M43 252l-12 1M140 249l15 2"/>
<path stroke="#254bfa" d="M154 70l-12-5m22-6-3-12m17 17 7-8M22 260l146-4-129 10 96-2"/>
</svg></aside>
<div id="frames"></div></div><footer>Each pack adds 6 easy and 6 hard prompts. Gear works in every War round. Supplies add colors to Collab and Free Draw. Frames and hats are just for looks. Use game tokens only.</footer>`
$('world').after(shelf)
// Sketch-style shop art: a marker scribble in one colour behind black ink.
const scrib='M10 74 L38 18 M18 84 L56 16 M30 88 L72 18 M44 88 L86 26 M60 88 L90 46'
const sk=(color,ink,extra='')=>'<span class="print draw"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="'+scrib+'" stroke="'+color+'" stroke-width="13" stroke-linecap="round" opacity=".82" transform="rotate(-8 50 50)"/>'+extra+'<path d="'+ink+'" fill="none" stroke="#1a191a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>'
const ex=n=>window.examples[n]
const catalog={
 Animals:{kind:'pack',price:40,art:'<span class="print" style="background-position:0% 50%"></span>'},
 Food:{kind:'pack',price:40,art:'<span class="print" style="background-position:50% 50%"></span>'},
 Space:{kind:'pack',price:50,art:'<span class="print" style="background-position:100% 50%"></span>'},
 Monsters:{kind:'pack',price:50,art:sk('#7be06b','M18 84 V48 Q18 22 40 22 Q62 22 62 48 V84 L54 77 L47 84 L40 77 L33 84 L26 77 Z M31 46 v5 M49 46 v5 M34 61 Q40 66 46 61 M62 30 L70 22 L72 33 Q80 29 92 32 Q84 38 86 46 Q80 42 74 46 Q72 52 70 56')},
 Sports:{kind:'pack',price:40,art:sk('#ff7a3d',ex('Trophy')+' M14 14 l4 6 M84 12 l-3 7 M10 50 h6 M84 52 h7')},
 'Paintball gun':{kind:'gear',price:60,art:'<span class="print crop gun"></span>',about:'Fire paint splats in War to grab tiles from far away. Press Space or tap Shoot.'},
 'Speed sneakers':{kind:'gear',price:50,art:sk('#33c3ff','M14 62 Q12 44 22 40 L34 38 Q42 46 52 44 L60 52 Q80 54 88 64 Q90 74 80 76 H20 Q14 76 14 62 Z M14 68 H88 M36 44 l6 8 M44 42 l6 8 M6 40 H18 M2 50 H12 M8 30 H22'),about:'Run 30% faster in every War round.'},
 'Paint roller':{kind:'gear',price:80,art:sk('#ff5ca8','M14 20 H74 Q80 20 80 26 V36 Q80 42 74 42 H14 Q8 42 8 36 V26 Q8 20 14 20 Z M80 31 H90 V54 H50 V66 M44 66 H56 V92 H44 Z M18 42 Q16 56 22 58 M36 42 Q36 52 40 52 M58 42 Q58 60 62 60'),about:'Paint the tiles next to you as you run. Covers ground three times as fast.'},
 'Splat bomb':{kind:'gear',price:70,art:sk('#ffcf2e','M22 58 A26 26 0 1 0 74 58 A26 26 0 1 0 22 58 Z M48 32 V24 H58 V32 M58 24 Q64 12 76 14 M78 6 l2 6 M86 14 l-6 1 M84 22 l-5 -3 M34 50 Q38 42 46 40'),about:'Once per War round, press B or tap Splat bomb for a giant splat all around you.'},
 'Neon colors':{kind:'supply',price:30,art:'<span class="print crop kit neon"></span>',colors:[['Neon pink','#ff2ea6'],['Neon green','#39e81a'],['Neon blue','#00d5ff'],['Neon yellow','#ffe600'],['Neon orange','#ff6b00']]},
 'Pastel colors':{kind:'supply',price:30,art:'<span class="print crop kit pastel"></span>',colors:[['Pastel pink','#ffc2d9'],['Pastel blue','#b8dcff'],['Mint','#bff0c4'],['Butter','#fff3a8'],['Lilac','#e1c6f7']]},
 'Metallic colors':{kind:'supply',price:40,art:'<span class="print crop kit metal"></span>',colors:[['Gold','#d4a72c'],['Silver','#b9bec4'],['Copper','#b8693a'],['Steel','#4f6273'],['Bronze','#8c6b2f']]}
,
 'Gold frame':{kind:'frame',price:40,frame:'gold',art:'<span class="print frameArt gold"><i></i></span>',about:'Hang every drawing in your Gallery in a shiny gold frame.'},
 'Neon frame':{kind:'frame',price:40,frame:'neon',art:'<span class="print frameArt neon"><i></i></span>',about:'Glowing neon frames for every drawing in your Gallery.'},
 'Wood frame':{kind:'frame',price:25,frame:'wood',art:'<span class="print frameArt wood"><i></i></span>',about:'Warm wooden frames for every drawing in your Gallery.'},
 Crown:{kind:'hat',price:35,hat:'crown'},
 Cap:{kind:'hat',price:20,hat:'cap'},
 'Wizard hat':{kind:'hat',price:30,hat:'wizard'},
 Headphones:{kind:'hat',price:25,hat:'phones'}
}
for(const item of Object.values(catalog))if(item.kind==='hat'){Object.defineProperty(item,'art',{get:()=>'<span class="print hatArt">'+window.avatarSVG(window.player.face,120,item.hat)+'</span>'});item.about='Your player wears it in the header and in Speed.'}
const sections=[['pack','Prompt packs for Speed'],['gear','Gear for War'],['supply','Art supplies for Collab'],['frame','Frames for your Gallery'],['hat','Hats for your player']]
const verbs={pack:['Play in Speed','speed','is ready in Speed.','Pack unlocked!'],gear:['Play War','war','is ready in War.','Gear unlocked!'],supply:['Draw in Collab','collab','is in your color palette.','Supplies unlocked!'],frame:['See your Gallery','gallery','now frames your drawings.','Frame unlocked!'],hat:['Back to home','','is on your player.','Hat unlocked!']}
window.supplyColors=()=>Object.entries(catalog).filter(([n,c])=>c.kind==='supply'&&state.owned.includes(n)).flatMap(([,c])=>c.colors)
const restock=()=>window.addSupplyColors?.(supplyColors())
restock();dress()
function render(){
 $('frames').innerHTML=''
 for(const [kind,title] of sections){
  $('frames').insertAdjacentHTML('beforeend','<h2 class="aisle">'+title+'</h2>')
  for(const [name,item] of Object.entries(catalog)){
   if(item.kind!==kind)continue
   const owned=state.owned.includes(name)
   const button=document.createElement('button')
   button.className='frame'
   button.innerHTML='<svg class="wire" viewBox="0 0 140 56" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 55L69 6L134 55"/><circle cx="69" cy="6" r="4" fill="currentColor"/></svg>'+item.art+'<b>'+name+'</b>'+(item.colors?'<span class="chips">'+item.colors.map(([n,c])=>'<i style="background:'+c+'" title="'+n+'"></i>').join('')+'</span>':'')+'<span class="tag">'+(owned?(kind==='pack'?'Play pack':worn(name)?'Using':'Owned'):svg(icons.coin)+item.price+' tokens')+'</span>'
   button.onclick=()=>details(name)
   $('frames').append(button)
  }
 }
 window.renderMarket?.($('frames'))
}
const worn=name=>{const k=catalog[name].kind;return k==='frame'?state.frame===name:k==='hat'?state.hat===name:false}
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
  if(mode)$(mode).onclick()
 }
 if(owned&&(item.kind==='frame'||item.kind==='hat')){
  const k=item.kind
  actions.push(worn(name)?['Take it off',()=>{wallet.equip(k,'');render();pop.close();toast(name+' off')}]:['Use it',()=>{wallet.equip(k,name);render();pop.close();toast(name+' on!');beep('save')}])
  actions.push([verb,play])
 }
 else if(owned)actions.push([verb,play])
 else if(enough)actions.push(['Buy for '+cost+' tokens',()=>{
  if(state.owned.includes(name)||state.tokens<cost)return
  const saved=commit({owned:[...state.owned,name],active:item.kind==='pack'?name:state.active,tokens:state.tokens-cost,...(item.kind==='frame'?{frame:name}:item.kind==='hat'?{hat:name}:{})})
  beep('save');restock();dress();render()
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
