// Your player name and avatar, from Max's sketches (cat-boy!, fire-water2...).
// Shown in the header and used in Speed, War and Collab.
(()=>{
const key='skoodle.player.v1'
const faces={
 cat:{label:'Cat',color:'#ffd36b',art:'<path d="M9 15 7 4l9 6M31 15l2-11-9 6" fill="#fff"/><circle cx="20" cy="22" r="13" fill="var(--c)"/><circle cx="15" cy="21" r="1.8" fill="#171718"/><circle cx="25" cy="21" r="1.8" fill="#171718"/><path d="M17 26q3 3 6 0M5 22h5M30 22h5"/>'},
 ghost:{label:'Ghost',color:'#e9e4ff',art:'<path d="M8 34V19a12 12 0 0 1 24 0v15l-4-3-4 3-4-3-4 3-4-3Z" fill="var(--c)"/><circle cx="15" cy="19" r="2.2" fill="#171718"/><circle cx="25" cy="19" r="2.2" fill="#171718"/><ellipse cx="20" cy="26" rx="2.5" ry="3" fill="#171718"/>'},
 alien:{label:'Alien',color:'#9be39a',art:'<path d="M14 9 11 3M26 9l3-6"/><circle cx="11" cy="3" r="1.6" fill="#171718"/><circle cx="29" cy="3" r="1.6" fill="#171718"/><ellipse cx="20" cy="21" rx="13" ry="13" fill="var(--c)"/><ellipse cx="14" cy="20" rx="4" ry="5" fill="#171718"/><ellipse cx="26" cy="20" rx="4" ry="5" fill="#171718"/><path d="M17 29h6"/>'},
 frog:{label:'Frog',color:'#6fd38d',art:'<circle cx="12" cy="11" r="5.5" fill="var(--c)"/><circle cx="28" cy="11" r="5.5" fill="var(--c)"/><ellipse cx="20" cy="24" rx="15" ry="11" fill="var(--c)"/><circle cx="12" cy="11" r="2" fill="#171718"/><circle cx="28" cy="11" r="2" fill="#171718"/><path d="M10 25q10 8 20 0"/>'},
 dino:{label:'Dino',color:'#ff9f7a',art:'<path d="M11 10l3-5 3 5 3-5 3 5 3-5 3 5" fill="#ffd36b"/><rect x="7" y="9" width="27" height="24" rx="10" fill="var(--c)"/><circle cx="25" cy="18" r="2" fill="#171718"/><path d="M12 26h17M15 26v3M20 26v3M25 26v3"/>'},
 bear:{label:'Bear',color:'#c79a73',art:'<circle cx="9" cy="10" r="5" fill="var(--c)"/><circle cx="31" cy="10" r="5" fill="var(--c)"/><circle cx="20" cy="21" r="13" fill="var(--c)"/><ellipse cx="20" cy="26" rx="6" ry="4.5" fill="#f6e2c8"/><circle cx="15" cy="19" r="1.8" fill="#171718"/><circle cx="25" cy="19" r="1.8" fill="#171718"/><path d="M20 24v2"/>'}
}
// Hats from the Shop, drawn over the face.
const hats={
 crown:'<path d="M9 11 L11 0 L16 6 L20 -2 L24 6 L29 0 L31 11 Z" fill="#ffcf36"/><circle cx="20" cy="6" r="1.4" fill="#ff5d5d"/>',
 cap:'<path d="M8 11 Q9 0 20 0 Q31 0 32 11 Z" fill="#ff5d5d"/><path d="M29 10 Q36 9 40 12 L31 12" fill="#ff5d5d"/><path d="M20 0 V3"/>',
 wizard:'<path d="M9 11 L22 -10 L31 11 Z" fill="#7a5cff"/><path d="M4 11 Q20 15 36 11"/><path d="M20 1 l1 2 2 .3-1.6 1.4.4 2.2-1.8-1.1-1.8 1.1.4-2.2L16 3.3l2-.3Z" fill="#ffe976" stroke-width="1"/>',
 phones:'<path d="M6 22 Q6 2 20 2 Q34 2 34 22" stroke-width="3"/><rect x="2" y="17" width="8" height="12" rx="3" fill="#2652ed"/><rect x="30" y="17" width="8" height="12" rx="3" fill="#2652ed"/>'
}
const starter=()=>({name:'artist_'+String(100+Math.floor(Math.random()*900)),face:'cat'})
let me=starter()
try{const saved=JSON.parse(localStorage.getItem(key));if(saved?.name)me=saved;else localStorage.setItem(key,JSON.stringify(me))}catch{}
const clean=s=>String(s||'').trim().replace(/\s+/g,' ').replace(/[^A-Za-z0-9_!.\- ]/g,'').slice(0,14)
window.avatarSVG=(face,size=34,hat='')=>{const f=faces[face]||faces.cat,h=hats[hat]||'';return '<svg class="avatar" width="'+size+'" height="'+size+'" viewBox="'+(h?'-2 -11 44 51':'0 0 40 40')+'" style="--c:'+f.color+'" fill="none" stroke="#171718" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+f.art+h+'</svg>'}
window.myAvatar=size=>avatarSVG(me.face,size,window.wallet?.hat?{Crown:'crown',Cap:'cap','Wizard hat':'wizard',Headphones:'phones'}[wallet.hat]:'')
window.player={get name(){return me.name},get face(){return me.face}}

const button=document.createElement('button')
button.id='me';button.className='pill'
$('coins').before(button)
function show(){
 button.innerHTML=myAvatar(30)+'<span></span>'
 button.querySelector('span').textContent=me.name
 button.setAttribute('aria-label','Your player: '+me.name+'. Change name or avatar')
}
show()
window.refreshPlayer=show
button.onclick=()=>{
 let pick=me.face
 modal('Your player','<label class="nameField">Player name<input id="pname" maxlength="14" autocomplete="off" spellcheck="false"></label><p class="hint">Letters, numbers and _ ! . -</p><div id="facePick">'+Object.entries(faces).map(([id,f])=>'<button type="button" data-face="'+id+'" aria-label="'+f.label+'" aria-pressed="'+(id===pick)+'">'+avatarSVG(id,46)+'<small>'+f.label+'</small></button>').join('')+'</div>',[['Save',()=>{
  const name=clean($('pname').value)
  if(!name){$('pname').focus();toast('Pick a name first');return}
  me={name,face:pick}
  try{localStorage.setItem(key,JSON.stringify(me))}catch{}
  show();pop.close();toast('Hi, '+name+'!')
 }]])
 $('pname').value=me.name
 for(const b of $('facePick').children)b.onclick=()=>{pick=b.dataset.face;for(const x of $('facePick').children)x.setAttribute('aria-pressed',x===b)}
}
addEventListener('storage',e=>{if(e.key===key&&e.newValue){try{me=JSON.parse(e.newValue);show()}catch{}}})
})()
