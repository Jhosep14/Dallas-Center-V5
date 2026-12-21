import {
  projectRoot,
  sharedContentRoot,
  frontendPublicRoot,
  gameContentRoot,
} from "../../../../../../tools/content/paths.mjs";

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const stagingRoot = path.join(gameContentRoot("browser"), "staging");
const activeRoot = gameContentRoot("browser");
const assetRoot = path.join(frontendPublicRoot, "assets", "browser");
const files = [
  "a1-plus.json",
  "a2.json",
  "a2-plus.json",
  "b1.json",
  "b1-plus.json",
  "b2.json",
  "b2-plus.json",
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function escapeXml(value) {
  return String(value).replace(
    /[<>&"']/g,
    (character) =>
      ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        '"': "&quot;",
        "'": "&apos;",
      })[character],
  );
}

function hash(value) {
  let result = 2166136261;
  for (const character of value)
    result = Math.imul(result ^ character.charCodeAt(0), 16777619);
  return result >>> 0;
}

const palettes = [
  ["#16233d", "#4f83cc", "#ffd166", "#f7f2e8"],
  ["#173b3f", "#43aa8b", "#f9c74f", "#f4f1de"],
  ["#33243f", "#9b5de5", "#f15bb5", "#f8f4ff"],
  ["#3d2921", "#e76f51", "#f4a261", "#fff3df"],
  ["#1f3542", "#277da1", "#90be6d", "#f2f7f5"],
  ["#3c2634", "#b56576", "#eaac8b", "#fff4ed"],
];

function sceneFor(set) {
  const text = `${set.title} ${set.format} ${set.reading}`.toLowerCase();
  const tests = [
    [
      "nature",
      /forest|river|ocean|climate|weather|animal|garden|tree|wildlife|environment|mountain|island/,
    ],
    [
      "travel",
      /travel|train|road|journey|airport|bus|bicycle|transport|holiday|tourist|station/,
    ],
    [
      "learning",
      /school|student|teacher|learn|study|library|book|education|class/,
    ],
    [
      "technology",
      /technology|computer|digital|online|robot|phone|internet|data|device|science/,
    ],
    ["health", /health|doctor|hospital|exercise|food|sleep|wellbeing|medicine/],
    [
      "culture",
      /music|film|art|museum|history|language|festival|theatre|story/,
    ],
    [
      "community",
      /family|friend|community|team|people|neighbour|city|work|market/,
    ],
  ];
  return tests.find(([, pattern]) => pattern.test(text))?.[0] ?? "ideas";
}

function sceneArtwork(scene, variant, palette) {
  const [, accent, highlight, paper] = palette;
  const common = `<circle cx="950" cy="150" r="170" fill="${highlight}" opacity=".18"/><path d="M0 610 Q270 500 520 610 T1040 590 T1200 610 V720 H0Z" fill="${paper}" opacity=".12"/>`;
  const art = {
    nature:
      variant === "intro"
        ? `<path d="M110 590 310 210 485 590Zm240 0 220-450 250 450Z" fill="${accent}" opacity=".78"/><circle cx="885" cy="238" r="94" fill="${highlight}"/><path d="M690 610q85-260 170 0m-78-225h156" stroke="${paper}" stroke-width="28" fill="none" stroke-linecap="round"/>`
        : `<path d="M0 480q180-150 350 0t350 0t500 0v240H0Z" fill="${accent}" opacity=".62"/><path d="M90 540q250-190 520 15t500-20" fill="none" stroke="${highlight}" stroke-width="24"/><g fill="${paper}"><circle cx="250" cy="255" r="72"/><circle cx="470" cy="315" r="90"/><circle cx="800" cy="245" r="66"/></g>`,
    travel:
      variant === "intro"
        ? `<path d="M130 535h770l145 75H80Z" fill="${paper}" opacity=".26"/><path d="M260 470h510l120 65H165Z" fill="${accent}"/><circle cx="330" cy="548" r="55" fill="${highlight}"/><circle cx="750" cy="548" r="55" fill="${highlight}"/><path d="M400 350 900 180l-70 120-390 135Z" fill="${paper}"/>`
        : `<path d="M80 650Q330 310 610 650T1120 560" fill="none" stroke="${paper}" stroke-width="34" stroke-dasharray="18 22"/><g fill="${accent}"><rect x="190" y="210" width="190" height="130" rx="28"/><rect x="750" y="280" width="260" height="150" rx="28"/></g><circle cx="285" cy="275" r="25" fill="${highlight}"/>`,
    learning:
      variant === "intro"
        ? `<path d="M145 225h390v350H145q100-75 195 0 95-75 195 0V225q-100-55-195 30-95-85-195-30Z" fill="${paper}"/><path d="M340 255v315" stroke="${accent}" stroke-width="9"/><circle cx="860" cy="350" r="155" fill="${accent}"/><path d="m795 355 50 50 95-115" fill="none" stroke="${highlight}" stroke-width="28"/>`
        : `<g transform="translate(110 170)"><rect width="420" height="390" rx="34" fill="${paper}"/><path d="M65 95h290M65 165h240M65 235h275M65 305h185" stroke="${accent}" stroke-width="18" stroke-linecap="round"/></g><path d="M715 210h270v330H715Z" fill="${accent}"/><path d="m770 310 65-65 95 95-65 65Z" fill="${highlight}"/>`,
    technology:
      variant === "intro"
        ? `<rect x="115" y="170" width="590" height="385" rx="42" fill="${paper}"/><rect x="165" y="220" width="490" height="265" rx="18" fill="${accent}"/><path d="M410 555v70m-125 0h250" stroke="${highlight}" stroke-width="30"/><g fill="${highlight}"><circle cx="850" cy="230" r="38"/><circle cx="1000" cy="375" r="38"/><circle cx="815" cy="510" r="38"/></g><path d="m850 230 150 145-185 135" fill="none" stroke="${paper}" stroke-width="16"/>`
        : `<g fill="none" stroke="${paper}" stroke-width="18"><path d="M110 190h310v170h270v180h390"/><path d="M250 610V440h210V245h310V120"/></g><g fill="${accent}" stroke="${highlight}" stroke-width="12"><circle cx="110" cy="190" r="48"/><circle cx="420" cy="360" r="48"/><circle cx="690" cy="540" r="48"/><circle cx="770" cy="120" r="48"/></g>`,
    health:
      variant === "intro"
        ? `<circle cx="375" cy="355" r="220" fill="${paper}"/><path d="M330 210h90v100h100v90H420v100h-90V400H230v-90h100Z" fill="${accent}"/><path d="M690 455q85-240 170 0t170 0" fill="none" stroke="${highlight}" stroke-width="30"/>`
        : `<path d="M120 410h190l65-150 100 300 100-220 70 70h430" fill="none" stroke="${paper}" stroke-width="28" stroke-linejoin="round"/><circle cx="930" cy="230" r="125" fill="${accent}"/><path d="M930 165v130m-65-65h130" stroke="${highlight}" stroke-width="30"/>`,
    culture:
      variant === "intro"
        ? `<rect x="100" y="175" width="430" height="390" rx="28" fill="${paper}"/><circle cx="315" cy="340" r="92" fill="${accent}"/><path d="m180 495 125-115 80 65 70-85" fill="none" stroke="${highlight}" stroke-width="25"/><path d="M775 180v285q0 85-85 85t-85-70q0-70 100-70V180Z" fill="${highlight}"/>`
        : `<path d="M130 560V290l230-120 230 120v270Zm560 0V240l190-95 190 95v320Z" fill="${paper}" opacity=".85"/><g fill="${accent}"><rect x="200" y="345" width="80" height="215"/><rect x="390" y="345" width="80" height="215"/><rect x="760" y="305" width="70" height="255"/><rect x="930" y="305" width="70" height="255"/></g>`,
    community:
      variant === "intro"
        ? `<g fill="${paper}"><circle cx="300" cy="250" r="90"/><circle cx="600" cy="210" r="90"/><circle cx="900" cy="275" r="90"/></g><g fill="${accent}"><path d="M135 575q15-220 165-220t165 220Z"/><path d="M435 575q15-260 165-260t165 260Z"/><path d="M735 575q15-205 165-205t165 205Z"/></g>`
        : `<path d="M90 560 310 330l150 145 220-280 430 365Z" fill="${paper}" opacity=".88"/><g fill="${accent}"><rect x="180" y="450" width="150" height="110"/><rect x="525" y="390" width="180" height="170"/><rect x="835" y="420" width="175" height="140"/></g><circle cx="625" cy="250" r="62" fill="${highlight}"/>`,
    ideas:
      variant === "intro"
        ? `<circle cx="420" cy="315" r="205" fill="${paper}"/><path d="M420 160c-92 0-150 65-150 142 0 57 31 92 78 126v82h144v-82c47-34 78-69 78-126 0-77-58-142-150-142Z" fill="${accent}"/><path d="M350 555h140" stroke="${highlight}" stroke-width="25"/><g fill="${paper}"><circle cx="820" cy="220" r="42"/><circle cx="970" cy="350" r="42"/><circle cx="780" cy="500" r="42"/></g>`
        : `<g fill="none" stroke="${paper}" stroke-width="23"><path d="M130 530 390 190l245 310 185-250 260 280"/><circle cx="390" cy="190" r="70"/><circle cx="635" cy="500" r="70"/><circle cx="820" cy="250" r="70"/></g><g fill="${highlight}"><circle cx="390" cy="190" r="25"/><circle cx="635" cy="500" r="25"/><circle cx="820" cy="250" r="25"/></g>`,
  }[scene];
  return `${common}${art}`;
}

function svgFor(set, variant) {
  const value = hash(`${set.set_id}:${variant}`);
  const palette = palettes[value % palettes.length];
  const [background, accent] = palette;
  const title = escapeXml(set.title);
  const label =
    variant === "intro" ? "Preview the context" : "Read and investigate";
  const scene = sceneFor(set);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720" role="img" aria-labelledby="title desc">
  <title id="title">${title} — ${label}</title><desc id="desc">An original ${scene} illustration for the Browser reading ${title}.</desc>
  <rect width="1200" height="720" fill="${background}"/><rect x="28" y="28" width="1144" height="664" rx="42" fill="none" stroke="${accent}" stroke-width="3" opacity=".45"/>
  ${sceneArtwork(scene, variant, palette)}
  <g font-family="system-ui, -apple-system, sans-serif"><text x="72" y="90" fill="${palette[3]}" font-size="22" font-weight="700" letter-spacing="3">BROWSER · ${escapeXml(set.target_reading_level)}</text><text x="72" y="650" fill="${palette[3]}" font-size="34" font-weight="800">${title}</text><text x="1128" y="650" fill="${palette[3]}" font-size="18" text-anchor="end" opacity=".78">${label}</text></g>
</svg>\n`;
}

await fs.mkdir(assetRoot, { recursive: true });
const activeFiles = [];
let setCount = 0;
let questionCount = 0;
let imageCount = 0;

for (const fileName of files) {
  const staging = JSON.parse(
    await fs.readFile(path.join(stagingRoot, fileName), "utf8"),
  );
  assert(
    staging.total_sets === 20,
    `${fileName} does not contain 20 readings.`,
  );
  for (const block of staging.blocks) {
    assert(
      block.sets.length === 5,
      `${fileName} block ${block.block} does not contain five readings.`,
    );
    for (const set of block.sets) {
      assert(
        set.questions.length === 6,
        `${set.set_id} does not contain six questions.`,
      );
      const introName = `${set.set_id}-intro.svg`;
      const readingName = `${set.set_id}-reading.svg`;
      await Promise.all([
        fs.writeFile(path.join(assetRoot, introName), svgFor(set, "intro")),
        fs.writeFile(path.join(assetRoot, readingName), svgFor(set, "reading")),
      ]);
      set.images = {
        status: "ready",
        must_be_distinct_and_relevant: true,
        introduction_image: {
          asset_id: `${set.set_id}-intro`,
          src: `/assets/browser/${introName}`,
          alt: `Illustrated introduction to ${set.title}.`,
          caption: `Preview illustration for “${set.title}”.`,
          creator: "Dallas Center Games",
          license: "Original project asset",
        },
        reading_image: {
          asset_id: `${set.set_id}-reading`,
          src: `/assets/browser/${readingName}`,
          alt: `Illustrated reading scene for ${set.title}.`,
          caption: `Reading illustration for “${set.title}”.`,
          creator: "Dallas Center Games",
          license: "Original project asset",
        },
      };
      set.review_status = "approved_for_runtime";
      setCount += 1;
      questionCount += set.questions.length;
      imageCount += 2;
    }
  }
  const active = {
    ...staging,
    schema_version: "browser-reading-runtime-v1",
    review_status: "approved_for_runtime",
    manual_approval_required: false,
    mapping_status: "approved_and_registered_at_runtime",
    progression: {
      reading_pass_threshold: 0.8,
      required_correct_answers: 5,
      total_questions: 6,
      readings_required_per_block: 4,
      readings_per_block: 5,
    },
  };
  const destination = path.join(
    activeRoot,
    fileName.replace(/\.json$/, ""),
    "browser.json",
  );
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeFile(destination, `${JSON.stringify(active, null, 2)}\n`);
  activeFiles.push(path.relative(projectRoot, destination));
}

assert(setCount === 140, `Expected 140 readings; received ${setCount}.`);
assert(
  questionCount === 840,
  `Expected 840 questions; received ${questionCount}.`,
);
assert(imageCount === 280, `Expected 280 images; received ${imageCount}.`);

const manifest = {
  schema_version: "browser-runtime-manifest-v1",
  status: "approved_and_playable",
  game_key: "browser",
  previous_game_key: "recall",
  active_files: activeFiles,
  totals: {
    levels: files.length,
    sets: setCount,
    questions: questionCount,
    images: imageCount,
  },
  distribution: {
    sets_per_level: 20,
    sets_per_block: 5,
    questions_per_set: 6,
    images_per_set: 2,
  },
  progression: {
    reading_pass_threshold: 0.8,
    required_correct_answers: 5,
    total_questions: 6,
    readings_required_per_block: 4,
    readings_per_block: 5,
  },
  logos: ["/games/browser-lm.webp", "/games/browser-dm.webp"],
  runtime_registration: true,
};
await fs.writeFile(
  path.join(stagingRoot, "runtime-manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
);
console.log(JSON.stringify(manifest, null, 2));
