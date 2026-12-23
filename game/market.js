// Gallery market (Max's rule): team art sold to the Shop is listed here, and
// anyone can buy a copy for half of what it sold for. Needs the room server.
(()=>{
const server=()=>window.SKOODLE_ROOM_SERVER
const boughtKey='skoodle.bought.v1'
let bought=[]
try{bought=JSON.parse(localStorage.getItem(boughtKey)||'[]')}catch{}
let cache=null,cachedAt=0
async function call(body){
 const r=await fetch(server()+'/api/market',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)})
 const d=await r.json().catch(()=>({}))
 if(!r.ok||d.error)throw new Error(d.error||'The market is closed right now.')
 return d
}
// Shrink a drawing to a light JPEG so listings stay small.
function shrink(url,max=640){
 return new Promise(resolve=>{
  const im=new Image()
  im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);resolve(c.toDataURL('image/jpeg',.82))}
  im.onerror=()=>resolve(null)
  im.src=url
 })
}
window.listOnMarket=async(code,secret,image)=>{
 if(!server()||!image)return
 try{const small=await shrink(image);if(small){await call({action:'list',code,secret,image:small,title:'Team art'});cache=null}}catch{}
}
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const wire='<svg class="wire" viewBox="0 0 140 56" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 55L69 6L134 55"/><circle cx="69" cy="6" r="4" fill="currentColor"/></svg>'
window.renderMarket=async frames=>{
 const gen=frames._market=(frames._market||0)+1
 frames.insertAdjacentHTML('beforeend','<h2 class="aisle">Gallery market</h2><p class="marketNote" id="marketNote">'+(server()?'Loading team art…':'Team art from other players shows up here once online rooms are switched on.')+'</p>')
 if(!server())return
 try{
  if(!cache||Date.now()-cachedAt>60000){cache=(await call({action:'browse'})).listings||[];cachedAt=Date.now()}
 }catch(e){$('marketNote').textContent=e.message;return}
 if(frames._market!==gen||!document.body.contains(frames))return
 $('marketNote').textContent=cache.length?'Copies cost half of what the team sold them for.':'No team art for sale yet. Finish a Collab and sell it to the Shop to be first!'
 for(const item of cache){
  const half=Math.floor(item.price/2),owned=bought.includes(item.id)
  const b=document.createElement('button');b.className='frame market'
  b.innerHTML=wire+'<img alt="">'+'<b>'+esc(item.title)+'</b><small class="by">By '+esc(item.artists)+'</small><span class="tag">'+(owned?'In your gallery':svg(icons.coin)+half+' tokens')+'</span>'
  b.querySelector('img').src=item.image;b.querySelector('img').alt=item.title+' by '+item.artists
  b.onclick=()=>{
   if(bought.includes(item.id))return toast('This one is already in your gallery!')
   const enough=wallet.tokens>=half
   modal(item.title,'<img class="big" alt=""><p>By '+esc(item.artists)+'. The team sold it for '+item.price+' tokens.</p><p>'+(enough?'Buy a copy for '+half+' tokens?':'You need '+(half-wallet.tokens)+' more tokens.')+'</p>',
    enough?[['Buy for '+half+' tokens',()=>{
     if(!wallet.spend(half))return toast('Not enough tokens')
     bought.push(item.id);try{localStorage.setItem(boughtKey,JSON.stringify(bought))}catch{}
     saveArt(item.image);pop.close();b.querySelector('.tag').textContent='In your gallery'
    }],['Not now',()=>pop.close()]]:[['OK',()=>pop.close()]])
   content.querySelector('img.big').src=item.image
  }
  frames.append(b)
 }
}
})()
