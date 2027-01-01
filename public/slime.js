const limit = (value, min, max) => Math.max(min, Math.min(max, value));

function fitImage(image, width, height) {
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  return { w: image.naturalWidth * scale, h: image.naturalHeight * scale };
}

export function createSlimeStudio(canvas, title, instructions, resetButton, audio) {
  const context = canvas.getContext("2d");
  const images = new Map();
  let product = null, pointer = null, layout = null, pressed = false, removed = false;
  let stretch = { x: 0, y: 0 }, cracks = [], lastSound = -Infinity;
  let poke = null, pokeFrame, mix = 0, waxBroken = false, softTouches = 0;
  let mixedCanvas, rawPixels, mixedPixels, mixedLevel = -1;

  function imageFor(asset) {
    if (!images.has(asset)) {
      const image = new Image();
      image.onload = draw;
      image.src = `./squishies/${asset}.png`;
      images.set(asset, image);
    }
    return images.get(asset);
  }

  function shadow(x, y, w, h) {
    context.save();
    context.translate(x, y);
    context.scale(w / 2, h / 2);
    const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, "#6e486b36");
    gradient.addColorStop(1, "#6e486b00");
    context.fillStyle = gradient;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
  }

  function mixedBlob(blob) {
    const level = Math.round(mix * 20);
    if (!level) return blob;
    if (!mixedCanvas) {
      mixedCanvas = document.createElement("canvas");
      mixedCanvas.width = Math.min(640, blob.naturalWidth);
      mixedCanvas.height = Math.round(mixedCanvas.width * blob.naturalHeight / blob.naturalWidth);
      const paint = mixedCanvas.getContext("2d", { willReadFrequently: true });
      paint.drawImage(blob, 0, 0, mixedCanvas.width, mixedCanvas.height);
      rawPixels = paint.getImageData(0, 0, mixedCanvas.width, mixedCanvas.height);
      mixedPixels = paint.createImageData(mixedCanvas.width, mixedCanvas.height);
    }
    if (mixedLevel !== level) {
      const amount = level / 20 * 0.92;
      for (let i = 0; i < rawPixels.data.length; i += 4) {
        const red = rawPixels.data[i], green = rawPixels.data[i + 1], blue = rawPixels.data[i + 2];
        const light = red * 0.2126 + green * 0.7152 + blue * 0.0722;
        mixedPixels.data[i] = red * (1 - amount) + (light + 12) * amount;
        mixedPixels.data[i + 1] = green * (1 - amount) + (light - 7) * amount;
        mixedPixels.data[i + 2] = blue * (1 - amount) + (light + 30) * amount;
        mixedPixels.data[i + 3] = rawPixels.data[i + 3];
      }
      mixedCanvas.getContext("2d").putImageData(mixedPixels, 0, 0);
      mixedLevel = level;
    }
    return mixedCanvas;
  }

  function elasticShape(anchor, width, height, dx, dy, stageWidth, stageHeight) {
    const distance = Math.hypot(dx, dy);
    const angle = distance < 3 ? 0 : Math.atan2(dy, dx);
    const cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle));
    const thickness = height * (pressed ? 0.78 : 1) * (1 - Math.min(0.28, distance / width * 0.22));
    const maxWidth = (2 * Math.min(anchor.x, stageWidth - anchor.x) - 10 - thickness * sin) / Math.max(0.001, cos);
    const maxHeight = (2 * Math.min(anchor.y, stageHeight - anchor.y) - 10 - thickness * cos) / Math.max(0.001, sin);
    const length = Math.min(width + distance * 1.8, Math.max(width * 0.45, Math.min(maxWidth, maxHeight)));
    return { angle, distance, thickness, length, thinning: limit(distance / width, 0, 0.76) };
  }

  function drawElastic(blob, anchor, shape) {
    if (!blob.complete || !blob.naturalWidth) return;
    const texture = mixedBlob(blob);
    const sourceWidth = texture.naturalWidth || texture.width, sourceHeight = texture.naturalHeight || texture.height;
    const { angle, distance, thickness, length, thinning } = shape;
    context.save();
    context.translate(anchor.x, anchor.y);
    context.rotate(angle);
    if (distance < 3) {
      context.drawImage(texture, -length / 2, -thickness / 2, length, thickness);
    } else {
      const slices = 64;
      for (let i = 0; i < slices; i++) {
        const t = (i + 0.5) / slices;
        const sectionHeight = thickness * (1 - thinning * Math.sin(Math.PI * t));
        const x = -length / 2 + length * i / slices;
        context.drawImage(texture, sourceWidth * i / slices, 0, sourceWidth / slices, sourceHeight, x, -sectionHeight / 2, length / slices + 0.4, sectionHeight);
      }
    }
    context.restore();
  }

  function drawCracks(rect) {
    context.save();
    context.beginPath();
    context.rect(rect.x + rect.w * 0.07, rect.y + rect.h * 0.05, rect.w * 0.86, rect.h * 0.90);
    context.clip();
    if (waxBroken) context.globalAlpha = Math.max(0, 0.25 - softTouches * 0.05);
    for (const crack of cracks) {
      for (const [index, path] of crack.paths.entries()) {
        context.beginPath();
        context.moveTo(rect.x + path[0].x * rect.w, rect.y + path[0].y * rect.h);
        for (const point of path.slice(1)) context.lineTo(rect.x + point.x * rect.w, rect.y + point.y * rect.h);
        context.lineJoin = "miter";
        const width = Math.max(1.1, rect.w * (index < 2 ? 0.007 : 0.004));
        context.lineWidth = width + 1.3;
        context.strokeStyle = "#fff1ece7";
        context.stroke();
        context.lineWidth = width;
        context.strokeStyle = "#5a374cb5";
        context.stroke();
      }
    }
    context.restore();
  }

  function drawPoke(width, height) {
    if (!poke) return;
    const x = poke.x * width, y = poke.y * height;
    const radius = Math.max(12, Math.min(width, height) * 0.105);
    const dimple = context.createRadialGradient(x, y, 0, x, y, radius);
    dimple.addColorStop(0, "#58396075");
    dimple.addColorStop(0.48, "#65476d45");
    dimple.addColorStop(0.78, "#fff4ff65");
    dimple.addColorStop(1, "#fff4ff00");
    context.save();
    context.globalAlpha = poke.depth;
    context.globalCompositeOperation = "source-atop";
    context.fillStyle = dimple;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    context.restore();
  }

  function drawWaxIndentation(image, rect, width, height) {
    if (!poke) return;
    const x = poke.x * width, y = poke.y * height;
    const radius = rect.w * 0.23;
    for (let ring = 7; ring >= 1; ring--) {
      const fraction = ring / 7;
      const depth = (1 - fraction + 0.18) * poke.depth;
      context.save();
      context.beginPath();
      context.rect(rect.x + rect.w * 0.07, rect.y + rect.h * 0.05, rect.w * 0.86, rect.h * 0.90);
      context.clip();
      context.beginPath();
      context.ellipse(x, y, radius * fraction, radius * fraction * 0.84, 0, 0, Math.PI * 2);
      context.clip();
      context.translate(x, y + depth * radius * 0.22);
      context.scale(1 + depth * 0.20, 1 - depth * 0.32);
      context.drawImage(image, rect.x - x, rect.y - y, rect.w, rect.h);
      context.restore();
    }
  }

  function draw() {
    if (!product || !context) return;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const pixelRatio = Math.min(devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * pixelRatio), pixelHeight = Math.round(height * pixelRatio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);
    const image = imageFor(product.asset);
    if (!image.complete || !image.naturalWidth) return;
    if (product.slime === "crackle") {
      const size = fitImage(image, width * 0.90, height * 0.90);
      const rect = { x: (width - size.w) / 2, y: (height - size.h) / 2, ...size };
      layout = { rect, width, height };
      shadow(width / 2, rect.y + rect.h * 0.96, rect.w * 1.08, rect.h * 0.13);
      context.drawImage(image, rect.x, rect.y, rect.w, rect.h);
      drawWaxIndentation(image, rect, width, height);
      drawCracks(rect);
      drawPoke(width, height);
      return;
    }
    const size = fitImage(image, width * 0.63, height * 0.82);
    const rect = { x: (width - size.w) / 2, y: height * 0.93 - size.h, ...size };
    const anchor = { x: width / 2, y: removed ? height * 0.5 : rect.y + rect.h * 0.32 };
    const blobWidth = removed ? Math.min(width * 0.57, height * 1.08) : rect.w * 0.93;
    const blobHeight = removed ? Math.min(width * 0.32, height * 0.47) : rect.h * 0.43;
    const blob = imageFor("milk-cookies-blob");
    const dx = stretch.x * width, dy = stretch.y * height;
    const shape = elasticShape(anchor, blobWidth, blobHeight, dx, dy, width, height);
    layout = { rect, width, height, anchor, shape };
    if (removed && blob.complete && blob.naturalWidth) {
      drawElastic(blob, anchor, shape);
    } else if (pressed && blob.complete && blob.naturalWidth) {
      shadow(width / 2, rect.y + rect.h, rect.w * 1.10, rect.h * 0.14);
      const rim = 0.49;
      context.drawImage(image, 0, image.naturalHeight * rim, image.naturalWidth, image.naturalHeight * (1 - rim), rect.x, rect.y + rect.h * rim, rect.w, rect.h * (1 - rim));
      drawElastic(blob, anchor, shape);
    } else {
      shadow(width / 2, rect.y + rect.h, rect.w * 1.10, rect.h * 0.14);
      context.drawImage(image, rect.x, rect.y, rect.w, rect.h);
    }
    drawPoke(width, height);
  }

  function position(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function hitsSlime(point) {
    if (!layout) return false;
    const { rect, anchor, shape } = layout;
    if (product.slime === "crackle") return point.x >= rect.x + rect.w * 0.05 && point.x <= rect.x + rect.w * 0.95 && point.y >= rect.y + rect.h * 0.03 && point.y <= rect.y + rect.h * 0.97;
    const dx = point.x - anchor.x, dy = point.y - anchor.y;
    const x = dx * Math.cos(shape.angle) + dy * Math.sin(shape.angle);
    const y = -dx * Math.sin(shape.angle) + dy * Math.cos(shape.angle);
    return Math.hypot(x / (shape.length * 0.58), y / (shape.thickness * 0.75)) <= 1;
  }

  function addCrack(point) {
    const { rect } = layout;
    const origin = { x: limit((point.x - rect.x) / rect.w, 0.09, 0.91), y: limit((point.y - rect.y) / rect.h, 0.07, 0.93) };
    const angle = Math.random() * Math.PI;
    function fracture(direction, reach) {
      const dx = Math.cos(direction) / rect.w, dy = Math.sin(direction) / rect.h;
      const edgeX = dx > 0 ? (0.93 - origin.x) / dx : (0.07 - origin.x) / dx;
      const edgeY = dy > 0 ? (0.95 - origin.y) / dy : (0.05 - origin.y) / dy;
      const distance = Math.min(Math.abs(edgeX), Math.abs(edgeY), rect.w * (0.18 + Math.random() * 0.06)) * reach;
      const path = [origin];
      for (let i = 1; i <= 7; i++) {
        const progress = i / 7;
        const jagged = i === 7 ? 0 : (Math.random() - 0.5) * rect.w * 0.023;
        path.push({ x: origin.x + dx * distance * progress - Math.sin(direction) * jagged / rect.w, y: origin.y + dy * distance * progress + Math.cos(direction) * jagged / rect.h });
      }
      return path;
    }
    cracks.push({ paths: [fracture(angle, 1), fracture(angle + Math.PI, 1), fracture(angle + 1.0, 0.53)] });
    if (cracks.length >= 12) {
      waxBroken = true;
      instructions.textContent = "Wax broken! Poke and squish the soft slime.";
    }
  }

  function sound(duration, interval, kind = product.slime) {
    const now = performance.now();
    if (now - lastSound < interval) return;
    lastSound = now;
    audio.slime(kind, duration);
  }

  function setPoke(point) {
    cancelAnimationFrame(pokeFrame);
    poke = { x: point.x / layout.width, y: point.y / layout.height, depth: 1 };
  }

  function relaxPoke() {
    if (!poke) return;
    const started = performance.now();
    function rebound(now) {
      if (!poke) return;
      poke.depth = Math.max(0, 1 - (now - started) / 290);
      if (poke.depth > 0) pokeFrame = requestAnimationFrame(rebound);
      else poke = null;
      draw();
    }
    pokeFrame = requestAnimationFrame(rebound);
  }

  function finish(event) {
    if (!pointer || pointer.id !== event.pointerId) return;
    if (pointer.moved) audio.stopSlime();
    pointer = null;
    pressed = false;
    relaxPoke();
    draw();
  }

  function reset() {
    if (pointer && canvas.hasPointerCapture(pointer.id)) canvas.releasePointerCapture(pointer.id);
    pointer = null;
    pressed = false;
    removed = false;
    stretch = { x: 0, y: 0 };
    cracks = [];
    poke = null;
    cancelAnimationFrame(pokeFrame);
    mix = 0;
    waxBroken = false;
    softTouches = 0;
    if (product) instructions.textContent = product.slime === "stretch" ? "Poke, pull in any direction, and mix the pastel colours." : "Press or drag to crack and squish the wax, then play with the soft slime.";
    lastSound = -Infinity;
    audio.stopSlime();
    draw();
  }

  canvas.addEventListener("pointerdown", event => {
    if (!product || pointer || event.button !== 0) return;
    const point = position(event);
    if (!hitsSlime(point)) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    pointer = { id: event.pointerId, start: point, last: point, lastCrack: point, moved: false };
    pressed = true;
    setPoke(point);
    lastSound = -Infinity;
    if (product.slime === "crackle" && !waxBroken) {
      addCrack(point);
      sound(0.75, 0, "crackle");
    } else {
      if (product.slime === "stretch") mix = Math.min(1, mix + 0.016);
      else softTouches++;
      sound(0.68, 0, "stretch");
    }
    draw();
  });
  canvas.addEventListener("pointermove", event => {
    if (!pointer || pointer.id !== event.pointerId || !layout) return;
    const point = position(event);
    const dx = point.x - pointer.start.x, dy = point.y - pointer.start.y;
    if (Math.hypot(dx, dy) < 5 && !pointer.moved) return;
    pointer.moved = true;
    if (product.slime === "stretch") {
      const { width, height } = layout;
      removed = true;
      poke = null;
      const travel = Math.hypot(point.x - pointer.last.x, point.y - pointer.last.y);
      mix = Math.min(1, mix + travel / (Math.max(width, height) * 6));
      stretch = { x: limit(dx / width * 1.6, -0.58, 0.58), y: limit(dy / height * 1.6, -0.58, 0.58) };
      sound(0.9, 710);
    } else if (hitsSlime(point)) {
      setPoke(point);
      if (Math.hypot(point.x - pointer.lastCrack.x, point.y - pointer.lastCrack.y) > 36) {
        if (waxBroken) { softTouches++; sound(0.68, 500, "stretch"); }
        else { addCrack(point); sound(0.62, 500, "crackle"); }
        pointer.lastCrack = point;
      }
    }
    pointer.last = point;
    draw();
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(event, finish);
  resetButton.addEventListener("click", reset);
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(draw).observe(canvas);
  else window.addEventListener("resize", draw);

  return {
    open(nextProduct) {
      product = nextProduct;
      title.textContent = product.name;
      layout = null;
      reset();
      imageFor(product.asset);
      if (product.slime === "stretch") imageFor("milk-cookies-blob");
      draw();
    },
    close() {
      if (!product) return;
      product = null;
      layout = null;
      reset();
    },
  };
}
