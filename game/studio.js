(() => {
  'use strict';

  const studio = document.getElementById('studio');
  if (!studio) return;

  const paths = {
    brush: '<path d="m10 14 9-11 2 2-8 12M10 14c-3-1-5 1-5 4 0 2-2 3-2 3 6 0 10-1 10-4 0-2-1-3-3-3Z"/>',
    eraser: '<path d="m3 13 9-9a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-8 8H8l-5-4a2 2 0 0 1 0-3ZM7 9l8 8m-4 3h10"/>',
    fill: '<path d="m3 12 8-8 8 8-7 7a2 2 0 0 1-2 0l-7-7Zm0 0h16M8 2l5 6m8 7s-2 2-2 4a2 2 0 1 0 4 0c0-2-2-4-2-4Z"/>',
    undo: '<path d="M8 5 3 10l5 5m-4-5h10a5 5 0 0 1 0 10h-3"/>',
    redo: '<path d="m16 5 5 5-5 5m4-5H10a5 5 0 0 0 0 10h3"/>',
    clear: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13m-8 4v5m4-5v5"/>',
    save: '<path d="M5 3h12l4 4v13H3V3h2Zm2 0v6h10V3M7 20v-7h10v7"/>',
    star: '<path d="m12 2 2.7 6.4 6.8.7-5.1 4.6 1.4 6.8-5.8-3.6-5.8 3.6 1.4-6.8-5.1-4.6 6.8-.7L12 2Z"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
  const palette = [
    ['Ink', '#192e48'], ['White', '#ffffff'], ['Coral', '#f76065'],
    ['Orange', '#f99a4d'], ['Sunshine', '#ffcd52'], ['Leaf', '#74c96b'],
    ['Turquoise', '#32c9bd'], ['Sky', '#55a9f3'], ['Purple', '#9d78e7'],
    ['Pink', '#f698cb'], ['Cocoa', '#946552']
  ];
  

  studio.innerHTML = `
    <style>
      #studio { --s-ink:#192e48; --s-paper:#fff8e8; --s-teal:#53d7cb; --s-coral:#ff7c75; --s-sun:#ffcd58; color:var(--s-ink); }
      #studio .s-wrap { width:min(1100px, 100%); margin:auto; padding:clamp(12px,2.5vw,30px); box-sizing:border-box; }
      #studio .s-title { display:flex; align-items:center; justify-content:space-between; gap:12px; margin:0 0 16px; }
      #studio .s-title h1 { display:flex; align-items:center; gap:10px; margin:0; font-size:clamp(26px,4vw,44px); line-height:1.1; font-weight:950; letter-spacing:-.05em; }
      #studio .s-title h1 svg { width:1em; height:1em; fill:var(--s-sun); transform:rotate(-13deg); }
      #studio .s-work { display:grid; grid-template-columns:144px minmax(0,1fr); align-items:start; gap:18px; }
      #studio .s-tools, #studio .s-settings { background:var(--s-paper); border:3px solid var(--s-ink); border-radius:19px; box-shadow:0 4px 0 var(--s-ink); padding:12px; }
      #studio .s-tools, #studio .s-history { display:grid; gap:9px; }
      #studio .s-history { grid-template-columns:1fr 1fr; }
      #studio .s-button { appearance:none; border:2px solid var(--s-ink); border-radius:12px; min-height:43px; padding:7px 10px; display:inline-flex; align-items:center; justify-content:center; gap:7px; color:var(--s-ink); background:#fff; box-shadow:0 3px 0 var(--s-ink); font:inherit; font-weight:850; line-height:1; cursor:pointer; }
      #studio .s-button svg { width:22px; height:22px; flex:none; }
      #studio .s-button:hover:not(:disabled) { filter:brightness(.96); }
      #studio .s-button:active:not(:disabled) { transform:translateY(2px); box-shadow:0 1px 0 var(--s-ink); }
      #studio .s-button:focus-visible { outline:3px solid #2e77bd; outline-offset:3px; }
      #studio .s-button:disabled { opacity:.4; cursor:default; }
      #studio .s-tools [data-tool][aria-pressed="true"] { background:var(--s-teal); }
      #studio .s-save { background:var(--s-coral); min-height:46px; padding-inline:15px; }
      #studio .s-rule { border:0; border-top:2px dashed var(--s-ink); opacity:.26; margin:6px 0 4px; }
      #studio .s-body { min-width:0; display:grid; gap:14px; justify-items:center; }
      #studio .s-paper { box-sizing:border-box; width:min(100%, max(310px, calc((100dvh - 310px) * 1.4118))); border:3px solid var(--s-ink); border-radius:17px; overflow:hidden; box-shadow:0 5px 0 var(--s-ink); background:white; }
      #studio canvas { display:block; width:100%; height:auto; background:#fff; touch-action:none; cursor:crosshair; }
      #studio .s-settings { box-sizing:border-box; width:100%; display:flex; justify-content:center; align-items:center; gap:16px; flex-wrap:wrap; }
      #studio .s-group { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:6px; }
      #studio .s-group-label { font-size:13px; font-weight:850; margin-right:3px; }
      #studio .s-swatch { padding:0; min-height:35px; width:35px; background:var(--swatch); border-radius:50%; box-shadow:0 2px 0 var(--s-ink); }
      #studio .s-swatch[aria-pressed="true"] { outline:2px solid var(--s-ink); outline-offset:2px; }
      body.racing #studio .s-swatch.supply { display:none; }
      #studio .s-size { padding:0; min-height:30px; width:30px; box-shadow:0 2px 0 var(--s-ink); }
      #studio .s-size[aria-pressed="true"] { background:var(--s-sun); }
      #studio .s-size span { width:var(--dot); height:var(--dot); background:currentColor; border-radius:50%; }
      #studio .s-status { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
      @media (max-width:700px) {
        #studio .s-work { display:flex; flex-direction:column; gap:14px; }
        #studio .s-tools, #studio .s-body { box-sizing:border-box; width:100%; }
        #studio .s-tools { display:flex; gap:6px; flex-wrap:wrap; justify-content:center; padding:8px; }
        #studio .s-tools .s-button { padding:6px; min-height:38px; font-size:13px; gap:4px; }
        #studio .s-tools .s-button svg { width:17px; height:17px; }
        #studio .s-history { gap:5px; }
        #studio .s-rule { display:none; }
        #studio .s-paper { width:100%; }
        #studio .s-settings { padding:9px 7px; gap:10px; }
        #studio .s-title { margin-bottom:12px; }
      }
    </style>
    <div class="s-wrap">
      <div class="s-title">
        <h1>${icon('star')} Art Studio</h1>
        <button class="s-button s-save" type="button" data-action="save">${icon('save')} Save art</button>
      </div>
      <div class="s-work">
        <div class="s-tools" aria-label="Drawing tools" role="group">
          ${[['brush', 'Brush'], ['eraser', 'Eraser'], ['fill', 'Fill']].map(([key, name]) =>
            `<button class="s-button" type="button" data-tool="${key}" aria-pressed="${key === 'brush'}" aria-label="${name}" title="${name}">${icon(key)}<span>${name}</span></button>`
          ).join('')}
          <hr class="s-rule">
          <div class="s-history">
            <button class="s-button" type="button" data-action="undo" aria-label="Undo" title="Undo" disabled>${icon('undo')}</button>
            <button class="s-button" type="button" data-action="redo" aria-label="Redo" title="Redo" disabled>${icon('redo')}</button>
          </div>
          <button class="s-button" type="button" data-action="clear" aria-label="Clear" title="Clear" disabled>${icon('clear')}<span>Clear</span></button>
        </div>
        <div class="s-body">
          <div class="s-paper">
            <canvas width="1200" height="850" aria-label="Drawing canvas"></canvas>
          </div>
          <div class="s-settings">
            <div class="s-group" role="group" aria-label="Colors">
              <span class="s-group-label" aria-hidden="true">Colors</span>
              ${palette.map(([name, hex], index) =>
                `<button class="s-button s-swatch" type="button" data-color="${hex}" style="--swatch:${hex}" aria-label="${name}" title="${name}" aria-pressed="${index === 0}"></button>`
              ).join('')}
            </div>
            <div class="s-group" role="group" aria-label="Brush size">
              <span class="s-group-label" aria-hidden="true">Size</span>
              <input style="accent-color:#192e48;height:32px" aria-label="Brush size" type="range" min="2" max="90" value="12"><output>12</output>
            </div>
          </div>
        </div>
      </div>
      <div class="s-status" role="status"></div>
    </div>`;

  let canvas = studio.querySelector('canvas');
  const status = studio.querySelector('.s-status');
  const action = name => document.querySelector(`[data-action="${name}"]`);
  let ink, racing=false;
  const title=studio.querySelector('.s-title');
  document.querySelector('header').insertBefore(title,document.getElementById('coins'));
  window.sketch=()=>ink;
  const paper=studio.querySelector('.s-paper');
  function fit(){
    if(!ink || !paper.clientWidth)return;
    const scale=Math.min(paper.clientWidth/canvas.width,paper.clientHeight/canvas.height);
    canvas.style.width=canvas.width*scale+'px';
    canvas.style.height=canvas.height*scale+'px';
  }
  new ResizeObserver(()=>{
    if(!document.body.classList.contains('together') && !loading && ink?.isBlank?.() && !ink.canUndo() && !ink.canRedo() && paper.clientWidth && Math.abs(canvas.width/canvas.height-paper.clientWidth/paper.clientHeight)>.01) window.openStudio(null,racing);
    else fit();
  }).observe(paper);
  const slider=studio.querySelector("input"); slider.oninput=()=>{ink?.size(+slider.value);studio.querySelector("output").value=slider.value};
  let draftTimer;
  action('save').onclick=()=>{if(!racing && ink){flush(); window.saveArt(ink.export())}};
  let dirty = false;
  let loading = false;
  let openVersion = 0;

  function refresh() {
    action('undo').disabled = loading || !ink?.canUndo();
    action('redo').disabled = loading || !ink?.canRedo();
    action('clear').disabled = loading || !ink || ink.isBlank?.();
    action('save').disabled = loading || !ink || ink.isBlank?.();
    canvas.style.pointerEvents = loading ? 'none' : '';
  }

  function flush() {
    clearTimeout(draftTimer);
    if (!ink || !dirty || loading) return;
    dirty = false;
    window.draft?.(ink.isBlank?.() ? null : ink.export());
  }

  function onChange() {
    refresh();
    if (loading || racing) return;
    dirty = true;
    clearTimeout(draftTimer);
    draftTimer = setTimeout(flush, 400);
  }

  function select(button, attribute) {
    studio.querySelectorAll(`[data-${attribute}]`).forEach(option => {
      option.setAttribute('aria-pressed', String(option === button));
    });
  }

  function setTool(tool) {
    ink.tool(tool);
    select(studio.querySelector(`[data-tool="${tool}"]`), 'tool');
    canvas.style.cursor = tool === 'fill' ? 'cell' : 'crosshair';
  }

  studio.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || !ink || loading) return;
    const { tool, color, size, action: command } = button.dataset;
    if (tool) setTool(tool);
    if (color) {
      ink.color(color);
      select(button, 'color');
      if (studio.querySelector('[data-tool="eraser"]').getAttribute('aria-pressed') === 'true') {
        setTool('brush');
      }
    }
    if (size) {
      ink.size(Number(size));
      select(button, 'size');
    }
    if (command === 'save') {
      flush();
      window.saveArt?.(ink.export());
    }
    if (command === 'undo' || command === 'redo' || command === 'clear') {
      ink[command]();
      status.textContent = { undo: 'Undid last change', redo: 'Redid last change', clear: 'Canvas cleared' }[command];
    }
    window.beep?.('draw');
  });

  // Colors bought in the Shop as art supplies join the palette (not in Speed).
  window.addSupplyColors = list => {
    const group = studio.querySelector('[role="group"][aria-label="Colors"]');
    for (const [name, hex] of list || []) {
      if (group.querySelector(`[data-color="${hex}"]`)) continue;
      group.insertAdjacentHTML('beforeend', `<button class="s-button s-swatch supply" type="button" data-color="${hex}" style="--swatch:${hex}" aria-label="${name}" title="${name}" aria-pressed="false"></button>`);
    }
  };

  window.flushStudio = flush;
  window.openStudio = async (dataURL, isRace=false, shared=null) => {
    flush();
    const version = ++openVersion;
    racing=isRace;
    const w=paper.clientWidth||1200,h=paper.clientHeight||850;
    const factor=Math.min(2,Math.sqrt(1220000/(w*h)));
    let width=Math.round(w*factor),height=Math.round(h*factor);
    if(dataURL){
      const original=new Image(); original.src=dataURL;
      try{await original.decode();width=original.naturalWidth;height=original.naturalHeight}catch{}
      if(version!==openVersion)return;
    }
    loading = true;
    const nextCanvas = canvas.cloneNode();
    canvas.replaceWith(nextCanvas);
    canvas = nextCanvas;
    ink = shared ? shared(canvas,()=>{if(!loading && version===openVersion)refresh()}) : window.createInk(canvas, () => {
      if (version === openVersion) onChange();
    },width,height);
    fit();
    canvas.addEventListener('pointerdown', () => window.beep?.('draw'));
    if(isRace){
      setTool('brush');
      if(studio.querySelector('[data-color][aria-pressed="true"]').title==='White') select(studio.querySelector('[data-color]'),'color');
    }
    ink.color(studio.querySelector('[data-color][aria-pressed="true"]').dataset.color);
    ink.size(+slider.value);
    setTool(studio.querySelector('[data-tool][aria-pressed="true"]').dataset.tool);
    refresh();
    status.textContent = '';
    try {
      if (dataURL) await ink.load(dataURL);
    } finally {
      if (version === openVersion) {
        loading = false;
        refresh();
      }
    }
  };

  refresh();
})();
