function localizeSavedDraft(item) { return item; }

function makeIdeation(fields, reference) {
  const { name } = window.IDEATION_CATALOG;
  const format = formats[fields.format];
  const mechanic = mechanics[fields.mechanic];
  const image = imageTypes[fields.image];
  const duration = Number(fields.duration);
  const direction = fields.angle.trim() || mechanic.twist;
  const title = fields.title.trim() || mechanic.label;
  const boundaries = [0, ...[.15, .33, .65, .85].map(part => Math.round(duration * part)), duration];
  const timecode = time => `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`;
  const storyboard = [
    ['Hook', format.hook],
    ['First move', mechanic.setup],
    ['Escalation', mechanic.mid],
    ['Payoff', mechanic.end],
    ['Endcard', `Hold the outcome before cutting to the ${name} endcard and call to action.`],
  ].map(([label, action], index) => `| ${timecode(boundaries[index])}–${timecode(boundaries[index + 1])} | ${label} | ${action} |`).join('\n');
  const referenceLink = reference?.brief ? `[${reference.title}](${reference.brief})` : reference?.title;
  const referenceLine = reference ? `\n\nReference: ${referenceLink}. Review the available frames at 0:00 and 0:10 for staging and continuity.` : '';
  const draft = `# ${name} — ${title}

## Main concept
${direction}${referenceLine}

## Mechanic
${reference?.mechanic === fields.mechanic ? reference.mechanicDescription || mechanic.rule : mechanic.rule}

## Level and visual details
${mechanic.setup} ${format.production}

## Gameplay key states · ${duration}s
| Time | Beat | Visuals and action |
| --- | --- | --- |
${storyboard}

## Audio and VO
Give the first action and final payoff distinct sound cues. Keep any voiceover clear of the main gameplay feedback.

## Variants
${format.variants}

## Image reference
${image.art}. ${image.instruction}
`;
  const moment = fields.image === 'midpoint' ? mechanic.mid : fields.image === 'ugc' ? format.hook : mechanic.setup;
  const imagePrompt = `Create one 9:16 ${image.art.toLowerCase()} for a ${name} creative concept.

Direction: ${direction}
Visible moment: ${moment}
${image.instruction} Keep the key action readable on mobile and inside the safe area. Omit text overlays, logos and watermarks.${reference ? '\nUse the attached delivery frames for staging and visual continuity when available.' : ''}`;
  const excerpt = reference ? `\n\nHistorical brief excerpt:\n${reference.text.slice(0, 5500)}` : '';
  const prompt = `Write an English production brief for a ${duration}-second vertical ${name} creative. Develop the ${format.label} format and ${mechanic.label} interaction into concrete actions and visual states. Include the objective, win or fail conditions, timed storyboard, two variants, audio direction, and a standalone image prompt. Identify any ad-only mechanic explicitly.

Working draft:
${draft}${excerpt}`;
  return { draft, image: imagePrompt, prompt };
}
