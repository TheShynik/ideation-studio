(() => {
  const editor = document.documentElement.dataset.access === 'editor';
  const maxImageBytes = 8 * 1024 * 1024;

  async function dataUrl(blob) {
    if (blob.size > maxImageBytes) throw new Error('Images must be 8 MB or smaller.');
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  async function request(path, options) {
    const response = await fetch(path, options);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Server request failed.');
    return result;
  }

  function pathFor(game, collection) {
    return '/api/' + game + '/' + collection;
  }

  async function asImage(value, key) {
    let url = value?.url;
    const blob = value instanceof Blob ? value : value?.blob;
    if (blob) url = await dataUrl(blob);
    if (url?.startsWith('/media/') && !url.startsWith('/media/' + key + '/')) {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Could not copy the reference image.');
      url = await dataUrl(await response.blob());
    }
    return { url, name: value?.name ?? '' };
  }

  async function encode(game, collection, value) {
    const key = [game, collection, value.id].join('/');
    const payload = { ...value };
    if (collection === 'drafts') {
      payload.images = {};
      for (const slot of ['start', 'middle']) {
        if (value.images?.[slot]) payload.images[slot] = await asImage(value.images[slot], key);
      }
      if (value.generated) payload.generated = await asImage(value.generated, key);
    } else {
      for (const slot of ['start', 'middle']) {
        if (!value[slot]) continue;
        const frame = value[slot];
        payload[slot] = { ...await asImage(frame, key), source: frame.source, time: frame.time };
      }
    }
    return payload;
  }

  let queue = Promise.resolve();
  const read = (game, collection) => request(pathFor(game, collection));
  function write(game, collection, value, importing = false) {
    const pending = queue.then(async () => request(
      pathFor(game, collection) + '/' + encodeURIComponent(value.id) + (importing ? '?import=1' : ''),
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Ideation-Studio': '1' },
        body: JSON.stringify(await encode(game, collection, value)),
      },
    ));
    queue = pending.catch(() => {});
    return pending;
  }

  function purge(game, id) {
    const pending = queue.then(() => request(pathFor(game, 'drafts') + '/' + encodeURIComponent(id), {
      method: 'DELETE', headers: { 'X-Ideation-Studio': '1' },
    }));
    queue = pending.catch(() => {});
    return pending;
  }

  window.StudioStore = { editor, read, write, purge };
})();
