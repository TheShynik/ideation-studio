const formats = {
  "gameplay": {
    "label": "Gameplay Focus",
    "hook": "Begin on a clear first action with the objective visible.",
    "production": "Keep the playable area, progress and remaining resources readable.",
    "variants": "V1 uses the full gameplay arc. V2 changes the starting state or highlights a different payoff."
  },
  "cinematic": {
    "label": "Cinematic Intro",
    "hook": "Establish a character, object or location in a short scene, then match-cut into the playable action.",
    "production": "Maintain continuity between the opening subject and the gameplay. Reveal the interface before the first move.",
    "variants": "V1 uses a character-led opener. V2 cuts straight from the problem into gameplay."
  },
  "ugc": {
    "label": "Live Action / UGC",
    "hook": "Start with a short creator reaction or phone demonstration.",
    "production": "Use vertical framing and a legible phone display, then cut to a full-screen demo.",
    "variants": "V1 starts with creator commentary. V2 opens on the game and cuts to the creator’s reaction."
  },
  "montage": {
    "label": "Gameplay Montage",
    "hook": "Start with the clearest playable moment from the first sequence.",
    "production": "Give every sequence a readable objective and cut on a payoff or reset.",
    "variants": "V1 progresses in difficulty. V2 changes the order to open on the strongest action."
  },
  "voiceover": {
    "label": "Gameplay + Voiceover",
    "hook": "Open with a visible screw removal timed to a short spoken line.",
    "production": "Sync captions and voiceover to the unfolding visual sequence, leaving room for tactile unscrewing sounds.",
    "variants": "V1 uses the source pace. V2 tests a shorter voiceover with the same visual progression."
  }
};

const mechanics = {
  "structures": {
    "label": "Structure Dismantling",
    "rule": "Match each screw to an available color box and release the corresponding part when its last screw is removed.",
    "setup": "Show the assembled structure and an unobstructed outer screw.",
    "mid": "Expose interior layers by removing parts in order. Keep the spare slots and active boxes in view.",
    "end": "Reveal a distinct inner room or leave the structure partly assembled, as the concept calls for.",
    "twist": "Give the structure a new theme and choose a recognizable interior reveal.",
    "marks": [
      0,
      10,
      20
    ],
    "bg": "#dcebdc"
  },
  "layers": {
    "label": "Layered Object Reveal",
    "rule": "Remove matching screws from the outer layer of a model to expose the pieces beneath it.",
    "setup": "Show the full layered object and the first removable piece.",
    "mid": "Use successive removals to expose contrasting colors, materials or silhouettes.",
    "end": "Reveal the most recognizable hidden layer or stop with an inviting section still attached.",
    "twist": "Choose a new object with a recognizable outline and strongly contrasting interior layers.",
    "marks": [
      1,
      11,
      21
    ],
    "bg": "#eee1dd"
  },
  "ornaments": {
    "label": "Ornament Dismantling",
    "rule": "Sort colored screws to release the attached parts of a decorative model in sequence.",
    "setup": "Open with a readable ornament silhouette and accessible outlying screw.",
    "mid": "Release smaller elements first and expose the central parts with smooth physical motion.",
    "end": "Hold on a strong visual reveal before the final layer is removed.",
    "twist": "Use a different decorative object and give each detachable part a distinct movement.",
    "marks": [
      2,
      12,
      22
    ],
    "bg": "#e8e2ef"
  },
  "rescue": {
    "label": "Rescue Under Pressure",
    "rule": "Release restraints by removing their screws so the trapped character can reach safety.",
    "setup": "Show the trapped character, the blocked route and the first accessible restraint.",
    "mid": "Remove consecutive restraints and make the consequence of a blocked move or a shrinking time budget visible.",
    "end": "Show the rescue or cut on the last risky decision as specified by the brief.",
    "twist": "Change the obstacle arrangement while keeping the route and pressure readable.",
    "marks": [
      3,
      13,
      23
    ],
    "bg": "#f0e5d5"
  },
  "planks": {
    "label": "Plank Dismantling",
    "rule": "Sort the screws holding the visible planks and remove the freed planks to uncover the layer below.",
    "setup": "Open on a readable plank stack and a clearly tappable screw.",
    "mid": "Release planks one at a time and reveal a color or material change underneath.",
    "end": "Hold on the strongest plank reveal and show the next viable move.",
    "twist": "Contrast a neutral outer surface with a vivid interior.",
    "marks": [
      4,
      14,
      16
    ],
    "bg": "#dcebdc"
  },
  "gears": {
    "label": "Clockwork Reveal",
    "rule": "Unscrew connected clock components and planks to expose the next part of the mechanism.",
    "setup": "Establish the outer clockwork before moving to the first removable fastener.",
    "mid": "Expose moving gears in stages and show the relation between their fasteners.",
    "end": "Hold on the deepest mechanical reveal before the endcard.",
    "twist": "Place the clockwork in a new setting and redesign its visible layers.",
    "marks": [
      5,
      15,
      17
    ],
    "bg": "#eee1dd"
  },
  "containers": {
    "label": "Container and Loose Pieces",
    "rule": "Unscrew the container’s attached parts so loose pieces can shift, spill or become visible.",
    "setup": "Show the complete container, a glimpse of its contents and the first removable piece.",
    "mid": "Free successive parts and give the loose pieces a distinct physical reaction.",
    "end": "Reveal a final treat or keep some contents inside to preserve curiosity.",
    "twist": "Change the container and give its loose contents a different material and motion.",
    "marks": [
      6,
      8,
      18
    ],
    "bg": "#e8e2ef"
  },
  "softbody": {
    "label": "Soft-Body Release",
    "rule": "Finish removing a part’s screws before allowing the soft part to bend, fall or settle.",
    "setup": "Show a soft model intact with its fasteners clearly visible.",
    "mid": "Release a small soft piece, then build to a larger deformation.",
    "end": "Hold the largest release long enough for the material to settle.",
    "twist": "Choose a compressible object that deforms differently from the source model.",
    "marks": [
      7,
      9,
      19
    ],
    "bg": "#f0e5d5"
  }
};

const imageTypes = {
  "hook": {
    "label": "Opening Frame",
    "art": "Opening keyframe",
    "instruction": "Show the starting state, the objective and a clear visual cue for the first action."
  },
  "midpoint": {
    "label": "Midpoint / Payoff",
    "art": "Midpoint gameplay keyframe",
    "instruction": "Show the visible consequence of the previous action and what makes the next move possible."
  },
  "board": {
    "label": "Gameplay Layout",
    "art": "Gameplay layout reference",
    "instruction": "Show the full model, the currently removable screws, the available color boxes and spare storage."
  },
  "map": {
    "label": "Environment",
    "art": "Environment reference",
    "instruction": "Design a vertical scene with a clear foreground action and a readable route or objective."
  },
  "ugc": {
    "label": "UGC Scene",
    "art": "Live-action opening reference",
    "instruction": "Use natural phone framing, realistic light and an expressive gesture. Keep space for a readable phone display."
  }
};
