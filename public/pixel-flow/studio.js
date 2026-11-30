const { concepts, coverage, archiveCount } = window.IDEATION_CATALOG;
const $ = id => document.getElementById(id);
const byId = new Map(concepts.map(concept => [concept.id, concept]));
const slots = [['start', '0:00'], ['middle', '0:10']];
const drafts = new Map();
const frames = new Map();
const frameUrls = new Map();
for (const record of window.IDEATION_FRAMES || []) {
  frames.set(record.id, record);
  for (const [key] of slots) frameUrls.set(`${record.id}:${key}`, record[key].url);
}
const monthFormat = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const monthName = month => monthFormat.format(new Date(`${month}-01T00:00:00Z`));
const editedDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'short', timeStyle: 'short' });
const formatTime = time => {
  const tenths = Math.round(time * 10);
  return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`;
};
const game = 'pixel-flow';
const canEdit = window.StudioStore.editor;
const dialog = $('concept-dialog');
const editor = $('composer');
let draft = newDraft();
let activeOutput = 'draft';
let draftTimer;
let activeVideoUrl;
let generatedUrl;
let dialogVersion = 0;

function element(tag, { text, className, ...attributes } = {}, children = []) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

function button(label, handler, className = 'text-button', attributes = {}) {
  const node = element('button', { type: 'button', className, text: label, ...attributes });
  node.addEventListener('click', handler);
  return node;
}

function link(label, href, className) {
  return element('a', { text: label, href, className, target: '_blank', rel: 'noopener noreferrer' });
}

function setStatus(message, isError = false, node = $('studio-status')) {
  node.textContent = message;
  node.classList.toggle('error', isError);
}

function readStore(name) {
  return window.StudioStore.read(game, name);
}

function writeStore(name, value) {
  return window.StudioStore.write(game, name, value);
}

function updateFrames(value) {
  for (const [key] of slots) {
    const mapKey = `${value.id}:${key}`;
    if (frameUrls.get(mapKey)?.startsWith('blob:')) URL.revokeObjectURL(frameUrls.get(mapKey));
    frameUrls.delete(mapKey);
    if (value[key]) frameUrls.set(mapKey, value[key].blob ? URL.createObjectURL(value[key].blob) : value[key].url);
  }
  frames.set(value.id, value);
}

async function saveFrames(id, newFrames) {
  const record = await writeStore('frames', { ...newFrames, id });
  updateFrames({ ...frames.get(id), ...record });
  renderLibrary();
  renderReference();
}

function options(id, items, placeholder) {
  const select = $(id);
  if (placeholder) select.append(new Option(placeholder, ''));
  for (const [key, label] of items) select.append(new Option(label, key));
}

const optionPairs = data => Object.entries(data).map(([key, value]) => [key, value.label]);
options('filter-format', optionPairs(formats), 'All Formats');
options('filter-mechanic', optionPairs(mechanics), 'All Mechanics');
options('filter-month', [...new Set(concepts.map(item => item.month))].sort().reverse().map(month => [month, monthName(month)]), 'All Months');
options('draft-format', optionPairs(formats));
options('draft-mechanic', optionPairs(mechanics));
options('image-type', optionPairs(imageTypes));

function normalize(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const searchIndex = new Map(concepts.map(concept => [concept.id,
  normalize(`${concept.id} ${concept.title} ${formats[concept.format].label} ${mechanics[concept.mechanic].label} ${concept.text}`)]));

function frameCount(id) {
  return slots.filter(([key]) => frameUrls.has(`${id}:${key}`)).length;
}

function schema(concept) {
  const item = mechanics[concept.mechanic];
  const colors = ['#8dae9a', '#e69378', '#dc9f65', '#8ea6c7', '#a29ac0', '#b3c684'];
  const dots = Array.from({ length: 24 }, (_, index) => {
    const marked = item.marks.includes(index);
    const color = marked ? '#507768' : colors[(index * 7 + Math.floor(index / 8) + Number(concept.id.slice(-1))) % colors.length];
    return element('i', { className: marked ? 'marked' : '', style: `--dot:${color}` });
  });
  return element('span', { className: 'schema', style: `--schema-bg:${item.bg};--dot-radius:${item.radius || '50%'}` }, [
    element('span', { className: 'schema-board', 'aria-hidden': 'true' }, dots),
    element('small', { text: concept.deliveryFrameStatus === 'delivery_not_found' ? 'No delivery video found' : 'Mechanic Diagram' }),
  ]);
}

function validLink(value) {
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : ''; }
  catch { return ''; }
}

function productionBadge(status) {
  const label = status === 'not-produced' ? '◷ Not Yet Produced' : status === 'in-production' ? '◷ In Production' : status === 'awaiting-delivery' ? '◷ Awaiting Delivery' : '';
  return label ? element('span', { className: `production-badge ${status}`, text: label }) : null;
}

function conceptLinks(task, delivery) {
  return element('div', { className: 'card-source-links' }, [
    ...(validLink(task) ? [link('Monday Task', validLink(task))] : []),
    ...(validLink(delivery) ? [link('Google Drive Delivery', validLink(delivery))] : []),
  ]);
}

function card(concept) {
  const preview = button('', event => openConcept(concept, event.currentTarget), 'card-preview', { 'aria-label': `Open ${concept.title}` });
  if (frameCount(concept.id) === 0 && concept.mockups) preview.append(element('span', { className: 'mockup-preview' }, [
    ...concept.mockups.map((src, index) => element('img', { src, alt: index ? 'Landscape mockup' : 'Portrait mockup', loading: 'lazy' })),
    element('small', { text: 'Mockups' }),
  ]));
  else if (frameCount(concept.id) === 0 && concept.deliveryFrameStatus === 'delivery_not_found') preview.append(element('span', { className: 'delivery-placeholder' }, [
    element('strong', { text: 'Delivery video not available' }),
    element('span', { text: 'Concept brief is ready to use' }),
  ]));
  else if (frameCount(concept.id) === 0) preview.append(schema(concept));
  else for (const [key, label] of slots) {
    const url = frameUrls.get(`${concept.id}:${key}`);
    const content = url ? [element('img', { src: url, alt: label, loading: 'lazy' })] : [];
    content.push(element('small', { text: url ? label : `${label} · No frame` }));
    preview.append(element('span', { className: 'card-frame' }, content));
  }
  const badge = productionBadge(concept.productionStatus);
  if (badge) preview.append(badge);
  const current = draft.reference === concept.id;
  const use = button('Create from This', () => selectReference(concept), 'button primary use-reference', { 'aria-pressed': current, 'data-id': concept.id });
  const actions = element('div', { className: 'card-actions' }, [use, button('View Delivery', event => openConcept(concept, event.currentTarget))]);
  return element('article', { className: 'card' }, [preview, element('div', { className: 'card-body' }, [
    element('h3', { text: concept.title }),
    element('p', { className: 'card-meta', text: `${concept.mockups ? 'Planning draft · ' : ''}${formats[concept.format].label} · ${monthName(concept.month)}` }),
    element('div', { className: 'mechanic-summary' }, [element('strong', { text: mechanics[concept.mechanic].label }), element('p', { text: concept.mechanicDescription || mechanics[concept.mechanic].rule })]),
    ...(concept.savedConcept ? [conceptLinks(concept.task, concept.delivery[0])] : []),
    actions,
  ])]);
}

function draftTitle(item) {
  return item.fields.title?.trim() || item.fields.angle?.trim().slice(0, 80) || `New ${mechanics[item.fields.mechanic].label} concept`;
}

async function openDraft(id) {
  if (editor.open && !await saveDraft()) return;
  switchDraft(drafts.get(id));
  if (dialog.open) dialog.close();
  if (!editor.open) editor.showModal();
  setStatus('Draft opened.');
}

async function deleteDraft(id) {
  const item = drafts.get(id);
  if (!item || item.deleted) return;
  const removed = { ...structuredClone(item), deleted: Date.now() };
  drafts.set(id, removed);
  if (draft.id === id) {
    clearTimeout(draftTimer);
    switchDraft(newDraft());
  }
  try {
    await writeStore('drafts', removed);
  } catch {
    drafts.set(id, item);
    setStatus('Could not delete the draft. Please try again.', true);
  }
  renderHistory();
  renderLibrary();
}

async function purgeDraft(item) {
  if (!canEdit || !item.deleted || !window.confirm('Permanently delete "' + draftTitle(item) + '"? This cannot be undone.')) return;
  try {
    await window.StudioStore.purge(game, item.id);
    drafts.delete(item.id);
    renderHistory();
    renderLibrary();
  } catch (error) {
    window.alert(error.message);
  }
}

async function restoreDraft(id) {
  const item = { ...drafts.get(id) };
  delete item.deleted;
  try {
    await writeStore('drafts', item);
    drafts.set(id, item);
    renderHistory();
    renderLibrary();
  } catch {
    setStatus('Could not restore the draft. Please try again.', true);
  }
}

function approvedConcept(item) {
  return { id: item.id, savedConcept: true, title: draftTitle(item), format: item.fields.format,
    mechanic: item.fields.mechanic, mechanicDescription: mechanics[item.fields.mechanic].rule,
    month: new Date(item.approved).toISOString().slice(0, 7), text: item.outputs?.draft || item.fields.angle,
    delivery: validLink(item.fields.deliveryUrl) ? [validLink(item.fields.deliveryUrl)] : [],
    references: [], task: validLink(item.fields.mondayTask), brief: '',
    productionStatus: item.fields.productionStatus || 'not-produced' };
}

function approvedCard(item) {
  const result = card(byId.get(item.id));
  const actions = result.querySelector('.card-actions');
  actions.querySelector('.text-button').textContent = 'View Concept';
  if (canEdit) actions.append(button('Edit Concept', () => openDraft(item.id)));
  if (canEdit && (item.fields.productionStatus || 'not-produced') === 'not-produced') actions.append(button('Delete', () => deleteDraft(item.id), 'text-button delete-draft'));
  return result;
}

function draftCard(item) {
  const reference = byId.get(item.reference);
  const title = draftTitle(item);
  const preview = button('', () => openDraft(item.id), 'card-preview', { 'aria-label': `Edit draft ${title}` });
  if (slots.some(([key]) => item.images?.[key]?.url) || (reference && frameCount(reference.id))) {
    for (const [key, label] of slots) {
      const custom = item.images?.[key];
      const src = custom?.url || frameUrls.get(`${reference?.id}:${key}`);
      preview.append(element('span', { className: 'card-frame' }, [
        ...(src ? [element('img', { src, alt: custom ? `Concept image ${label}` : `Reference ${label}`, loading: 'lazy' })] : []),
        element('small', { text: `${custom ? 'Concept image' : 'Reference'} · ${label}` }),
      ]));
    }
  } else preview.append(schema({ id: '0', mechanic: item.fields.mechanic }));
  const badge = productionBadge(item.fields.productionStatus || 'not-produced');
  if (badge) preview.append(badge);
  return element('article', { className: 'card draft-card' }, [preview, element('div', { className: 'card-body' }, [
    element('span', { className: 'draft-badge', text: 'Draft' }),
    element('h3', { text: title }),
    element('p', { className: 'card-meta', text: `${formats[item.fields.format].label} · Saved ${editedDate.format(item.updated)}` }),
    element('div', { className: 'mechanic-summary' }, [
      element('strong', { text: mechanics[item.fields.mechanic].label }),
      element('p', { text: item.fields.angle || mechanics[item.fields.mechanic].rule }),
    ]),
    ...(reference ? [element('p', { className: 'card-meta', text: `Based on ${reference.title}` })] : []),
    conceptLinks(item.fields.mondayTask, item.fields.deliveryUrl),
    element('div', { className: 'card-actions' }, [
      button('Edit Draft', () => openDraft(item.id), 'button primary'),
      button('Delete', () => deleteDraft(item.id), 'text-button delete-draft'),
    ]),
  ])]);
}

function renderLibrary() {
  const query = normalize($('search').value).split(' ').filter(Boolean);
  const format = $('filter-format').value;
  const mechanic = $('filter-mechanic').value;
  const month = $('filter-month').value;
  const complete = concepts.filter(concept => frameCount(concept.id) === 2).length;
  const results = concepts.filter(concept => (!format || concept.format === format)
    && (!mechanic || concept.mechanic === mechanic) && (!month || concept.month === month)
    && (!$('filter-frames').checked || frameCount(concept.id) === 2)
    && query.every(term => searchIndex.get(concept.id).includes(term)))
    .sort((a, b) => Number(frameCount(b.id) === 2) - Number(frameCount(a.id) === 2));
  const saved = [...drafts.values()].filter(item => !item.deleted).sort((a, b) => b.updated - a.updated);
  for (const [id, concept] of byId) if (concept.savedConcept) {
    byId.delete(id);
    for (const [key] of slots) frameUrls.delete(`${id}:${key}`);
  }
  for (const item of saved.filter(item => item.approved).reverse()) {
    byId.set(item.id, approvedConcept(item));
    for (const [key] of slots) {
      const url = item.images?.[key]?.url || frameUrls.get(`${item.reference}:${key}`);
      if (url) frameUrls.set(`${item.id}:${key}`, url);
    }
  }
  const deleted = [...drafts.values()].filter(item => item.deleted).sort((a, b) => b.deleted - a.deleted);
  $('deleted-drafts').hidden = !deleted.length;
  $('deleted-draft-list').replaceChildren(...deleted.map(item => element('div', { className: 'deleted-draft-row' }, [
    element('span', { text: draftTitle(item) }),
    button('Restore Draft', () => restoreDraft(item.id)),
    button('Delete permanently', () => purgeDraft(item), 'text-button delete-draft'),
  ])));
  for (const item of saved) {
    const value = new Date(item.updated).toISOString().slice(0, 7);
    if (![...$('filter-month').options].some(option => option.value === value)) $('filter-month').append(new Option(monthName(value), value));
  }
  const draftResults = saved.filter(item => (!format || item.fields.format === format)
    && (!mechanic || item.fields.mechanic === mechanic)
    && (!month || new Date(item.updated).toISOString().slice(0, 7) === month)
    && (!$('filter-frames').checked || slots.every(([key]) => item.images?.[key]?.url || frameUrls.has(`${item.reference}:${key}`)))
    && query.every(term => normalize(`${draftTitle(item)} draft ${item.fields.angle} ${formats[item.fields.format].label} ${mechanics[item.fields.mechanic].label} ${item.outputs?.draft || ''}`).includes(term)));
  $('result-count').textContent = `${draftResults.length + results.length} of ${concepts.length + saved.length} · ${draftResults.filter(item => !item.approved).length} drafts · ${draftResults.filter(item => item.approved).length} approved`;
  $('frame-count').textContent = `With both frames · ${complete}`;
  $('cards').replaceChildren(...(results.length || draftResults.length ? [...draftResults.map(item => item.approved ? approvedCard(item) : draftCard(item)), ...results.map(card)] : [element('p', { className: 'empty', text: 'No concepts match your filters.' })]));
}

function updateSelectedCards() {
  for (const control of document.querySelectorAll('.use-reference')) {
    const current = control.dataset.id === draft.reference;
    control.setAttribute('aria-pressed', current);
    control.textContent = 'Create from This';
  }
}

function selectReference(concept) {
  if ((draft.outputs || drafts.has(draft.id)) && draft.reference !== concept.id) {
    void saveDraft();
    switchDraft(newDraft());
  }
  draft.reference = concept.id;
  $('draft-format').value = concept.format;
  $('draft-mechanic').value = concept.mechanic;
  renderReference();
  updateSelectedCards();
  queueDraftSave();
  if (dialog.open) dialog.close();
  if (!editor.open) editor.showModal();
  $('new-angle').focus({ preventScroll: true });
}

function renderReference() {
  $('reference-frames').replaceChildren();
  const selected = byId.get(draft.reference);
  if (!selected) {
    $('selected-reference').textContent = 'No reference selected';
    renderDraftImages();
    return;
  }
  const remove = button('Remove', () => {
    draft.reference = '';
    renderReference();
    updateSelectedCards();
    queueDraftSave();
  });
  const open = button(selected.title, event => openConcept(selected, event.currentTarget));
  $('selected-reference').replaceChildren(element('p', {}, [document.createTextNode('Reference · '), open, remove]),
    element('p', { text: selected.mockups ? 'December planning draft · source package in Downloads' : selected.mechanicDescription || mechanics[selected.mechanic].rule }));
  renderDraftImages();
}

function renderDraftImages() {
  const reference = byId.get(draft.reference);
  $('reference-frames').replaceChildren();
  for (const [key, time] of slots) {
    const label = key === 'start' ? 'Opening Image' : 'Second Image';
    const custom = draft.images?.[key];
    const referenceUrl = frameUrls.get(`${reference?.id}:${key}`);
    const url = custom?.url || referenceUrl;
    const preview = url
      ? button('', () => openFrame(url, label), 'reference-frame', { 'aria-label': `Enlarge ${label}` })
      : element('div', { className: 'draft-image-placeholder', text: 'Add your concept image' });
    if (url) preview.append(element('img', { src: url, alt: label }), element('span', { text: custom ? label : `Reference · ${time}` }));
    const upload = readFileInput('image/png,image/jpeg,image/webp', `${url ? 'Replace' : 'Add'} ${label}`, async file => {
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
        setStatus('Choose a PNG, JPEG, or WebP image.', true);
        return;
      }
      const owner = draft.id;
      try {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        });
        if (draft.id !== owner) return;
        draft.approved = null;
        draft.images = { ...draft.images, [key]: { url: dataUrl, name: file.name } };
        renderDraftImages();
        await saveDraft({ force: true });
      } catch {
        setStatus('Could not load this image. Please try another file.', true);
      }
    });
    const controls = [upload];
    if (custom) controls.push(button(referenceUrl ? 'Use Reference Image' : 'Remove Image', () => {
      draft.approved = null;
      delete draft.images[key];
      renderDraftImages();
      void saveDraft({ force: true });
    }));
    $('reference-frames').append(element('div', { className: 'draft-image-slot' }, [
      element('strong', { text: label }), preview, ...controls,
    ]));
  }
}

function readFileInput(accept, label, handler, attributes = {}) {
  const input = element('input', { type: 'file', accept, ...attributes });
  input.addEventListener('change', () => {
    const [file] = input.files;
    input.value = '';
    if (file) handler(file);
  });
  return element('label', { className: 'file-label' }, [document.createTextNode(label), input]);
}

function openFrame(url, alt) {
  $('lightbox-image').src = url;
  $('lightbox-image').alt = alt;
  $('lightbox').showModal();
}

function waitForMedia(video, event) {
  return new Promise((resolve, reject) => {
    const complete = () => {
      cleanup();
      resolve();
    };
    const fail = () => {
      cleanup();
      reject(new Error('Could not read the video. Try an H.264 MP4 or WebM file.'));
    };
    const timeout = setTimeout(fail, 12000);
    function cleanup() {
      clearTimeout(timeout);
      video.removeEventListener(event, complete);
      video.removeEventListener('error', fail);
    }
    video.addEventListener(event, complete, { once: true });
    video.addEventListener('error', fail, { once: true });
  });
}

async function captureFrame(video, source, time) {
  if (!Number.isFinite(video.duration) || video.duration <= 0 || !video.videoWidth || !video.videoHeight) throw new Error('No readable video track found.');
  const safeTime = Math.min(time, Math.max(0, video.duration - .03));
  if (Math.abs(video.currentTime - safeTime) > .005) {
    const seek = waitForMedia(video, 'seeked');
    video.currentTime = safeTime;
    await seek;
  }
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .9));
  if (!blob) throw new Error('Could not save the frame.');
  return { blob, source, time: safeTime };
}

async function loadVideoFrames(video, url, source) {
  const ready = waitForMedia(video, 'loadeddata');
  video.src = url;
  await ready;
  if (video.duration <= 10) throw new Error('Choose a video longer than 10 seconds.');
  const start = await captureFrame(video, source, 0);
  const middle = await captureFrame(video, source, 10);
  return { start, middle };
}

function planImport(files) {
  const items = new Map();
  let unmatched = 0;
  for (const file of files) {
    if (!/\.(mp4|mov|webm|m4v)$/i.test(file.name)) continue;
    const path = file.webkitRelativePath || file.name;
    const filename = path.replace(/\.[^.]+$/, '');
    const pathParts = filename.split('/').map(normalize);
    const matches = concepts.filter(concept => {
      const id = normalize(concept.id);
      return pathParts.some(part => part === id || part.includes(` ${id} `) || part.startsWith(`${id} `));
    });
    const named = matches.length ? matches : concepts.filter(concept => {
      const title = normalize(concept.title);
      return pathParts.some(part => part === title || part.replace(/^td delivery \d+ /, '').replace(/ (dragan basic|tatsiana piatrouskaya)$/, '') === title);
    });
    if (named.length !== 1) {
      unmatched++;
      continue;
    }
    const concept = named[0];
    const rank = Number(/1080x1920|portrait|9x16/i.test(file.name)) * 2 + Number(/concept/i.test(file.name));
    const current = items.get(concept.id);
    if (!current || rank > current.rank || (rank === current.rank && file.name.localeCompare(current.file.name) < 0)) items.set(concept.id, { concept, file, rank });
  }
  return { items: [...items.values()], unmatched };
}

function previewImport(files) {
  const { items, unmatched } = planImport(files);
  const list = element('ul', {}, items.map(({ concept, file }) => element('li', { text: `${concept.title} · ${file.name}` })));
  const status = $('bulk-status');
  const importButton = button('Save Frames', async () => {
    importButton.disabled = true;
    $('bulk-input').disabled = true;
    let saved = 0;
    const failed = [];
    for (const [index, { concept, file }] of items.entries()) {
      setStatus(`Processing ${index + 1} of ${items.length} · ${concept.title}`, false, status);
      const video = document.createElement('video');
      video.preload = 'auto';
      const url = URL.createObjectURL(file);
      try {
        const pair = await loadVideoFrames(video, url, file.name);
        await saveFrames(concept.id, pair);
        saved++;
      } catch { failed.push(concept.title); }
      finally {
        video.removeAttribute('src');
        video.load();
        URL.revokeObjectURL(url);
      }
    }
    $('bulk-input').disabled = false;
    importButton.remove();
    setStatus(`Saved both frames for ${saved} of ${items.length} concepts.${failed.length ? ` Could not read or save frames for ${failed.join(', ')}.` : ''}`, Boolean(failed.length), status);
  }, 'button');
  const message = items.length ? `Matched ${items.length} concepts. Reimporting replaces both frames.` : 'No matches found. Use the task ID as the folder name or at the start of the video filename.';
  setStatus(`${message}${unmatched ? ` Unmatched videos · ${unmatched}.` : ''}`, false, status);
  $('bulk-matches').replaceChildren(...(items.length ? [list, importButton] : []));
}

function openConcept(concept, opener) {
  const version = ++dialogVersion;
  $('concept-title').textContent = concept.title;
  $('concept-meta').textContent = `${formats[concept.format].label} · ${mechanics[concept.mechanic].label} · ${monthName(concept.month)}`;
  if (concept.productionStatus === 'not-produced') $('concept-meta').textContent += ' · Not Yet Produced';
  if (concept.productionStatus === 'in-production') $('concept-meta').textContent += ' · In Production';
  const status = element('p', { className: 'status', role: 'status', text: concept.deliveryFrameStatus === 'delivery_not_found' ? `No matching video was found in the supplied delivery folders (checked November 26, 2026). Archive source status: ${concept.sourceStatus}.` : '' });
  const frameArea = element('div', { className: 'frames' });
  const sourceLinks = element('div', { className: 'source-links' }, [
    ...(concept.task ? [link('Monday Task', concept.task)] : []),
    ...(concept.brief ? [link('Monday Brief', concept.brief)] : []),
    ...concept.delivery.map((url, index) => link(concept.savedConcept ? 'Google Drive Delivery' : `Delivery Files ${index + 1}`, url)),
  ]);
  const mockups = concept.mockups ? element('div', {}, [element('p', { text: 'December Production Mockups' }),
    element('div', { className: 'mockup-gallery' }, concept.mockups.map((src, index) => {
      const label = index ? 'Landscape mockup' : 'Portrait mockup';
      const preview = button('', () => openFrame(src, label), 'frame-image', { 'aria-label': `Enlarge ${label}` });
      preview.append(element('img', { src, alt: label }));
      return preview;
    }))]) : null;
  const details = element('details', { open: '' }, [element('summary', { text: concept.savedConcept ? 'Concept Brief' : 'Original Brief' }), element('div', { className: 'brief-text', text: concept.text })]);
  const references = element('details', { hidden: '' }, [element('summary', { text: 'Additional Brief References' }),
    element('div', { className: 'source-links' }, concept.references.map((url, index) => link(`Reference ${index + 1}`, url)))]);
  references.hidden = concept.references.length === 0;
  const video = element('video', { controls: '', preload: 'auto', playsinline: '', hidden: '' });
  const captures = element('div', { className: 'actions', hidden: '' });
  let source;
  let busy = false;
  let videoUrl;
  const videoInput = readFileInput('video/*,.mp4,.mov,.webm', 'Choose a delivery video', async file => {
    if (busy) return;
    busy = true;
    videoInput.querySelector('input').disabled = true;
    captures.hidden = true;
    setStatus('Capturing frames at 0:00 and 0:10…', false, status);
    try {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      videoUrl = URL.createObjectURL(file);
      activeVideoUrl = videoUrl;
      source = file.name;
      const pair = await loadVideoFrames(video, videoUrl, source);
      if (version !== dialogVersion) return;
      await saveFrames(concept.id, pair);
      renderFrames();
      video.hidden = false;
      captures.hidden = false;
      setStatus('Both frames saved to this concept.', false, status);
    } catch (error) {
      setStatus(error.message || 'Could not save the frames.', true, status);
    } finally {
      busy = false;
      videoInput.querySelector('input').disabled = false;
    }
  });
  for (const [key, label] of slots) captures.append(button(`Save Current Frame · ${label}`, async () => {
    if (busy) return;
    busy = true;
    try {
      video.pause();
      const frame = await captureFrame(video, source, video.currentTime);
      await saveFrames(concept.id, { [key]: frame });
      renderFrames();
      setStatus(`${label} frame updated.`, false, status);
    } catch (error) {
      setStatus(error.message || 'Could not save the frame.', true, status);
    } finally { busy = false; }
  }, 'button'));
  const videoTools = element('div', { className: 'video-tools' }, [videoInput,
    element('p', { text: 'The studio saves frames at 0:00 and 0:10. Pause the video to replace either frame.' }), video, captures]);
  const manageFrames = element('details', { className: 'manage-frames' }, [element('summary', { text: 'Update Frames' }), videoTools]);

  function renderFrames() {
    frameArea.replaceChildren(...slots.map(([key, label]) => {
      const current = frames.get(concept.id)?.[key];
      const url = frameUrls.get(`${concept.id}:${key}`);
      const media = url ? button('', () => openFrame(url, `${concept.title} · ${label}`), 'frame-image', { 'aria-label': `Enlarge ${label} frame` }) : element('div', { className: 'frame-placeholder', text: concept.deliveryFrameStatus === 'delivery_not_found' ? 'No delivery video found' : 'No frame added' });
      if (url) media.append(element('img', { src: url, alt: `${concept.title} · ${label}` }));
      const info = element('div', { className: 'frame-info' }, [element('strong', { text: label })]);
      const controls = element('details', { className: 'frame-controls' }, [element('summary', { text: 'Frame Options' })]);
      if (current) controls.append(element('small', { text: `${current.time == null ? '' : `${formatTime(current.time)} · `}${current.source}` }),
        current.blob
          ? button('Download Frame', () => downloadFile(current.blob, `${concept.id}-${key}.${current.blob.type === 'image/png' ? 'png' : current.blob.type === 'image/webp' ? 'webp' : 'jpg'}`))
          : element('a', { text: 'Download Frame', className: 'text-button', href: current.url, download: `${concept.id}-${key}.png` }));
      controls.append(readFileInput('image/png,image/jpeg,image/webp', url ? 'Replace image' : 'Upload image', async file => {
        if (busy) {
          setStatus('Wait for the video capture to finish.', false, status);
          return;
        }
        if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
          setStatus('Choose a PNG, JPEG, or WebP image.', true, status);
          return;
        }
        busy = true;
        try {
          await saveFrames(concept.id, { [key]: { blob: file, source: file.name, time: null } });
          renderFrames();
          setStatus(`${label} image saved.`, false, status);
        } catch {
          setStatus('Could not save the image.', true, status);
        } finally { busy = false; }
      }, { 'aria-label': `Upload ${label} image` }));
      if (!concept.savedConcept) info.append(controls);
      return element('div', { className: 'frame-slot' }, [media, info]);
    }));
  }

  renderFrames();
  const mechanic = element('section', { className: 'delivery-mechanic' }, [element('h3', { text: mechanics[concept.mechanic].label }), element('p', { text: concept.mechanicDescription || mechanics[concept.mechanic].rule })]);
  const notes = element('div', { className: 'delivery-notes' }, [
    ...(concept.mockups ? [element('p', { className: 'draft-source', text: 'December planning draft from Two_Dots_December_6_Concepts_Assets_and_References.zip in Downloads. The package includes six written concepts and planning mockups.' })] : []),
    mechanic, button('Create a Concept from This Delivery', () => selectReference(concept), 'button primary wide'),
    ...(concept.savedConcept ? [button('Edit Concept', () => openDraft(concept.id), 'button wide')] : []),
    sourceLinks, details, references, ...(!canEdit || concept.savedConcept ? [] : [manageFrames]), status,
  ]);
  $('concept-content').replaceChildren(element('div', { className: 'delivery-layout' }, [element('div', { className: 'delivery-visuals' }, [...(mockups ? [mockups] : []), frameArea]), notes]));
  dialog.addEventListener('close', () => {
    if (version === dialogVersion) dialogVersion++;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (activeVideoUrl === videoUrl) activeVideoUrl = undefined;
    video.removeAttribute('src');
    video.load();
    if (document.activeElement === document.body && opener?.isConnected) opener.focus();
  }, { once: true });
  dialog.showModal();
  dialog.scrollTop = 0;
}

function newDraft() {
  return { id: crypto.randomUUID(), reference: '', fields: { title: '', mondayTask: '', deliveryUrl: '', productionStatus: 'not-produced', format: 'flat', mechanic: 'loop', angle: '', image: 'hook', duration: '59' }, outputs: null };
}

function syncFields() {
  draft.fields = Object.fromEntries(new FormData($('draft-form')));
}

function queueDraftSave(event) {
  if (!['mondayTask', 'deliveryUrl', 'productionStatus'].includes(event?.target?.name)) draft.approved = null;
  syncFields();
  clearTimeout(draftTimer);
  $('draft-save-status').textContent = 'Unsaved changes';
  if (draft.outputs || drafts.has(draft.id)) draftTimer = setTimeout(() => saveDraft(), 250);
}

async function saveDraft({ force = false } = {}) {
  clearTimeout(draftTimer);
  syncFields();
  if (!force && !draft.outputs && !draft.fields.title.trim() && !draft.fields.angle.trim() && !draft.fields.mondayTask.trim() && !draft.fields.deliveryUrl.trim() && !draft.reference && !drafts.has(draft.id)) return true;
  draft.updated = Date.now();
  const snapshot = structuredClone(draft);
  if (drafts.get(snapshot.id)?.deleted) return true;
  try {
    await writeStore('drafts', snapshot);
    if (drafts.get(snapshot.id)?.deleted) return true;
    drafts.set(snapshot.id, snapshot);
    renderHistory();
    renderLibrary();
    if (draft.id === snapshot.id) $('draft-save-status').textContent = `${snapshot.approved ? 'Approved' : 'Saved'} · ${editedDate.format(snapshot.updated)}`;
    return true;
  } catch (error) {
    if (draft.id === snapshot.id) $('draft-save-status').textContent = 'Save failed';
    setStatus(error.message || 'Could not save the draft. Keep the editor open and try again.', true);
    return false;
  }
}

function switchDraft(next) {
  draft = structuredClone(next);
  draft.fields = { title: '', mondayTask: '', deliveryUrl: '', productionStatus: 'not-produced', ...draft.fields };
  for (const [key, value] of Object.entries(draft.fields)) $('draft-form').elements[key].value = value;
  activeOutput = 'draft';
  renderReference();
  updateSelectedCards();
  renderOutput();
  $('draft-save-status').textContent = draft.updated ? `${draft.approved ? 'Approved' : 'Saved'} · ${editedDate.format(draft.updated)}` : '';
}

function renderHistory() {
  const list = [...drafts.values()].filter(item => !item.deleted).sort((a, b) => b.updated - a.updated);
  $('history-list').replaceChildren(...(list.length ? list.map(item => {
    return button(`${item.approved ? 'Approved · ' : ''}${draftTitle(item)} · ${editedDate.format(item.updated)}`, () => openDraft(item.id));
  }) : [element('p', { text: 'No saved drafts yet.' })]));
}

function renderOutput() {
  $('outputs').hidden = !draft.outputs;
  $('output-empty').hidden = Boolean(draft.outputs);
  if (!draft.outputs) return;
  for (const tab of document.querySelectorAll('.tab')) tab.setAttribute('aria-pressed', tab.dataset.output === activeOutput);
  $('output').value = draft.outputs[activeOutput];
  $('image-editor').hidden = activeOutput !== 'image';
  $('download').textContent = activeOutput === 'draft' ? 'Download .md' : 'Download .txt';
  const preview = $('generated-preview');
  preview.replaceChildren();
  if (generatedUrl) URL.revokeObjectURL(generatedUrl);
  generatedUrl = undefined;
  if (draft.generated && activeOutput === 'image') {
    const stored = !(draft.generated instanceof Blob);
    if (!stored) generatedUrl = URL.createObjectURL(draft.generated);
    const src = stored ? draft.generated.url : generatedUrl;
    const name = draft.generated.name || 'ideation-image.png';
    preview.append(element('img', { src, alt: 'Generated ideation image' }), stored
      ? element('a', { href: src, download: name, className: 'text-button', text: 'Download Image' })
      : button('Download Image', () => downloadFile(draft.generated, name)));
  }
}

function downloadFile(content, name) {
  const url = URL.createObjectURL(content);
  const anchor = element('a', { href: url, download: name });
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('coverage').textContent = `${archiveCount} archived briefs · ${coverage}`;
for (const id of ['search', 'filter-format', 'filter-mechanic', 'filter-month', 'filter-frames']) $(id).addEventListener('input', renderLibrary);
$('bulk-input').addEventListener('change', event => previewImport([...event.target.files]));
$('close-dialog').addEventListener('click', () => dialog.close());
$('open-composer').addEventListener('click', () => editor.showModal());
$('close-composer').addEventListener('click', () => editor.close());
$('save-draft').addEventListener('click', async () => {
  if (!$('draft-form').reportValidity()) return;
  $('save-draft').disabled = true;
  const saved = await saveDraft({ force: true });
  $('save-draft').disabled = false;
  if (saved) {
    $('history').open = true;
    setStatus('Draft saved.');
  }
});
$('approve-concept').addEventListener('click', async () => {
  if (!$('draft-form').reportValidity()) return;
  if (!draft.outputs?.draft?.trim()) {
    setStatus('Build your brief before approving the concept.', true);
    return;
  }
  $('approve-concept').disabled = true;
  const previous = draft.approved;
  draft.approved = Date.now();
  const saved = await saveDraft({ force: true });
  $('approve-concept').disabled = false;
  if (saved) {
    editor.close();
    $('cards').querySelector('article')?.scrollIntoView({ block: 'start' });
  } else draft.approved = previous;
});
$('close-lightbox').addEventListener('click', () => $('lightbox').close());
$('lightbox').addEventListener('close', () => $('lightbox-image').removeAttribute('src'));
$('draft-form').addEventListener('input', queueDraftSave);
$('draft-form').addEventListener('submit', event => {
  event.preventDefault();
  syncFields();
  draft.approved = null;
  if (draft.outputs) {
    void saveDraft();
    draft = { ...draft, id: crypto.randomUUID(), generated: undefined };
  }
  draft.outputs = makeIdeation(draft.fields, byId.get(draft.reference));
  activeOutput = 'draft';
  renderOutput();
  setStatus('Your brief and prompts are ready to edit.');
  void saveDraft();
});
$('new-draft').addEventListener('click', async () => {
  if (!await saveDraft()) return;
  switchDraft(newDraft());
  setStatus('');
});
for (const tab of document.querySelectorAll('.tab')) tab.addEventListener('click', () => {
  activeOutput = tab.dataset.output;
  renderOutput();
});
$('output').addEventListener('input', event => {
  draft.outputs[activeOutput] = event.target.value;
  queueDraftSave();
});
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('output').value);
    setStatus('Text copied.');
  } catch {
    $('output').select();
    setStatus('Text selected. Press Ctrl+C to copy.');
  }
});
$('download').addEventListener('click', () => {
  const isBrief = activeOutput === 'draft';
  downloadFile(new Blob([$('output').value], { type: 'text/plain;charset=utf-8' }), `pixel-flow-${activeOutput}.${isBrief ? 'md' : 'txt'}`);
});
$('generated-input').addEventListener('change', event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) return;
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
    setStatus('Choose a PNG, JPEG, or WebP image.', true);
    return;
  }
  draft.generated = file;
  renderOutput();
  void saveDraft();
});

window.addEventListener('pagehide', () => {
  if (activeVideoUrl) URL.revokeObjectURL(activeVideoUrl);
});

renderLibrary();
renderReference();
renderHistory();
Promise.allSettled([readStore('frames'), readStore('drafts')]).then(([savedFrames, savedDrafts]) => {
  if (savedFrames.status === 'fulfilled') {
    for (const record of savedFrames.value) updateFrames({ ...frames.get(record.id), ...record });
    renderLibrary();
    renderReference();
  }
  if (savedDrafts.status === 'fulfilled') {
    for (const item of savedDrafts.value) if (!drafts.has(item.id)) drafts.set(item.id, item);
    renderLibrary();
    const latest = [...drafts.values()].filter(item => !item.deleted).sort((a, b) => b.updated - a.updated)[0];
    if (canEdit && latest && !draft.reference && !draft.fields.angle && !draft.outputs) switchDraft(latest);
    renderHistory();
    renderLibrary();
  }
  if ([savedFrames, savedDrafts].some(result => result.status === 'rejected')) {
    const status = $('server-status');
    setStatus('Shared records could not be loaded. Refresh the page or sign in again.', true, status);
    status.hidden = false;
  }
});
