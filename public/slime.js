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
  let poke = null, pokeTimer;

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

  function drawElastic(blob, anchor, width, height, dx, dy) {
    const distance = Math.hypot(dx, dy);
    if (!blob.complete || !blob.naturalWidth) return;
    context.save();
    context.translate(anchor.x, anchor.y);
    if (distance < 3) {
      const squashed = pressed ? height * 0.78 : height;
      const expanded = pressed ? width * 1.11 : width;
      context.drawImage(blob, -expanded / 2, -squashed / 2, expanded, squashed);
    } else {
      context.rotate(Math.atan2(dy, dx));
      const start = -width * 0.47;
      const length = distance * 1.25 + width * 0.72;
      const thinning = limit(distance / width, 0.12, 0.82);
      const slices = 64;
      for (let i = 0; i < slices; i++) {
        const t = (i + 0.5) / slices;
        const sectionHeight = height * (1 - thinning * Math.sin(Math.PI * t));
        const x = start + length * i / slices;
        context.drawImage(blob, blob.naturalWidth * i / slices, 0, blob.naturalWidth / slices, blob.naturalHeight, x, -sectionHeight / 2, length / slices + 0.4, sectionHeight);
      }
    }
    context.restore();
  }

  function drawCracks(rect) {
    context.save();
    context.beginPath();
    context.rect(rect.x + rect.w * 0.07, rect.y + rect.h * 0.05, rect.w * 0.86, rect.h * 0.90);
    context.clip();
    for (const crack of cracks) {
      for (const [index, path] of crack.paths.entries()) {
        context.beginPath();
        context.moveTo(rect.x + path[0].x * rect.w, rect.y + path[0].y * rect.h);
        for (const point of path.slice(1)) context.lineTo(rect.x + point.x * rect.w, rect.y + point.y * rect.h);
        context.lineJoin = "miter";
        const width = Math.max(2.5, rect.w * (index < 2 ? 0.021 : 0.011));
        context.lineWidth = width + 2;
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
    const radius = Math.max(12, Math.min(width, height) * 0.088);
    const dimple = context.createRadialGradient(x, y, 0, x, y, radius);
    dimple.addColorStop(0, "#58396075");
    dimple.addColorStop(0.48, "#65476d45");
    dimple.addColorStop(0.78, "#fff4ff65");
    dimple.addColorStop(1, "#fff4ff00");
    context.save();
    context.globalCompositeOperation = "source-atop";
    context.fillStyle = dimple;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    context.restore();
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
      drawCracks(rect);
      return;
    }
    const size = fitImage(image, width * 0.63, height * 0.82);
    const rect = { x: (width - size.w) / 2, y: height * 0.93 - size.h, ...size };
    const anchor = { x: width / 2, y: removed ? height * 0.5 : rect.y + rect.h * 0.32 };
    const blobWidth = removed ? Math.min(width * 0.57, height * 1.08) : rect.w * 0.93;
    const blobHeight = removed ? Math.min(width * 0.32, height * 0.47) : rect.h * 0.43;
    layout = { rect, width, height, anchor, blobWidth, blobHeight };
    const blob = imageFor("milk-cookies-blob");
    const dx = stretch.x * width, dy = stretch.y * height;
    if (removed && blob.complete && blob.naturalWidth) {
      drawElastic(blob, anchor, blobWidth, blobHeight, dx, dy);
    } else if (pressed && blob.complete && blob.naturalWidth) {
      shadow(width / 2, rect.y + rect.h, rect.w * 1.10, rect.h * 0.14);
      const rim = 0.49;
      context.drawImage(image, 0, image.naturalHeight * rim, image.naturalWidth, image.naturalHeight * (1 - rim), rect.x, rect.y + rect.h * rim, rect.w, rect.h * (1 - rim));
      drawElastic(blob, anchor, blobWidth, blobHeight, dx, dy);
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
    const { rect, anchor, width, height, blobWidth, blobHeight } = layout;
    if (product.slime === "crackle") return point.x >= rect.x + rect.w * 0.05 && point.x <= rect.x + rect.w * 0.95 && point.y >= rect.y + rect.h * 0.03 && point.y <= rect.y + rect.h * 0.97;
    const dx = stretch.x * width, dy = stretch.y * height;
    const along = limit(((point.x - anchor.x) * dx + (point.y - anchor.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const x = anchor.x + dx * along, y = anchor.y + dy * along;
    return Math.hypot((point.x - x) / (blobWidth * 0.59), (point.y - y) / (blobHeight * 0.72)) <= 1;
  }

  function addCrack(point) {
    const { rect } = layout;
    const origin = { x: limit((point.x - rect.x) / rect.w, 0.09, 0.91), y: limit((point.y - rect.y) / rect.h, 0.07, 0.93) };
    const angle = Math.random() * Math.PI;
    function fracture(direction, reach) {
      const dx = Math.cos(direction) / rect.w, dy = Math.sin(direction) / rect.h;
      const edgeX = dx > 0 ? (0.93 - origin.x) / dx : (0.07 - origin.x) / dx;
      const edgeY = dy > 0 ? (0.95 - origin.y) / dy : (0.05 - origin.y) / dy;
      const distance = Math.min(Math.abs(edgeX), Math.abs(edgeY)) * reach;
      const path = [origin];
      for (let i = 1; i <= 7; i++) {
        const progress = i / 7;
        const jagged = i === 7 ? 0 : (Math.random() - 0.5) * 14;
        path.push({ x: origin.x + dx * distance * progress - Math.sin(direction) * jagged / rect.w, y: origin.y + dy * distance * progress + Math.cos(direction) * jagged / rect.h });
      }
      return path;
    }
    cracks.push({ paths: [fracture(angle, 1), fracture(angle + Math.PI, 1), fracture(angle + 1.0, 0.6), fracture(angle - 1.2, 0.72)] });
    if (cracks.length > 16) cracks.shift();
  }

  function sound(duration, interval) {
    const now = performance.now();
    if (now - lastSound < interval) return;
    lastSound = now;
    audio.slime(product.slime, duration);
  }

  function finish(event) {
    if (!pointer || pointer.id !== event.pointerId) return;
    if (pointer.moved) { audio.stopSlime(); poke = null; }
    else if (poke) pokeTimer = setTimeout(() => { poke = null; draw(); }, 220);
    pointer = null;
    pressed = false;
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
    clearTimeout(pokeTimer);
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
    pointer = { id: event.pointerId, start: point, last: point, stretch: { ...stretch }, moved: false };
    pressed = true;
    clearTimeout(pokeTimer);
    lastSound = -Infinity;
    if (product.slime === "crackle") addCrack(point);
    else poke = { x: point.x / layout.width, y: point.y / layout.height };
    sound(product.slime === "crackle" ? 0.75 : 0.68, 0);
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
      stretch = { x: limit(pointer.stretch.x + dx / width * 1.3, -0.48, 0.48), y: limit(pointer.stretch.y + dy / height * 1.3, -0.45, 0.45) };
      sound(0.9, 710);
    } else if (hitsSlime(point) && Math.hypot(point.x - pointer.last.x, point.y - pointer.last.y) > 48) {
      addCrack(point);
      pointer.last = point;
      sound(0.62, 500);
    }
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
      instructions.textContent = product.slime === "stretch" ? "Click or tap to poke. Drag to remove the jar and stretch the slime." : "Press or drag across the crunchy surface to create large cracks.";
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
