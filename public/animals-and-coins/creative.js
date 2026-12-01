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
  "reskin": {
    "label": "Gameplay Reskin",
    "hook": "Open on the signature move from the source run, framed by the new setting.",
    "production": "Preserve the source rules, pacing and camera readability. Keep the visual substitutions consistent across the route.",
    "variants": "V1 preserves the original route. V2 varies the theme or character presentation while preserving the game loop."
  }
};

const mechanics = {
  "bridges": {
    "label": "Plank Collection and Bridges",
    "rule": "Collect planks on the run and spend them to build bridges over gaps.",
    "setup": "Show the next gap and an accessible plank pickup.",
    "mid": "Build one bridge, then make the next crossing require a larger stack or a better pickup route.",
    "end": "Finish the final bridge or end just before a decisive crossing.",
    "twist": "Move the same collection and construction loop to a different environment.",
    "marks": [
      0,
      10,
      20
    ],
    "bg": "#dcebdc"
  },
  "race": {
    "label": "Race and Chase",
    "rule": "Track visible or implied rivals while the player collects resources and navigates the route.",
    "setup": "Establish the start line or chasing rival and show relative progress.",
    "mid": "Use an obstacle or route change to alter the gap between competitors.",
    "end": "Pay off the final lead change or hold on an unresolved finish.",
    "twist": "Change the competitors or course while keeping relative progress visible.",
    "marks": [
      1,
      11,
      21
    ],
    "bg": "#eee1dd"
  },
  "jump": {
    "label": "Jump Power and Gaps",
    "rule": "Build jump power through gates or objects and use it to clear a visible gap.",
    "setup": "Establish the landing platform and a first jump-power pickup.",
    "mid": "Increase the required jump distance and show how power changes the trajectory.",
    "end": "Pay off the longest jump or hold on the risky launch.",
    "twist": "Change how the player builds jump power while retaining a readable landing target.",
    "marks": [
      2,
      12,
      22
    ],
    "bg": "#e8e2ef"
  },
  "routes": {
    "label": "Route Choice",
    "rule": "Take a left or right branch after a crossing, with a different cost or reward on each route.",
    "setup": "Show two readable paths and the resource needed to reach them.",
    "mid": "Give one early choice an immediate consequence and stage a more difficult second choice.",
    "end": "Reveal the outcome on the chosen route.",
    "twist": "Change the visual cues that distinguish the safe route from the riskier one.",
    "marks": [
      3,
      13,
      23
    ],
    "bg": "#f0e5d5"
  },
  "gates": {
    "label": "Add and Subtract Gates",
    "rule": "Route the character through gates that change the resource total needed at the finish.",
    "setup": "Show the starting count and clearly legible gate values.",
    "mid": "Show both a gain and a setback and update the resource total at each gate.",
    "end": "Check the final total against the visible goal.",
    "twist": "Swap the resource and rearrange the positive and negative gates.",
    "marks": [
      4,
      14,
      16
    ],
    "bg": "#dcebdc"
  },
  "hazards": {
    "label": "Track Hazards",
    "rule": "Cross an obstacle that can obstruct the character or remove some of the collected resources.",
    "setup": "Show the baseline resource count before the first hazard.",
    "mid": "Make the obstacle’s effect clear and stage a visible recovery opportunity.",
    "end": "Finish at a crossing where the lost or recovered resource matters.",
    "twist": "Introduce a hazard with a readable warning and a consequence visible on the track.",
    "marks": [
      5,
      15,
      17
    ],
    "bg": "#eee1dd"
  },
  "reward": {
    "label": "Reward Reveal",
    "rule": "Collect enough resources or reach the right checkpoint to trigger a visible reward.",
    "setup": "Show what the character is collecting and introduce the target reward.",
    "mid": "Let progress build through several pickups and make the threshold easy to read.",
    "end": "Open the reward and hold on the character’s reaction or resulting state.",
    "twist": "Change the collectible, reward container and reveal animation together.",
    "marks": [
      6,
      8,
      18
    ],
    "bg": "#e8e2ef"
  },
  "upgrade": {
    "label": "Build or Upgrade a Kingdom",
    "rule": "Convert resources acquired on the run into a visible building or kingdom upgrade.",
    "setup": "Show the location before its upgrade and establish the first collectible.",
    "mid": "Connect each collection milestone to the upgrade meter or an intermediate build.",
    "end": "Reveal a recognizable before-and-after change at the location.",
    "twist": "Choose a new structure that visibly changes as the player completes the run.",
    "marks": [
      7,
      9,
      19
    ],
    "bg": "#f0e5d5"
  },
  "growth": {
    "label": "Object Growth",
    "rule": "Grow a rolling object through pickups or gates and use its size to clear the final challenge.",
    "setup": "Show the starting size and an obstacle requiring a larger object.",
    "mid": "Make gains and losses of size obvious before the next test.",
    "end": "Use the final object's size to resolve the crossing or reach the goal.",
    "twist": "Choose a new rolling object and a different way to show its size threshold.",
    "marks": [
      0,
      10,
      20
    ],
    "bg": "#dcebdc"
  },
  "chance": {
    "label": "Hidden Bonuses",
    "rule": "Reveal a hidden bonus or penalty after a gate choice, card selection or spin.",
    "setup": "Introduce the available choices and the resource that can change.",
    "mid": "Reveal a modifier, then show its immediate effect on the run.",
    "end": "Make the final choice determine whether the character reaches the reward.",
    "twist": "Change the indicator used to present hidden choices before the reveal.",
    "marks": [
      1,
      11,
      21
    ],
    "bg": "#eee1dd"
  },
  "escape": {
    "label": "Character Escape",
    "rule": "Establish a trapped character and use visible actions to open a route before a danger reaches them.",
    "setup": "Show the blocked escape and the approaching threat in the same scene.",
    "mid": "Clear the route step by step and make the consequences readable.",
    "end": "Show the escape or freeze on the final unresolved attempt.",
    "twist": "Replace the obstacle and rebuild the escape route around it.",
    "marks": [
      2,
      12,
      22
    ],
    "bg": "#e8e2ef"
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
    "instruction": "Show the animal, the next gate or gap, the visible track and the current resource count."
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
