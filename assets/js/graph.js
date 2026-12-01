import { MODELS, RELATIONS, CONCEPTS } from './model-data.js';

const MODEL_POSITIONS = {
  softmax: [.12, .58], mlp: [.30, .71], cnn: [.48, .54],
  vit: [.78, .37], bert: [.57, .17], convnext: [.84, .75]
};
const CONCEPT_POSITIONS = {
  'c-linear': [.07, .22], 'c-nonlinear': [.29, .93], 'c-local': [.48, .91],
  'c-attention': [.77, .11], 'c-hierarchy': [.96, .92]
};
const modelById = Object.fromEntries(MODELS.map(model => [model.id, model]));

function rgba(hex, alpha) {
  let value = hex.replace('#', '').trim();
  if (value.length === 3) value = value.split('').map(part => part + part).join('');
  const number = Number.parseInt(value, 16);
  return `rgba(${(number >> 16) & 255}, ${(number >> 8) & 255}, ${number & 255}, ${alpha})`;
}

function mountGraph(canvas) {
  const full = canvas.dataset.graphMode === 'full';
  const context = canvas.getContext('2d');
  const models = MODELS.map(model => ({
    id: model.id, label: model.name, type: 'model', model,
    anchor: MODEL_POSITIONS[model.id], r: model.id === 'cnn' || model.id === 'vit' ? 12 : 10
  }));
  const concepts = full ? CONCEPTS.map(concept => ({
    id: concept.id, label: concept.label, type: 'concept',
    anchor: CONCEPT_POSITIONS[concept.id], r: 5.5
  })) : [];
  const nodes = [...models, ...concepts];
  const nodeMap = Object.fromEntries(nodes.map(node => [node.id, node]));
  const edges = [...RELATIONS.map(edge => ({ ...edge, type: 'relation' }))];
  if (full) CONCEPTS.forEach(concept => concept.connects.forEach(modelId => {
    edges.push({ from: modelId, to: concept.id, type: 'concept', short: 'shared design concept' });
  }));

  let width = 1, height = 1, dpr = 1, hovered = null, dragged = null, pointerStart = null;
  let moved = false, raf = 0, lastTime = 0;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resize(reset = false) {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(320, rect.width);
    height = Math.max(240, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reset) nodes.forEach(node => {
      node.x = node.anchor[0] * width;
      node.y = node.anchor[1] * height;
      node.vx = 0; node.vy = 0;
    });
    draw();
  }

  function findNode(x, y) {
    for (let i = nodes.length - 1; i >= 0; i--) {
      const node = nodes[i];
      if (Math.hypot(node.x - x, node.y - y) <= node.r + 13) return node;
    }
    return null;
  }

  function pointerPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function onPointerDown(event) {
    const point = pointerPoint(event);
    const hit = findNode(point.x, point.y);
    if (!hit) return;
    dragged = hit;
    moved = false;
    pointerStart = point;
    canvas.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event) {
    const point = pointerPoint(event);
    if (dragged) {
      if (Math.hypot(point.x - pointerStart.x, point.y - pointerStart.y) > 5) moved = true;
      dragged.x = Math.max(34, Math.min(width - 34, point.x));
      dragged.y = Math.max(38, Math.min(height - 34, point.y));
      dragged.vx = 0; dragged.vy = 0;
      draw();
    } else {
      hovered = findNode(point.x, point.y);
      canvas.style.cursor = hovered ? 'pointer' : 'grab';
      draw();
    }
  }

  function onPointerUp() {
    if (dragged && !moved && dragged.type === 'model') {
      window.location.href = `models/${dragged.id}.html`;
    }
    dragged = null; pointerStart = null;
  }

  function applyPhysics(delta) {
    if (reducedMotion) return;
    const strength = Math.min(delta / 16.67, 2);
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        const distance = Math.max(Math.hypot(dx, dy), 16);
        if (distance < 82) {
          const force = (82 - distance) * .0017 * strength;
          const fx = dx / distance * force, fy = dy / distance * force;
          if (a !== dragged) { a.vx -= fx; a.vy -= fy; }
          if (b !== dragged) { b.vx += fx; b.vy += fy; }
        }
      }
    }
    edges.forEach(edge => {
      const a = nodeMap[edge.from], b = nodeMap[edge.to];
      if (!a || !b) return;
      const dx = b.x - a.x, dy = b.y - a.y;
      const distance = Math.max(Math.hypot(dx, dy), 1);
      const target = edge.type === 'concept' ? 95 : 150;
      const force = (distance - target) * .00012 * strength;
      const fx = dx / distance * force, fy = dy / distance * force;
      if (a !== dragged) { a.vx += fx; a.vy += fy; }
      if (b !== dragged) { b.vx -= fx; b.vy -= fy; }
    });
    nodes.forEach(node => {
      if (node === dragged) return;
      const ax = node.anchor[0] * width, ay = node.anchor[1] * height;
      node.vx += (ax - node.x) * .00018 * strength;
      node.vy += (ay - node.y) * .00018 * strength;
      node.vx *= .91; node.vy *= .91;
      node.x = Math.max(27, Math.min(width - 27, node.x + node.vx * strength));
      node.y = Math.max(27, Math.min(height - 27, node.y + node.vy * strength));
    });
  }

  function draw() {
    const css = getComputedStyle(document.documentElement);
    const blue = css.getPropertyValue('--blue').trim() || '#93c5fd';
    const purple = css.getPropertyValue('--purple').trim() || '#c4b5fd';
    const ink = css.getPropertyValue('--ink').trim() || '#edf0f7';
    const muted = css.getPropertyValue('--muted').trim() || '#8b95a7';
    const surface = css.getPropertyValue('--surface').trim() || '#0e121b';
    context.clearRect(0, 0, width, height);
    context.save();
    context.lineWidth = 1;

    const neighborhood = new Set();
    if (hovered) {
      neighborhood.add(hovered.id);
      edges.forEach(edge => {
        if (edge.from === hovered.id) neighborhood.add(edge.to);
        if (edge.to === hovered.id) neighborhood.add(edge.from);
      });
    }

    edges.forEach(edge => {
      const a = nodeMap[edge.from], b = nodeMap[edge.to];
      if (!a || !b) return;
      const related = !hovered || edge.from === hovered.id || edge.to === hovered.id;
      const alpha = hovered ? (related ? .84 : .07) : (edge.type === 'concept' ? .22 : .34);
      context.beginPath();
      context.setLineDash(edge.type === 'concept' ? [3, 5] : []);
      context.moveTo(a.x, a.y); context.lineTo(b.x, b.y);
      context.strokeStyle = rgba(edge.type === 'concept' ? purple : blue, alpha);
      context.lineWidth = hovered && related ? 1.7 : 1;
      context.stroke();
      context.setLineDash([]);
      if (hovered && related && edge.short && full) {
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const label = edge.short;
        context.font = '9px "JetBrains Mono", monospace';
        const tw = context.measureText(label).width;
        context.fillStyle = surface;
        context.globalAlpha = .93;
        context.fillRect(mx - tw / 2 - 6, my - 10, tw + 12, 19);
        context.globalAlpha = 1;
        context.textAlign = 'center';
        context.fillStyle = purple;
        context.fillText(label, mx, my + 3);
      }
    });

    nodes.forEach(node => {
      const related = !hovered || neighborhood.has(node.id);
      const alpha = hovered && !related ? .19 : 1;
      if (node.type === 'model') {
        const gradient = context.createRadialGradient(node.x, node.y, 1, node.x, node.y, node.r * 3.1);
        gradient.addColorStop(0, rgba(blue, .28 * alpha));
        gradient.addColorStop(1, rgba(blue, 0));
        context.beginPath(); context.arc(node.x, node.y, node.r * 3.1, 0, Math.PI * 2);
        context.fillStyle = gradient; context.fill();
      }
      context.beginPath(); context.arc(node.x, node.y, node.r + (node === hovered ? 2 : 0), 0, Math.PI * 2);
      context.fillStyle = node.type === 'model' ? rgba(blue, .96 * alpha) : rgba(purple, .74 * alpha);
      context.fill();
      context.lineWidth = node === hovered ? 2 : 1;
      context.strokeStyle = rgba(ink, node.type === 'model' ? .7 * alpha : .3 * alpha);
      context.stroke();
      context.textAlign = 'center';
      context.font = node.type === 'model' ? '500 12px Inter, sans-serif' : '9px "JetBrains Mono", monospace';
      context.fillStyle = node.type === 'model' ? ink : muted;
      context.globalAlpha = alpha;
      context.fillText(node.label, node.x, node.y + node.r + (node.type === 'model' ? 17 : 14));
      context.globalAlpha = 1;
    });
    context.restore();
  }

  function tick(time = 0) {
    const delta = lastTime ? Math.min(32, time - lastTime) : 16.67;
    lastTime = time;
    applyPhysics(delta);
    draw();
    if (!reducedMotion && !document.hidden) raf = requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('pointerleave', () => { if (!dragged) { hovered = null; draw(); } });
  window.addEventListener('resize', () => resize(true), { passive: true });
  window.addEventListener('atlas:themechange', draw);
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(raf);
    if (!document.hidden && !reducedMotion) raf = requestAnimationFrame(tick);
    else draw();
  });
  resize(true);
  if (!reducedMotion) raf = requestAnimationFrame(tick);
}

document.querySelectorAll('[data-atlas-graph]').forEach(mountGraph);
