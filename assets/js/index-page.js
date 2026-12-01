import { MODELS } from './model-data.js';

const core = MODELS.filter(model => model.group === 'core');
const extras = MODELS.filter(model => model.group === 'extra');

function card(model) {
  return `
    <a class="model-card" href="models/${model.id}.html" aria-label="Read ${model.fullName} notes">
      <div class="card-meta"><span>${model.index}</span><span class="pill">${model.domain}</span></div>
      <div class="card-motif">${model.svgMotif}</div>
      <h3 class="card-title">${model.name}</h3>
      <p class="card-description">${model.essence}</p>
      <div class="card-footer"><span>Open field notes</span><span>↗</span></div>
    </a>`;
}

document.querySelector('#core-models').innerHTML = core.map(card).join('');
document.querySelector('#extra-models').innerHTML = extras.map(card).join('');

const accessibleLinks = document.querySelector('#graph-model-links');
if (accessibleLinks) accessibleLinks.innerHTML = MODELS.map(model =>
  `<a href="models/${model.id}.html">${model.index} · ${model.name}</a>`
).join('');
