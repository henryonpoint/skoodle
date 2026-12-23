// Home screen: tilt the art toward the pointer, doodle and splat anywhere on
// the paper, squish the logo, and catch Max's paper plane for tokens.
(()=>{
const world=$('world'),map=$('map'),canvas=$('doodle'),ctx=canvas.getContext('2d')
const inks=['#254bfa','#ff7a1a','#8a4fd8','#ff2e88','#18b56f']
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
let strokes=[],blots=[],raf=0,live=null,ink=0,dpr=1

// ---------- tilt and parallax ----------
map.addEventListener('pointermove',e=>{
 if(e.pointerType==='touch')return
 const px=(e.clientX/innerWidth-.5)*2,py=(e.clientY/innerHeight-.5)*2
 map.style.setProperty('--px',px.toFixed(3));map.style.setProperty('--py',py.toFixed(3))
 for(const art of document.querySelectorAll('.art')){
  const b=art.getBoundingClientRect(),x=(e.clientX-b.left)/b.width-.5,y=(e.clientY-b.top)/b.height-.5
  const near=Math.abs(x)<.7&&Math.abs(y)<.7
  art.style.setProperty('--rx',near?(x*18).toFixed(1)+'deg':'0deg')
  art.style.setProperty('--ry',near?(-y*14).toFixed(1)+'deg':'0deg')
 }
})
map.addEventListener('pointerleave',()=>{map.style.setProperty('--px',0);map.style.setProperty('--py',0)})
for(const art of document.querySelectorAll('.art'))art.addEventListener('click',e=>{
 const b=art.getBoundingClientRect()
 blot(e.clientX||b.left+b.width/2,e.clientY||b.top+b.height/2,getComputedStyle(art.parentNode).getPropertyValue('--c').trim(),1.4)
 setTimeout(()=>$(art.dataset.go).click(),calm?0:180)
})

// ---------- doodles and splats ----------
function size(){
 dpr=Math.min(2,devicePixelRatio||1)
 canvas.width=Math.round(canvas.clientWidth*dpr);canvas.height=Math.round(canvas.clientHeight*dpr)
}
new ResizeObserver(size).observe(canvas)
const colors=()=>[...inks,...(window.supplyColors?.()||[]).map(c=>c[1])]
canvas.addEventListener('pointerdown',e=>{
 canvas.setPointerCapture?.(e.pointerId)
 const list=colors()
 live={pts:[[e.clientX,e.clientY]],color:list[ink++%list.length],w:4+Math.random()*3,end:0,moved:0}
 strokes.push(live);hideHint();loop()
})
canvas.addEventListener('pointermove',e=>{
 if(!live)return
 const [lx,ly]=live.pts[live.pts.length-1]
 const d=Math.hypot(e.clientX-lx,e.clientY-ly)
 if(d<2)return
 live.moved+=d;live.pts.push([e.clientX,e.clientY])
 if(live.pts.length%9===0)beep('draw')
})
for(const t of ['pointerup','pointercancel'])canvas.addEventListener(t,e=>{
 if(!live)return
 if(live.moved<8){strokes.pop();blot(e.clientX,e.clientY,live.color,1)}
 else live.end=performance.now()
 live=null;loop()
})
function blot(x,y,color,scale){
 const r=(16+Math.random()*14)*scale,dots=[]
 for(let i=0;i<9;i++){const a=Math.random()*6.28,d=r*(1.1+Math.random()*1.3);dots.push([Math.cos(a)*d,Math.sin(a)*d,r*(.12+Math.random()*.22)])}
 const lobes=[];for(let i=0;i<7;i++){const a=i/7*6.28+Math.random()*.5;lobes.push([Math.cos(a)*r*.55,Math.sin(a)*r*.55,r*(.45+Math.random()*.3)])}
 blots.push({x,y,color,r,dots,lobes,born:performance.now()})
 if(blots.length>40)blots.shift()
 beep('draw');hideHint();loop()
}
window.homeBlot=blot
function loop(){if(!raf)raf=requestAnimationFrame(paint)}
function paint(now){
 raf=0
 ctx.setTransform(dpr,0,0,dpr,0,0)
 ctx.clearRect(0,0,canvas.width,canvas.height)
 const box=canvas.getBoundingClientRect()
 blots=blots.filter(b=>now-b.born<7000)
 for(const b of blots){
  const age=Math.max(0,now-b.born),grow=Math.min(1,age/140),fade=age>5500?1-(age-5500)/1500:1
  ctx.globalAlpha=.78*fade;ctx.fillStyle=b.color
  ctx.beginPath();ctx.arc(b.x-box.left,b.y-box.top,b.r*.7*grow,0,7);ctx.fill()
  for(const [dx,dy,r] of b.lobes){ctx.beginPath();ctx.arc(b.x-box.left+dx*grow,b.y-box.top+dy*grow,r*grow,0,7);ctx.fill()}
  for(const [dx,dy,r] of b.dots){ctx.beginPath();ctx.arc(b.x-box.left+dx*grow,b.y-box.top+dy*grow,r,0,7);ctx.fill()}
 }
 strokes=strokes.filter(s=>!s.end||now-s.end<5000)
 ctx.lineCap=ctx.lineJoin='round'
 for(const s of strokes){
  const fade=s.end&&now-s.end>3500?1-(now-s.end-3500)/1500:1
  ctx.globalAlpha=.9*fade;ctx.strokeStyle=s.color;ctx.lineWidth=s.w
  ctx.beginPath();ctx.moveTo(s.pts[0][0]-box.left,s.pts[0][1]-box.top)
  for(let i=1;i<s.pts.length-1;i++){const [x,y]=s.pts[i],[nx,ny]=s.pts[i+1];ctx.quadraticCurveTo(x-box.left,y-box.top,(x+nx)/2-box.left,(y+ny)/2-box.top)}
  const [ex,ey]=s.pts[s.pts.length-1];ctx.lineTo(ex-box.left,ey-box.top);ctx.stroke()
 }
 ctx.globalAlpha=1
 if(strokes.length||blots.length)loop()
}
const hint=$('hint')
try{if(localStorage.getItem('skoodle.doodled'))hint.classList.add('gone')}catch{}
function hideHint(){if(hint.classList.contains('gone'))return;hint.classList.add('gone');try{localStorage.setItem('skoodle.doodled','1')}catch{}}

// ---------- squishy logo ----------
$('logo').onclick=e=>{
 const logo=$('logo');logo.classList.remove('jelly');void logo.offsetWidth;logo.classList.add('jelly')
 const b=logo.getBoundingClientRect()
 for(let i=0;i<5;i++)setTimeout(()=>blot(b.left+b.width*(.1+Math.random()*.8),b.top+b.height*(.2+Math.random()*.9),inks[Math.floor(Math.random()*inks.length)],.7),i*70)
}

// ---------- paper plane ----------
const plane=$('plane'),day=()=>new Date().toDateString()
plane.onclick=()=>{
 if(plane.classList.contains('caught'))return
 plane.style.setProperty('--at',getComputedStyle(plane).transform.replace('none',''))
 plane.classList.add('caught')
 const b=plane.getBoundingClientRect();blot(b.left+b.width/2,b.top+b.height/2,'#ffcf2e',1.2)
 let got=false
 try{if(localStorage.getItem('skoodle.plane')!==day()){localStorage.setItem('skoodle.plane',day());got=true}}catch{}
 if(got){wallet.earn(5);beep('save');toast('You caught Max’s paper plane! +5 tokens')}
 else toast('Caught it! Catch it again tomorrow for tokens.')
 setTimeout(()=>{plane.classList.remove('caught');plane.style.animation='none';void plane.offsetWidth;plane.style.animation=''},4000)
}
// Pause the plane when the home screen is hidden.
new MutationObserver(()=>plane.style.animationPlayState=world.hidden?'paused':'running').observe(world,{attributes:true,attributeFilter:['hidden']})
})()
