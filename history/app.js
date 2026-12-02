'use strict';

const timeline = document.getElementById('timeline');
const beforeSelect = document.getElementById('before-select');
const afterSelect = document.getElementById('after-select');
const stage = document.getElementById('stage');
const range = document.getElementById('comparison-range');
const status = document.getElementById('status');
const dateFormat = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
let scenes = [];

function displayDate(date) {
  return dateFormat.format(new Date(`${date}T00:00:00Z`));
}

function renderComparison() {
  const before = scenes[Number(beforeSelect.value)];
  const after = scenes[Number(afterSelect.value)];
  for (const [side, scene] of [['before', before], ['after', after]]) {
    const image = document.getElementById(`${side}-image`);
    image.src = scene.image;
    image.alt = `${displayDate(scene.date)} — ${scene.title}, görsel rekonstrüksiyon`;
    document.getElementById(`${side}-title`).textContent = scene.title;
    const commit = document.getElementById(`${side}-commit`);
    commit.textContent = `${displayDate(scene.date)} · ${scene.commit.slice(0, 7)}`;
    commit.href = `https://github.com/parzidev/parzi/commit/${scene.commit}`;
  }
  for (const button of timeline.querySelectorAll('button')) {
    button.setAttribute('aria-current', String(button.dataset.index === afterSelect.value));
  }
  status.textContent = '';
}

range.addEventListener('input', () => {
  stage.style.setProperty('--split', `${range.value}%`);
  range.setAttribute('aria-valuetext', `Sol yüzde ${range.value}, sağ yüzde ${100 - Number(range.value)}`);
});
beforeSelect.addEventListener('change', renderComparison);
afterSelect.addEventListener('change', renderComparison);
for (const side of ['before', 'after']) {
  document.getElementById(`${side}-image`).addEventListener('error', () => {
    status.textContent = 'Görsel yüklenemedi.';
  });
}

async function initialize() {
  try {
    const response = await fetch('scenes.json');
    if (!response.ok) throw new Error('manifest');
    const data = await response.json();
    if (!Array.isArray(data) || data.length < 2 || data.some(scene =>
      !/^\d{4}-\d{2}-\d{2}$/.test(scene.date) || Number.isNaN(Date.parse(`${scene.date}T00:00:00Z`)) ||
      !/^[a-f0-9]{7,40}$/.test(scene.commit) || typeof scene.title !== 'string' ||
      typeof scene.image !== 'string' || !/^(?!\/)(?!.*(?:\.\.|:|\\)).+\.png$/i.test(scene.image)
    )) throw new Error('manifest');
    scenes = data.slice().sort((a, b) => a.date.localeCompare(b.date));
    scenes.forEach((scene, index) => {
      const label = `${displayDate(scene.date)} — ${scene.title}`;
      beforeSelect.add(new Option(label, String(index)));
      afterSelect.add(new Option(label, String(index)));
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.index = String(index);
      const date = document.createElement('span');
      date.className = 'timeline-date';
      date.textContent = displayDate(scene.date);
      const title = document.createElement('span');
      title.className = 'timeline-title';
      title.textContent = scene.title;
      button.append(date, title);
      button.addEventListener('click', () => {
        afterSelect.value = String(index);
        beforeSelect.value = String(index === 0 ? scenes.length - 1 : index - 1);
        renderComparison();
      });
      timeline.append(button);
    });
    beforeSelect.value = '0';
    afterSelect.value = String(scenes.length - 1);
    renderComparison();
    stage.hidden = false;
    document.getElementById('captions').hidden = false;
  } catch {
    status.textContent = 'Site geçmişi yüklenemedi.';
  }
}

initialize();
