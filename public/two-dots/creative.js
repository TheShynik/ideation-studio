const formats = {
  gameplay: { label: 'Gameplay', hook: 'Open on the playable board. Make the starting objective readable in one glance.', production: 'Board-first framing. Prioritize touch feedback, motion readability and an unobstructed HUD.', variants: 'V1 — gameplay and SFX. V2 — same gameplay cut with an explanatory VO.' },
  ugc: { label: 'UGC / Live Action', hook: 'Open with a relatable live-action problem or reaction. Match the hand movement into the gameplay cut.', production: 'Use handheld vertical framing for the intro. Keep the reaction away from the active part of the board.', variants: 'V1 — live-action hook into fullscreen gameplay. V2 — retain a visible reaction during the main beat.' },
  map: { label: 'Map / ASMR', hook: 'Open on a readable map area with one clear point of curiosity and restrained idle animation.', production: 'Keep the illustration and readable targets in focus. Layer ambient sound with distinct tactile feedback.', variants: 'V1 — atmospheric sound only. V2 — same reveal with a short curiosity-led VO.' },
  challenge: { label: 'Challenge / Minigame', hook: 'Pose the challenge on screen and show an attempted move before the viewer has time to solve it.', production: 'Use a legible objective, a visible error cue and one rule change or escalation at a time.', variants: 'V1 — partial solve and an open question. V2 — an earned final solve.' },
  story: { label: 'Story / Craft', hook: 'Show a character or craft goal with one visibly missing piece. Let the first interaction advance that goal.', production: 'Track the cause and effect between each action and the visible change in the story layer.', variants: 'V1 — complete the object. V2 — pause just before the last piece goes in.' },
};

const mechanics = {
  lines: { label: 'Long Lines', rule: 'Connect adjacent dots of the same color. A closed square clears all dots of that color.', setup: 'A tall board presents one readable color path and a partially obscured square.', mid: 'Trace the long path. The cascade rearranges the dots and exposes the last corner of the square.', end: 'Close the square and let the color wipe expose the next objective.', twist: 'Use a short starter move to open a second, visibly longer path.', marks: [0,1,2,3,11,19,20,21], bg: '#dcebdc' },
  blockers: { label: 'Blockers / Halls', rule: 'Route matching dots around blockers. Where breakable blockers are used, clear an adjacent match to break one.', setup: 'A blocker splits the most obvious route. A valid color path bends around the edge.', mid: 'Follow the alternate route or break the nearby ice. The new opening exposes a square.', end: 'Use the newly opened route to reach the objective.', twist: 'Place one narrow gap where the first clear directly changes the route.', marks: [3,4,10,11,12,19,20], bg: '#dfebeb', radius: '20%' },
  lasso: { label: 'Squares / Lasso', rule: 'Close a loop of adjacent matching dots. Demonstrate what a valid closure clears.', setup: 'One nearly complete loop surrounds a visible cluster of dots.', mid: 'Use a short clear to expose a missing corner, then begin tracing the loop.', end: 'Close the loop and hold long enough to read the clear.', twist: 'Show two possible loop sizes and choose the one with the clearer payoff.', marks: [2,3,4,10,12,18,19,20], bg: '#e8e8d8' },
  rising: { label: 'Rising Wall', rule: 'Clear matching paths while new rows rise from the bottom of the board.', setup: 'The first rising row moves into view beneath an obvious matching path.', mid: 'Two quick clears make space. A misaligned row makes the next move harder.', end: 'Clear a tight section just before it reaches the top boundary.', twist: 'Make the second row arrive during the first clear.', marks: [0,2,4,6,8,10,12,14,16,17,18,19,20,21,22,23], bg: '#eee1dd', radius: '16%' },
  search: { label: 'Hidden Objects', rule: 'Find the target shown in the objective card inside an illustrated map.', setup: 'Show the target card and a crop with one plausible decoy.', mid: 'Pan to a second area. A soft idle motion briefly reveals the real target.', end: 'Select the target and confirm the find in the objective card.', twist: 'Use a shape or reflection in the environment as a fair clue.', marks: [3,16,21], bg: '#e1ead4' },
  reveal: { label: 'Map Reveal', rule: 'Action removes the top layer and reveals the illustration underneath.', setup: 'An opaque layer leaves just a few hints of a colorful scene beneath it.', mid: 'Clear a wide continuous strip so the before-and-after boundary stays readable.', end: 'Reveal an identifiable subject and hold the uncovered view.', twist: 'Reveal enough of the subject for the viewer to recognize it before full completion.', marks: [5,6,7,12,13,14,19,20,21], bg: '#e2eada', radius: '24%' },
  zoom: { label: 'Infinite Zoom', rule: 'Zoom through a recognizable object into a nested illustrated map.', setup: 'Open on a wide map with an unmistakable visual anchor.', mid: 'Center the anchor and transition through it into the next map at a matching scale.', end: 'Land on a fresh anchor that sets up another smooth zoom.', twist: 'Match silhouettes between the first portal and the next scene.', marks: [2,3,4,5,10,13,18,19,20,21,11,12], bg: '#e8e2ef' },
  tiles: { label: 'Tile Sorting', rule: 'Move or swap tiles to assemble a readable picture or complete a target category.', setup: 'Display a nearly solved cluster and two pieces with an obvious edge match.', mid: 'Show a wrong match briefly, then complete a larger contiguous section with one decisive swap.', end: 'Seat the last piece or hold on one unconsolidated section.', twist: 'Let one edge reveal that two visually similar pieces belong in different positions.', marks: [1,2,3,9,10,11,20,21], bg: '#e9e2d6', radius: '12%' },
  'sorting-dots': {
    label: 'Sorting Dots',
    rule: 'Sort mixed dots into matching groups. Define the sorting rule and move controls in the creative direction.',
    setup: 'Show mixed dots, the target groups and one clear example of a valid move.',
    mid: 'Sort several dots and show how the board changes with each move.',
    end: 'Resolve the last group or pause on one remaining choice.',
    twist: 'Show two possible placements and make the sorting rule clear through the result.',
    marks: [0, 1, 2, 8, 9, 10, 16, 17, 18],
    bg: '#e3ece0',
  },
  color: { label: 'Colors and Shades', rule: 'Identify, tap or sort the requested hue among visually similar alternatives.', setup: 'Show the target hue clearly alongside two plausible alternatives.', mid: 'Increase the similarity between choices, show one misread and confirm a correct selection.', end: 'Resolve the closest comparison and hold the result badge or objective.', twist: 'Introduce one persuasive decoy while keeping the true target distinct on mobile.', marks: [0,4,7,9,14,17,19,21], bg: '#f0e3dc' },
  paths: { label: 'Non-Crossing Paths', rule: 'Connect each pair of endpoints without crossing a path or hitting an obstacle.', setup: 'Show a simple pair and a tight junction where routes could collide.', mid: 'Demonstrate why the first route blocks the second. Reset that route and take a different turn.', end: 'Finish the last pair or hold on the final unresolved path.', twist: 'Make the shortest apparent route create a clear problem for the next pair.', marks: [0,1,2,5,13,18,19,20,21,22], bg: '#e1e9ef' },
  numbers: { label: 'Numbered Dots', rule: 'Link or combine compatible numbered dots according to one visible progression rule.', setup: 'Show two compatible dots, the next value and one neighboring blocker.', mid: 'Complete a small combination, then use the resulting value to set up a larger one.', end: 'Hold on the result as the new value settles.', twist: 'Preview the numeric result in the board UI before releasing the last connection.', marks: [1,4,9,12,17,20], bg: '#dce9e8' },
  craft: { label: 'Craft / Decoration', rule: 'Collect dots or select matching pieces to add visible materials to a craft or scene.', setup: 'Frame the unfinished object and isolate the first missing piece.', mid: 'Collect a second matching set. Animate the materials traveling to the object and changing its silhouette.', end: 'Add the last recognizable detail and hold on the result.', twist: 'Make each collected color correspond to one distinct part of the object.', marks: [3,4,10,11,12,13,17,22], bg: '#eee4d3' },
  memory: { label: 'Memory / Matching Pairs', rule: 'Reveal two tiles and match tiles with an identical color pair.', setup: 'Two tiles flip in sequence to show a memorable color pair.', mid: 'Show a mismatch, flip the tiles back and return to the remembered position.', end: 'Find the last match and confirm the cleared pair.', twist: 'Use two pairs that share one color but differ in the other.', marks: [1,2,5,6,17,18,21,22], bg: '#e7e3ee', radius: '18%' },
};

const imageTypes = {
  hook: { label: 'Opening Frame', art: 'Opening keyframe', instruction: 'Make the starting state instantly readable. Show the untouched layout, the objective and one visual cue pointing to the first action.' },
  midpoint: { label: 'Midpoint / Payoff', art: 'Midpoint gameplay keyframe', instruction: 'Capture the interaction in progress. Show the exact board state, the visible consequence of the first move and what makes the next move possible.' },
  board: { label: 'Gameplay Board', art: 'Gameplay board reference', instruction: 'Create an orthographic, fullscreen board layout. Show clear cell geometry, spacing, target colors and blockers with room for the HUD.' },
  map: { label: 'Map / Environment', art: 'Map or environment reference', instruction: 'Design a vertically composed, layered illustrated scene with the important target or interaction anchor clearly placed.' },
  ugc: { label: 'UGC Scene', art: 'Vertical live-action opening reference', instruction: 'Use natural smartphone framing, realistic light and an expressive gesture. Keep clean space for a cut or interface overlap.' },
};

// Translate labels inserted by older versions while preserving the user's draft text.
const legacyDraftLabels = new Map([
  ["Геймплей", formats.gameplay.label],
  ["UGC / лайв-экшен", formats.ugc.label],
  ["Карта / ASMR", formats.map.label],
  ["Челлендж / мини-игра", formats.challenge.label],
  ["Сюжет / крафт", formats.story.label],
  ["Длинные линии", mechanics.lines.label],
  ["Препятствия / Halls", mechanics.blockers.label],
  ["Квадраты / лассо", mechanics.lasso.label],
  ["Растущая стена", mechanics.rising.label],
  ["Поиск предметов", mechanics.search.label],
  ["Проявление карты", mechanics.reveal.label],
  ["Бесконечный зум", mechanics.zoom.label],
  ["Сортировка / тайлы", mechanics.tiles.label],
  ["Цвет и оттенки", mechanics.color.label],
  ["Маршруты без пересечений", mechanics.paths.label],
  ["Числовые точки", mechanics.numbers.label],
  ["Крафт / декор", mechanics.craft.label],
  ["Память / пары", mechanics.memory.label],
]);

function localizeSavedDraft(item) {
  if (!item.outputs) return item;
  const replaceLabel = (match, prefix, label) => {
    const translated = legacyDraftLabels.get(label);
    return translated ? `${prefix}${translated}` : match;
  };
  const briefTitle = /^(# Two Dots — )([^\r\n]+)/m;
  item.outputs.draft = item.outputs.draft.replace(briefTitle, replaceLabel);
  item.outputs.prompt = item.outputs.prompt.replace(briefTitle, replaceLabel)
    .replace(/^(Write an English production ideation for a \d+-second vertical Two Dots delivery\. Format: )([^\.\r\n]+)/, replaceLabel)
    .replace(/(\. Mechanic: )([^\.\r\n]+)/, replaceLabel);
  return item;
}

function makeIdeation(fields, reference) {
  const format = formats[fields.format];
  const mechanism = mechanics[fields.mechanic];
  const image = imageTypes[fields.image];
  const angle = fields.angle.trim();
  const duration = Number(fields.duration);
  const hooks = Math.round(duration * .15);
  const firstMove = Math.round(duration * .33);
  const mid = Math.round(duration * .65);
  const payoff = Math.round(duration * .85);
  const timecode = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const arc = [
    [0, hooks, 'Hook', format.hook],
    [hooks, firstMove, 'First move', mechanism.setup],
    [firstMove, mid, 'Escalation', mechanism.mid],
    [mid, payoff, 'Payoff', mechanism.end],
    [payoff, duration, 'Endcard', 'Hold the final state, then cut to the product endcard. VO option: “Play Two Dots for free.”'],
  ];
  const source = reference?.brief ? `[${reference.title}](${reference.brief})` : reference?.title;
  const referenceLine = reference ? `Based on ${source}. ${reference.mockups ? 'Review the planning mockups' : 'Study the frames at 0:00 and 0:10 if available'}. Apply the new direction in a fresh board or scene.` : 'Use the chosen delivery format and interaction as the creative starting point.';
  const direction = angle || mechanism.twist;
  const timeline = arc.map(([start, end, beat, action]) => `| ${timecode(start)}–${timecode(end)} | ${beat} | ${action} |`).join('\n');
  const draft = `# Two Dots — ${mechanism.label}\n\n## Main concept\n${direction}\n\n${referenceLine}\n\n## Mechanic\n${mechanism.rule}\n\n## Level / visual details\n${mechanism.setup} ${format.production}\n\n## Gameplay key states · ${duration}s\n| Time | Beat | Visuals and action |\n| --- | --- | --- |\n${timeline}\n\n## Audio / VO\nSync an audible cue to the first completed action and give the payoff a distinct sound. Keep any VO clear of the main payoff.\n\n## Variants\n${format.variants}\n\n## Image reference\n${image.art}. ${image.instruction}\n`;
  const selectedMoment = fields.image === 'midpoint' ? mechanism.mid : fields.image === 'ugc' ? format.hook : mechanism.setup;
  const imagePrompt = `Create a single 9:16 ${image.art.toLowerCase()} for a Two Dots creative concept.\n\nCreative direction: ${direction}\n\nVisible moment: ${selectedMoment}\n\n${image.instruction} Use a clear focal action and strong mobile-scale contrast. Keep all critical objects inside the central safe area. Omit logos, overlay titles, watermarks and montage borders.\n${reference ? `\nIf ${reference.mockups ? 'the planning mockups' : 'the archived frames'} are attached, use them for staging and readability. Reflect the new creative direction in the scene.\n` : ''}${reference?.mockups ? '\nUse this output for ideation only. The December production handoff requires approved client artwork for the final creative.\n' : ''}`;
  const excerpt = reference ? `\n\nHistorical brief excerpt for context:\n${reference.text.slice(0, 5500)}` : '';
  const prompt = `Write an English production ideation for a ${duration}-second vertical Two Dots delivery. Format: ${format.label}. Mechanic: ${mechanism.label}. Turn the creative direction into concrete board states, actions and visual changes. Write a concise Main Concept, rules and win/fail or open ending, timestamped storyboard, audio/VO and two meaningful variants. Use the chosen visual reference when provided. Preserve accurate distinctions between native play and an ad-only mechanic. End with a standalone image prompt for ${image.art.toLowerCase()}.\n\nWorking draft:\n${draft}${excerpt}`;
  return { draft, image: imagePrompt, prompt };
}
