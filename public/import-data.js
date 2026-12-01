if (window.StudioStore.editor) {
  const input = document.querySelector('#import-file');
  const status = document.querySelector('#import-status');
  const games = ['skeeboost', 'two-dots', 'pixel-flow', 'screw-guru', 'animals-and-coins'];
  input.addEventListener('change', async () => {
    const [file] = input.files;
    if (!file) return;
    input.disabled = true;
    status.textContent = 'Reading export…';
    try {
      const data = JSON.parse(await file.text());
      if (data.version !== 1 || !data.games || typeof data.games !== 'object') throw new Error('Choose an Ideation Studio export.');
      let imported = 0;
      let skipped = 0;
      const failures = [];
      for (const game of games) {
        for (const collection of ['drafts', 'frames']) {
          const records = data.games[game]?.[collection];
          if (!Array.isArray(records)) continue;
          for (const item of records) {
            try {
              const result = await window.StudioStore.write(game, collection, item, true);
              if (result.skipped) skipped++;
              else imported++;
            } catch (error) {
              failures.push(game + ' / ' + (item?.id ?? 'unknown') + ' — ' + error.message);
            }
          }
        }
      }
      status.textContent = 'Imported ' + imported + ' · Already saved ' + skipped +
        (failures.length ? ' · Failed ' + failures.length + '. ' + failures.slice(0, 4).join(' | ') : '');
    } catch (error) {
      status.textContent = error.message || 'Could not read the export.';
    } finally {
      input.disabled = false;
      input.value = '';
    }
  });
}
