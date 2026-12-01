// Run this once on the original Ideation Studio page in the browser where the data was saved.
void (async () => {
  const games = ['skeeboost', 'two-dots', 'pixel-flow', 'screw-guru', 'animals-and-coins'];
  const databaseNames = new Set((await indexedDB.databases()).map(database => database.name));
  const exportData = { version: 1, games: {} };
  const request = operation => new Promise((resolve, reject) => {
    operation.onsuccess = () => resolve(operation.result);
    operation.onerror = () => reject(operation.error);
  });
  function imageUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  for (const game of games) {
    const name = game + '-ideation-studio-v1';
    if (!databaseNames.has(name)) continue;
    const db = await request(indexedDB.open(name));
    try {
      const read = collection => db.objectStoreNames.contains(collection)
        ? request(db.transaction(collection).objectStore(collection).getAll())
        : [];
      const [drafts, frames] = await Promise.all([read('drafts'), read('frames')]);
      for (const draft of drafts) {
        if (draft.generated instanceof Blob) {
          draft.generated = { url: await imageUrl(draft.generated), name: draft.generated.name ?? '' };
        }
        for (const key of ['start', 'middle']) {
          const image = draft.images?.[key];
          if (image?.blob instanceof Blob) {
            draft.images[key] = { url: await imageUrl(image.blob), name: image.name ?? image.blob.name ?? '' };
          }
        }
      }
      const changedFrames = [];
      for (const old of frames) {
        const record = { id: old.id };
        for (const key of ['start', 'middle']) {
          const frame = old[key];
          if (frame?.blob instanceof Blob) {
            record[key] = { url: await imageUrl(frame.blob), source: frame.source, time: frame.time };
          } else if (frame?.url?.startsWith('data:image/')) {
            record[key] = frame;
          }
        }
        if (record.start || record.middle) changedFrames.push(record);
      }
      if (drafts.length || changedFrames.length) exportData.games[game] = { drafts, frames: changedFrames };
    } finally {
      db.close();
    }
  }

  if (Object.keys(exportData.games).length === 0) {
    console.info('No local Ideation Studio records found on this address.');
    return;
  }
  const url = URL.createObjectURL(new Blob([JSON.stringify(exportData)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'ideation-studio-browser-export.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
})().catch(error => console.error('Could not export Ideation Studio data:', error));
