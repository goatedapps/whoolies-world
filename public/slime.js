const limit = (value, min, max) => Math.max(min, Math.min(max, value));

function fitImage(image, width, height) {
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  return { w: image.naturalWidth * scale, h: image.naturalHeight * scale };
}

export function createSlimeStudio(canvas, title, instructions, resetButton, audio) {
  const context = canvas.getContext("2d");
  const images = new Map();
  let product = null, pointer = null, layout = null, pressed = false;
  let stretch = { x: 0, y: 0 }, cracks = [], lastSound = -Infinity;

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
    if (distance < 3 && !pressed) return;
    if (!blob.complete || !blob.naturalWidth) return;
    context.save();
    context.translate(anchor.x, anchor.y);
    if (distance < 3) {
      const squashed = height * 0.66;
      context.drawImage(blob, -width * 0.58, -squashed / 2, width * 1.16, squashed);
    } else {
      context.rotate(Math.atan2(dy, dx));
      const start = -width * 0.47;
      const length = distance + width * 0.72;
      const thinning = limit(distance / width, 0.12, 0.75);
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
      const x = rect.x + crack.x * rect.w, y = rect.y + crack.y * rect.h;
      const radius = Math.min(rect.w, rect.h) * crack.radius;
      for (const path of crack.paths) {
        context.beginPath();
        context.moveTo(x, y);
        for (const point of path) context.lineTo(x + point.x * radius, y + point.y * radius);
        context.lineWidth = 1.6;
        context.strokeStyle = "#6747579c";
        context.stroke();
        context.lineWidth = 0.7;
        context.strokeStyle = "#fff3f1e6";
        context.stroke();
      }
      context.beginPath();
      context.ellipse(x, y, radius * 0.15, radius * 0.11, 0.6, 0, Math.PI * 2);
      context.fillStyle = "#fff8f1a8";
      context.fill();
    }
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
    const anchor = { x: width / 2, y: rect.y + rect.h * 0.32 };
    const blobWidth = rect.w * 0.93, blobHeight = rect.h * 0.43;
    layout = { rect, width, height, anchor, blobWidth, blobHeight };
    shadow(width / 2, rect.y + rect.h, rect.w * 1.10, rect.h * 0.14);
    const blob = imageFor("milk-cookies-blob");
    const dx = stretch.x * width, dy = stretch.y * height;
    if ((pressed || Math.hypot(dx, dy) >= 3) && blob.complete && blob.naturalWidth) {
      const rim = 0.49;
      context.drawImage(image, 0, image.naturalHeight * rim, image.naturalWidth, image.naturalHeight * (1 - rim), rect.x, rect.y + rect.h * rim, rect.w, rect.h * (1 - rim));
      drawElastic(blob, anchor, blobWidth, blobHeight, dx, dy);
    } else context.drawImage(image, rect.x, rect.y, rect.w, rect.h);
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
    const paths = Array.from({ length: 4 + Math.floor(Math.random() * 3) }, (_, i) => {
      const angle = i * Math.PI / 3 + Math.random() * 0.8;
      return [0.35, 0.65, 1].map((length, index) => {
        const turn = angle + (index - 1) * (Math.random() - 0.5) * 0.6;
        return { x: Math.cos(turn) * length, y: Math.sin(turn) * length };
      });
    });
    cracks.push({ x: (point.x - rect.x) / rect.w, y: (point.y - rect.y) / rect.h, radius: 0.075 + Math.random() * 0.075, paths });
    if (cracks.length > 120) cracks.shift();
  }

  function sound(duration, interval) {
    const now = performance.now();
    if (now - lastSound < interval) return;
    lastSound = now;
    audio.slime(product.slime, duration);
  }

  function finish(event) {
    if (!pointer || pointer.id !== event.pointerId) return;
    if (pointer.moved) audio.stopSlime();
    pointer = null;
    pressed = false;
    draw();
  }

  function reset() {
    if (pointer && canvas.hasPointerCapture(pointer.id)) canvas.releasePointerCapture(pointer.id);
    pointer = null;
    pressed = false;
    stretch = { x: 0, y: 0 };
    cracks = [];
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
    lastSound = -Infinity;
    if (product.slime === "crackle") addCrack(point);
    sound(product.slime === "crackle" ? 0.36 : 0.28, 0);
    draw();
  });
  canvas.addEventListener("pointermove", event => {
    if (!pointer || pointer.id !== event.pointerId || !layout) return;
    const point = position(event);
    const dx = point.x - pointer.start.x, dy = point.y - pointer.start.y;
    if (Math.hypot(dx, dy) < 5 && !pointer.moved) return;
    pointer.moved = true;
    if (product.slime === "stretch") {
      const { width, height, anchor, blobHeight } = layout;
      const endX = limit(anchor.x + pointer.stretch.x * width + dx, 15, width - 15);
      const endY = limit(anchor.y + pointer.stretch.y * height + dy, blobHeight * 0.18, height - blobHeight * 0.18);
      stretch = { x: (endX - anchor.x) / width, y: (endY - anchor.y) / height };
      sound(0.42, 300);
    } else if (hitsSlime(point) && Math.hypot(point.x - pointer.last.x, point.y - pointer.last.y) > 19) {
      addCrack(point);
      pointer.last = point;
      sound(0.32, 210);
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
      instructions.textContent = product.slime === "stretch" ? "Press to squish. Drag the slime out of the jar to stretch it." : "Press or drag across the crunchy surface to crack it.";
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
