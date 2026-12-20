(() => {
  const width = 1000;
  const height = 700;
  const maxPoints = 2400;

  const templates = {
    Island: [
      'M176 500 C229 441 330 426 391 428 C485 409 629 424 717 449 C773 463 805 487 823 512 C776 546 655 556 520 552 C372 559 241 548 176 500 Z',
      'M383 434 C401 376 424 321 464 276 L476 283 C450 332 430 382 418 429',
      'M470 279 C433 259 390 266 358 299 C368 252 412 227 470 269 C452 230 457 195 483 163 C481 199 488 230 484 267 C507 224 555 213 600 238 C555 237 517 250 488 276 C543 253 591 279 620 319 C575 298 534 290 488 288',
      'M136 573 Q158 558 180 573 T224 573 M737 590 Q760 574 783 590 T829 590 M564 607 Q583 593 602 607 T640 607',
      'M679 211 Q700 188 723 211 Q744 187 766 211 M244 219 Q259 204 274 219 Q289 204 304 219'
    ],
    'T-shirt': [
      'M403 144 L311 172 Q285 180 270 204 L202 301 L302 363 L344 311 L336 568 Q500 581 664 568 L656 311 L698 363 L798 301 L730 204 Q715 180 689 172 L597 144 Q553 164 500 165 Q447 164 403 144 Z',
      'M403 144 Q404 203 500 221 Q596 203 597 144',
      'M420 150 Q429 193 500 205 Q571 193 580 150',
      'M215 284 L315 346 M785 284 L685 346 M337 551 Q497 566 663 551'
    ],
    Planet: [
      'M701 306 C681 195 582 135 482 148 C370 153 282 246 286 360 C287 474 379 555 490 557 C616 558 707 459 710 357',
      'M286 334 C204 381 146 433 153 460 C164 498 326 482 514 421 C708 359 854 272 847 238 C842 209 757 221 677 241',
      'M291 357 C226 394 192 425 198 437 C208 459 348 439 503 389 C663 337 786 272 786 251 C786 238 739 245 688 259',
      'M170 239 Q176 252 190 257 Q177 261 172 277 Q168 263 154 258 Q170 251 170 239 Z M765 481 Q771 497 785 500 Q770 505 767 521 Q762 506 747 501 Q762 497 765 481 Z',
      'M825 421 L826 423 M216 523 L217 525 M344 124 L345 126 M670 563 L671 565'
    ]
  };

  window.joint = (canvas, template, send, changed = () => {}, cursor = () => {}) => {
    canvas.width = width;
    canvas.height = height;
    canvas.style.touchAction = 'none';

    const screen = canvas.getContext('2d', { alpha: false });
    const backing = document.createElement('canvas');
    backing.width = width;
    backing.height = height;
    const board = backing.getContext('2d', { alpha: false, willReadFrequently: true });
    const guide = (templates[template] || []).map(path => new Path2D(path));
    let selectedTool = 'brush';
    let brushColor = '#27213c';
    let brushSize = 12;
    let seat = 0;
    let confirmed = [];
    let pending = [];
    let stroke = null;
    let canUndo = false;
    let canRedo = false;
    let frame = null;

    function fill(context, { color, points }) {
      const image = context.getImageData(0, 0, width, height);
      const { data } = image;
      const start = points[1] * width + points[0];
      const offset = start * 4;
      const [red, green, blue] = data.subarray(offset, offset + 3);
      const rgb = parseInt(color.slice(1), 16);
      const newRed = rgb >> 16;
      const newGreen = (rgb >> 8) & 255;
      const newBlue = rgb & 255;
      if (red === newRed && green === newGreen && blue === newBlue) return;

      const visited = new Uint8Array(width * height);
      const queue = new Int32Array(width * height);
      let head = 0;
      let tail = 0;

      function enqueue(pixel) {
        if (visited[pixel]) return;
        visited[pixel] = 1;
        const index = pixel * 4;
        if (
          Math.abs(data[index] - red) <= 18 &&
          Math.abs(data[index + 1] - green) <= 18 &&
          Math.abs(data[index + 2] - blue) <= 18
        ) queue[tail++] = pixel;
      }

      enqueue(start);
      while (head < tail) {
        const pixel = queue[head++];
        const index = pixel * 4;
        data[index] = newRed;
        data[index + 1] = newGreen;
        data[index + 2] = newBlue;

        const column = pixel % width;
        if (column > 0) enqueue(pixel - 1);
        if (column < width - 1) enqueue(pixel + 1);
        if (pixel >= width) enqueue(pixel - width);
        if (pixel < width * (height - 1)) enqueue(pixel + width);
      }
      context.putImageData(image, 0, 0);
    }

    function paint(context, event) {
      const { color, points, size, tool } = event;
      if (tool === 'fill') {
        fill(context, event);
        return;
      }

      const paintColor = tool === 'eraser' ? '#ffffff' : color;
      context.beginPath();
      if (points.length === 2) {
        context.fillStyle = paintColor;
        context.arc(points[0], points[1], size / 2, 0, Math.PI * 2);
        context.fill();
        return;
      }

      context.strokeStyle = paintColor;
      context.lineWidth = size;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length - 2; i += 2) {
        context.quadraticCurveTo(
          points[i], points[i + 1],
          (points[i] + points[i + 2]) / 2,
          (points[i + 1] + points[i + 3]) / 2
        );
      }
      context.lineTo(points[points.length - 2], points[points.length - 1]);
      context.stroke();
    }

    function drawScreen() {
      screen.drawImage(backing, 0, 0);
      if (stroke) paint(screen, stroke.event);
    }

    function scheduleDraw() {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        drawScreen();
        changed();
      });
    }

    function rebuild(notify = true) {
      const histories = Array.from({ length: 4 }, () => ({ undo: [], redo: [], visible: [] }));
      const ordered = [...confirmed, ...pending];
      for (let index = 0; index < ordered.length; index += 1) {
        const event = ordered[index];
        const state = histories[event.player];
        if (event.tool === 'undo') {
          const action = state.undo.pop();
          if (!action) continue;
          state.redo.push(action);
          if (action.tool === 'clear') state.visible = action.previous.slice();
          else state.visible.pop();
        } else if (event.tool === 'redo') {
          const action = state.redo.pop();
          if (!action) continue;
          state.undo.push(action);
          if (action.tool === 'clear') state.visible = [];
          else state.visible.push(action.index);
        } else {
          state.redo.length = 0;
          if (event.tool === 'clear') {
            state.undo.push({ tool: 'clear', previous: state.visible });
            state.visible = [];
          } else {
            state.undo.push({ index });
            state.visible.push(index);
          }
        }
      }

      canUndo = histories[seat].undo.length > 0;
      canRedo = histories[seat].redo.length > 0;
      const visible = histories.flatMap(history => history.visible).sort((a, b) => a - b);
      board.fillStyle = '#ffffff';
      board.fillRect(0, 0, width, height);
      board.strokeStyle = '#bfc4ce';
      board.lineWidth = 4;
      board.lineCap = 'round';
      board.lineJoin = 'round';
      for (const path of guide) board.stroke(path);
      for (const index of visible) paint(board, ordered[index]);
      drawScreen();
      if (notify) changed();
    }

    function newEvent(toolName, points = []) {
      return {
        id: crypto.randomUUID(),
        tool: toolName,
        color: brushColor,
        size: brushSize,
        points
      };
    }

    function submit(event) {
      pending.push({ ...event, player: seat });
      rebuild();
      send(event);
    }

    function position(event, bounds) {
      return [
        Math.max(0, Math.min(width - 1, Math.round((event.clientX - bounds.left) * width / bounds.width))),
        Math.max(0, Math.min(height - 1, Math.round((event.clientY - bounds.top) * height / bounds.height)))
      ];
    }

    function append(event, bounds) {
      const [x, y] = position(event, bounds);
      const { points } = stroke.event;
      if (points[points.length - 2] === x && points[points.length - 1] === y) return;
      if (points.length === maxPoints) {
        for (let from = 4, to = 2; from < maxPoints; from += 4, to += 2) {
          points[to] = points[from];
          points[to + 1] = points[from + 1];
        }
        points.length = maxPoints / 2;
      }
      points.push(x, y);
    }

    function start(event) {
      if (stroke || event.button !== 0) return;
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      stroke = {
        pointer: event.pointerId,
        event: newEvent(selectedTool, position(event, canvas.getBoundingClientRect()))
      };
      drawScreen();
      changed();
    }

    function move(event) {
      const bounds = canvas.getBoundingClientRect();
      cursor(...position(event, bounds));
      if (!stroke || event.pointerId !== stroke.pointer || stroke.event.tool === 'fill') return;
      const samples = event.getCoalescedEvents?.();
      for (const sample of samples?.length ? samples : [event]) append(sample, bounds);
      scheduleDraw();
    }

    function finish(event) {
      if (!stroke || (event && event.pointerId !== stroke.pointer)) return;
      if (event?.type === 'pointerup' && stroke.event.tool !== 'fill') {
        append(event, canvas.getBoundingClientRect());
      }
      const { pointer, event: completed } = stroke;
      stroke = null;
      if (canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
      submit(completed);
    }

    const listeners = {
      pointerdown: start,
      pointermove: move,
      pointerup: finish,
      pointercancel: finish,
      lostpointercapture: finish
    };
    for (const [type, handler] of Object.entries(listeners)) canvas.addEventListener(type, handler);
    rebuild(false);

    return {
      tool(name) {
        if (['brush', 'eraser', 'fill'].includes(name)) selectedTool = name;
      },
      color(value) {
        if (/^#[a-f\d]{6}$/i.test(value)) brushColor = value.toLowerCase();
      },
      size(value) {
        const size = Math.round(Number(value));
        if (Number.isFinite(size)) brushSize = Math.max(2, Math.min(90, size));
      },
      undo() {
        finish();
        if (canUndo) submit(newEvent('undo'));
      },
      redo() {
        finish();
        if (canRedo) submit(newEvent('redo'));
      },
      clear() {
        finish();
        submit(newEvent('clear'));
      },
      canUndo: () => canUndo,
      canRedo: () => canRedo,
      export: () => canvas.toDataURL('image/png'),
      sync(events, me, final=false) {
        if(final){pending=[];stroke=null}
        seat = me;
        confirmed = events;
        const known = new Set(events.map(event => event.id));
        pending = pending.filter(event => !known.has(event.id));
        rebuild();
      },
      destroy() {
        for (const [type, handler] of Object.entries(listeners)) canvas.removeEventListener(type, handler);
        if (frame !== null) cancelAnimationFrame(frame);
        const pointer = stroke?.pointer;
        if (pointer !== undefined && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
        stroke = null;
      }
    };
  };
})();
