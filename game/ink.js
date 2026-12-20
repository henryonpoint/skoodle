(() => {
  const historyLimit = 16;

  window.createInk = (canvas, onChange = () => {}, requestedWidth = 1200, requestedHeight = 850) => {
    const width = Math.max(1, Math.round(requestedWidth));
    const height = Math.max(1, Math.round(requestedHeight));
    canvas.width = width;
    canvas.height = height;
    canvas.style.touchAction = 'none';

    const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    const swatch = document.createElement('canvas');
    swatch.width = 1;
    swatch.height = 1;
    const colorContext = swatch.getContext('2d', { willReadFrequently: true });
    let selectedTool = 'brush';
    let brushColor = '#27213c';
    let brushSize = 12;
    let history = [];
    let current = 0;
    let stroke = null;
    let loadVersion = 0;

    function paintWhite() {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
    }

    function isImageBlank(image) {
      const { data } = image;
      for (let index = 0; index < data.length; index += 4) {
        if (data[index] !== 255 || data[index + 1] !== 255 || data[index + 2] !== 255) return false;
      }
      return true;
    }

    function capture() {
      const image = context.getImageData(0, 0, width, height);
      return { image, blank: isImageBlank(image) };
    }

    function hasSketch() {
      const { data } = stroke
        ? context.getImageData(0, 0, width, height)
        : history[current].image;
      let inkPixels = 0;
      let hasVariation = false;
      for (let index = 0; index < data.length; index += 4) {
        const red = data[index];
        const green = data[index + 1];
        const blue = data[index + 2];
        if (red !== 255 || green !== 255 || blue !== 255) inkPixels += 1;
        if (red !== data[0] || green !== data[1] || blue !== data[2]) hasVariation = true;
        if (hasVariation && inkPixels >= 200) return true;
      }
      return false;
    }

    function commit() {
      history.splice(current + 1);
      history.push(capture());
      if (history.length > historyLimit) history.shift();
      current = history.length - 1;
      onChange();
    }

    function restore() {
      context.putImageData(history[current].image, 0, 0);
      onChange();
    }

    function position(event, bounds) {
      return {
        x: (event.clientX - bounds.left) * width / bounds.width,
        y: (event.clientY - bounds.top) * height / bounds.height
      };
    }

    function fill(point) {
      const x = Math.floor(point.x);
      const y = Math.floor(point.y);
      if (x < 0 || x >= width || y < 0 || y >= height) return;

      const image = context.getImageData(0, 0, width, height);
      const { data } = image;
      const start = y * width + x;
      const startOffset = start * 4;
      const red = data[startOffset];
      const green = data[startOffset + 1];
      const blue = data[startOffset + 2];

      colorContext.fillStyle = brushColor;
      colorContext.fillRect(0, 0, 1, 1);
      const [newRed, newGreen, newBlue] = colorContext.getImageData(0, 0, 1, 1).data;
      if (red === newRed && green === newGreen && blue === newBlue) return;

      const tolerance = 24;
      const visited = new Uint8Array(width * height);
      const pixels = new Int32Array(width * height);
      let head = 0;
      let tail = 0;

      function enqueue(pixel) {
        if (visited[pixel]) return;
        visited[pixel] = 1;
        const offset = pixel * 4;
        if (
          Math.abs(data[offset] - red) <= tolerance &&
          Math.abs(data[offset + 1] - green) <= tolerance &&
          Math.abs(data[offset + 2] - blue) <= tolerance
        ) {
          pixels[tail++] = pixel;
        }
      }

      enqueue(start);
      while (head < tail) {
        const pixel = pixels[head++];
        const offset = pixel * 4;
        data[offset] = newRed;
        data[offset + 1] = newGreen;
        data[offset + 2] = newBlue;

        const column = pixel % width;
        if (column > 0) enqueue(pixel - 1);
        if (column < width - 1) enqueue(pixel + 1);
        if (pixel >= width) enqueue(pixel - width);
        if (pixel < width * (height - 1)) enqueue(pixel + width);
      }

      context.putImageData(image, 0, 0);
      commit();
    }

    function moveStroke(point) {
      const previous = stroke.previous;
      if (point.x === previous.x && point.y === previous.y) return;

      const midpoint = { x: (previous.x + point.x) / 2, y: (previous.y + point.y) / 2 };
      context.beginPath();
      context.moveTo(stroke.midpoint.x, stroke.midpoint.y);
      context.quadraticCurveTo(previous.x, previous.y, midpoint.x, midpoint.y);
      context.stroke();
      stroke.previous = point;
      stroke.midpoint = midpoint;
    }

    function finishStroke(event) {
      if (!stroke || (event && event.pointerId !== stroke.id)) return;

      if (event?.type === 'pointerup') moveStroke(position(event, canvas.getBoundingClientRect()));
      context.beginPath();
      context.moveTo(stroke.midpoint.x, stroke.midpoint.y);
      context.lineTo(stroke.previous.x, stroke.previous.y);
      context.stroke();
      const { id } = stroke;
      stroke = null;
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
      commit();
    }

    canvas.addEventListener('pointerdown', (event) => {
      if (stroke || event.button !== 0) return;
      event.preventDefault();
      const point = position(event, canvas.getBoundingClientRect());
      if (selectedTool === 'fill') {
        fill(point);
        return;
      }

      canvas.setPointerCapture(event.pointerId);
      stroke = { id: event.pointerId, previous: point, midpoint: point };
      const paint = selectedTool === 'eraser' ? '#ffffff' : brushColor;
      context.fillStyle = paint;
      context.strokeStyle = paint;
      context.lineWidth = brushSize;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.beginPath();
      context.arc(point.x, point.y, brushSize / 2, 0, 2 * Math.PI);
      context.fill();
    });

    canvas.addEventListener('pointermove', (event) => {
      if (!stroke || event.pointerId !== stroke.id) return;
      const bounds = canvas.getBoundingClientRect();
      const samples = event.getCoalescedEvents?.();
      for (const sample of samples?.length ? samples : [event]) moveStroke(position(sample, bounds));
    });

    canvas.addEventListener('pointerup', finishStroke);
    canvas.addEventListener('pointercancel', finishStroke);
    canvas.addEventListener('lostpointercapture', finishStroke);

    paintWhite();
    history = [capture()];

    return {
      tool(name) {
        if (['brush', 'eraser', 'fill'].includes(name)) selectedTool = name;
      },
      color(value) {
        brushColor = value;
      },
      size(value) {
        const pixels = Number(value);
        if (Number.isFinite(pixels) && pixels > 0) brushSize = pixels;
      },
      undo() {
        finishStroke();
        if (current > 0) {
          current -= 1;
          restore();
        }
      },
      redo() {
        finishStroke();
        if (current < history.length - 1) {
          current += 1;
          restore();
        }
      },
      clear() {
        loadVersion += 1;
        finishStroke();
        if (history[current].blank) return;
        paintWhite();
        commit();
      },
      load(dataURL) {
        const version = ++loadVersion;
        return new Promise((resolve) => {
          const image = new Image();
          image.onload = () => {
            if (version !== loadVersion) {
              resolve(false);
              return;
            }
            finishStroke();
            paintWhite();
            context.drawImage(image, 0, 0, width, height);
            commit();
            resolve(true);
          };
          image.onerror = () => resolve(false);
          image.src = dataURL;
        });
      },
      export() {
        return canvas.toDataURL('image/png');
      },
      canUndo: () => current > 0,
      canRedo: () => current < history.length - 1,
      isBlank: () => history[current].blank,
      hasSketch
    };
  };
})();
