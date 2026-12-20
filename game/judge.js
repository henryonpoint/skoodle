(()=>{
const N=40,area=N*N,cache=new Map()
function extract(c){
 const {width:w,height:h}=c,d=c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data
 let x0=w,y0=h,x1=0,y1=0
 const pts=[]
 for(let y=1;y<h-1;y++)for(let x=1,p=(w*y+1)*4;x<w-1;x++,p+=4){
   const a=p-4,b=p-w*4
   if(Math.max(Math.abs(d[p]-d[a]),Math.abs(d[p+1]-d[a+1]),Math.abs(d[p+2]-d[a+2]),Math.abs(d[p]-d[b]),Math.abs(d[p+1]-d[b+1]),Math.abs(d[p+2]-d[b+2]))<22)continue
   x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
   pts.push(x,y)
 }
 const dx=x1-x0,dy=y1-y0
 if(Math.min(dx,dy)<12||Math.max(dx,dy)<32||pts.length<90)return null
 const mask=new Uint8Array(area)
 for(let p=0;p<pts.length;p+=2)mask[(2+Math.round(35*(pts[p]-x0)/dx))+N*(2+Math.round(35*(pts[p+1]-y0)/dy))]=1
 // Thin adjacent samples, retaining corners and loops.
 for(let pass=0;pass<10;pass++){
  const remove=[]
  for(let i=N+1;i<area-N-1;i++)if(mask[i]){
   const a=mask[i-N],b=mask[i-N+1],c=mask[i+1],d=mask[i+N+1],e=mask[i+N],f=mask[i+N-1],g=mask[i-1],h=mask[i-N-1]
   const n=a+b+c+d+e+f+g+h
   if(n<2||n>6||(pass%2?(a*c*g||a*e*g):(a*c*e||c*e*g)))continue
   if(a*(1-b)+b*(1-c)+c*(1-d)+d*(1-e)+e*(1-f)+f*(1-g)+g*(1-h)+h*(1-a)===1)remove.push(i)
  }
  for(const i of remove)mask[i]=0
 }
 const pixels=[],dist=new Float32Array(area).fill(99)
 for(let i=0;i<area;i++)if(mask[i]){pixels.push(i);dist[i]=0}
 for(let i=N+1;i<area-N-1;i++)dist[i]=Math.min(dist[i],dist[i-1]+1,dist[i-N]+1,dist[i-N-1]+1.41,dist[i-N+1]+1.41)
 for(let i=area-N-2;i>N;i--)dist[i]=Math.min(dist[i],dist[i+1]+1,dist[i+N]+1,dist[i+N-1]+1.41,dist[i+N+1]+1.41)
 const directions=new Float32Array(area*2)
 for(const i of pixels){
  let u=0,v=0,weight=0
  for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++){
   const r=x*x+y*y
   if(r>10||!mask[i+x+y*N])continue
   u+=x*x-y*y;v+=2*x*y;weight+=r
  }
  directions[2*i]=u/(weight||1);directions[2*i+1]=v/(weight||1)
 }
 let holes=0
 const visited=mask.slice()
 for(let i=0;i<area;i++)if(!visited[i]){
   const q=[i];visited[i]=1
   for(let j=0;j<q.length;j++){
    const z=q[j]
    for(const k of [z-1,z+1,z-N,z+N])if(visited[k]===0){q.push(k);visited[k]=1}
   }
   if(i&&q.length>2)holes++
 }
 return {pixels,dist,ratio:dx/dy,holes,directions}
}
const controls={
 angle:'M8 10L50 90L92 10',
 loop:'M10 50 A40 40 0 1 1 90 50 A40 40 0 1 1 10 50',
 box:'M10 10H90V90H10Z',triangle:'M50 8L92 90H8Z',
 coil:'M10 47C15 5 92 9 90 54S15 96 15 50S80 19 84 48S20 90 21 40',
 cross:'M10 10L90 90M10 90L90 10'
}
for(let n=3;n<=10;n++){
 const points=Array.from({length:n+1},(_,i)=>[8+i*84/n,i%2?90:10])
 controls['waves'+n]='M'+points.join(' ')
 controls['bars'+n]='M'+points.map(([a,b])=>[b,a]).join(' ')
}
const alternate={House:"M14 40L50 9 86 40V90H14Z M40 90V59H60V90 M23 47H34V58H23Z",Fish:"M9 49Q37 8 68 49L92 24V74L68 49Q37 91 9 49Z M26 40V45",Sun:"M50 20A30 30 0 1 1 50 80A30 30 0 1 1 50 20 M50 3V14 M50 86V97 M3 50H14 M86 50H97 M15 15L24 24 M76 24L85 15 M15 85L24 76 M76 76L85 85"}
function reference(name,width=2.8){
 const key=name+width
 if(!cache.has(key)){
  const c=document.createElement('canvas');c.width=c.height=200
  const ctx=c.getContext('2d',{willReadFrequently:true})
  ctx.fillStyle='white';ctx.fillRect(0,0,200,200);ctx.scale(2,2);ctx.lineWidth=width;ctx.lineCap=ctx.lineJoin='round'
  ctx.stroke(new Path2D(examples[name]||controls[name]||alternate[name.slice(1)]))
  cache.set(key,extract(c))
 }
 return cache.get(key)
}
const flip=i=>i+N-1-2*(i%N)
function closeness(a,b,mirror){
 let sum=0
 for(const p of a.pixels){const d=b.dist[mirror?flip(p):p];sum+=1/(1+d*d/10)}
 return sum/a.pixels.length
}
const offsets=[0,1,-1,N,-N,N+1,N-1,-N+1,-N-1]
function compare(a,b){
 if(!b)return 0
 let sim=0,orientation=-1
 for(const m of [false,true]){
  const p=closeness(a,b,m),q=closeness(b,a,m)
  sim=Math.max(sim,2*p*q/(p+q))
  let sum=0
  for(const i of a.pixels){
   const t=m?flip(i):i
   let local=0
   for(const off of offsets){
    const k=t+off
    local=Math.max(local,a.directions[2*i]*b.directions[2*k]+(m?-1:1)*a.directions[2*i+1]*b.directions[2*k+1])
   }
   sum+=local
  }
  orientation=Math.max(orientation,sum/a.pixels.length)
 }
 const alignment=Math.min(.07,(orientation-.26)*.95)
 const loops=Math.max(0,a.holes-b.holes-2)*.032
 return sim+alignment*(sim>.90?.2:1)-Math.min(sim>.9?.04:.22,loops)-.13*Math.abs(Math.log(a.ratio/b.ratio))-.065*Math.abs(Math.log(a.pixels.length/b.pixels.length))
}
const names=Object.keys({...examples,...controls})
function rank(canvas){
 const a=extract(canvas)
 if(!a||a.pixels.length<58||a.ratio>5||a.ratio<.2)return {}
 let best=0,total=0
 const scores={}
 for(const name of names){
  const score=Math.max(compare(a,reference(name)),compare(a,reference(name,4.3)),alternate[name]?compare(a,reference("+"+name)):0);scores[name]=score;total+=score;best=Math.max(best,score)
 }
 const mean=total/names.length
 if(Object.keys(controls).some(n=>scores[n]>.855&&scores[n]>=best-.01))return {}
 for(const name of Object.keys(examples)){
  const sim=scores[name]
  const match=Math.max(0,sim-(sim<.81&&a.holes>=7?.08:0)-1.6*Math.max(0,best-sim-.02)-Math.max(0,.122-(sim-mean))*.95)
  const stars=match>=.89?3:match>=.79?2:match>=.72?1:0
  scores[name]={stars,match,hint:sim<.56?'Try the outline in the example.':'Check the shape and add the missing details.'}
 }
 return scores
}
window.judgeDrawing=(canvas,name)=>rank(canvas)[name]||{stars:0,hint:'Draw a bigger outline with a little more detail.'}
window.warmJudge=()=>{
 let todo=names.slice()
 const batch=()=>{for(let i=0;i<6&&todo.length;i++){const n=todo.pop();reference(n);reference(n,4.3)};if(todo.length)setTimeout(batch,15)}
 batch()
}
})()
