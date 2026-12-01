import { MODELS, RELATIONS } from './model-data.js';
const list = document.querySelector('#graph-accessible-models');
if (list) list.innerHTML = MODELS.map(model => `
  <a class="resource-link" href="models/${model.id}.html">
    <span><strong>${model.name}</strong><span>${model.fullName}</span></span><em>↗</em>
  </a>`).join('');
const relations = document.querySelector('#relationship-list');
if (relations) relations.innerHTML = RELATIONS.map(relation => {
  const from = MODELS.find(model => model.id === relation.from);
  const to = MODELS.find(model => model.id === relation.to);
  return `<div class="relationship-item"><strong>${from.name} → ${to.name}</strong><span>${relation.label}</span></div>`;
}).join('');
