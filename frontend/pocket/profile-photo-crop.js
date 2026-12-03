async function readProfileImage(file) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function wireProfileCrop(canvas, input, image) {
  const size = canvas.width;
  const ctx = canvas.getContext("2d", { alpha: false });
  const scale = size / Math.min(image.naturalWidth, image.naturalHeight);
  const pointers = new Map();
  let zoom = 1, x = 0, y = 0;
  const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

  function draw() {
    const width = image.naturalWidth * scale * zoom;
    const height = image.naturalHeight * scale * zoom;
    x = clamp(x, (width - size) / 2);
    y = clamp(y, (height - size) / 2);
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(image, (size - width) / 2 + x, (size - height) / 2 + y, width, height);
  }

  function setZoom(value, focus = { x: 0, y: 0 }) {
    const next = Math.min(3, Math.max(1, value));
    x = focus.x + (x - focus.x) * next / zoom;
    y = focus.y + (y - focus.y) * next / zoom;
    zoom = next;
    input.value = String(next);
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * size / rect.width - size / 2,
      y: (event.clientY - rect.top) * size / rect.height - size / 2,
    };
  }

  function gesture() {
    const [a, b] = pointers.values();
    return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) }
      : { ...a, distance: 0 };
  }

  canvas.onpointerdown = (event) => {
    if (pointers.size >= 2) return;
    pointers.set(event.pointerId, point(event));
    canvas.setPointerCapture(event.pointerId);
  };
  canvas.onpointermove = (event) => {
    if (!pointers.has(event.pointerId)) return;
    const previous = gesture();
    pointers.set(event.pointerId, point(event));
    const current = gesture();
    if (previous.distance && current.distance) setZoom(zoom * current.distance / previous.distance, previous);
    x += current.x - previous.x;
    y += current.y - previous.y;
    draw();
  };
  canvas.onlostpointercapture = (event) => pointers.delete(event.pointerId);
  canvas.onkeydown = (event) => {
    const move = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[event.key];
    if (!move) return;
    event.preventDefault();
    x += move[0];
    y += move[1];
    draw();
  };
  input.oninput = () => {
    setZoom(input.valueAsNumber);
    draw();
  };
  draw();
  return () => {
    for (const quality of [0.8, 0.66, 0.52, 0.38, 0.25]) {
      const photo = canvas.toDataURL("image/jpeg", quality);
      if (photo.length <= 65559) return photo;
    }
    return "";
  };
}
