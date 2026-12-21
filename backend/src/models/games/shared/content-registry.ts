import a1PlusBrowser from "../browser/content/a1-plus/browser.json";
import a2PlusBrowser from "../browser/content/a2-plus/browser.json";
import a2Browser from "../browser/content/a2/browser.json";
import b1PlusBrowser from "../browser/content/b1-plus/browser.json";
import b1Browser from "../browser/content/b1/browser.json";
import b2PlusBrowser from "../browser/content/b2-plus/browser.json";
import b2Browser from "../browser/content/b2/browser.json";
import a1PlusConnections from "../connections/content/a1-plus/connections.json";
import a1Connections from "../connections/content/a1/connections.json";
import a2PlusConnections from "../connections/content/a2-plus/connections.json";
import a2Connections from "../connections/content/a2/connections.json";
import b1PlusConnections from "../connections/content/b1-plus/connections.json";
import b1Connections from "../connections/content/b1/connections.json";
import b2PlusConnections from "../connections/content/b2-plus/connections.json";
import b2Connections from "../connections/content/b2/connections.json";
import a1PlusDeepVocabulary from "../deep-vocabulary/content/a1-plus/deep-vocabulary.json";
import a1DeepVocabulary from "../deep-vocabulary/content/a1/deep-vocabulary.json";
import a2PlusDeepVocabulary from "../deep-vocabulary/content/a2-plus/deep-vocabulary.json";
import a2DeepVocabulary from "../deep-vocabulary/content/a2/deep-vocabulary.json";
import b1PlusDeepVocabulary from "../deep-vocabulary/content/b1-plus/deep-vocabulary.json";
import b1DeepVocabulary from "../deep-vocabulary/content/b1/deep-vocabulary.json";
import b2PlusDeepVocabulary from "../deep-vocabulary/content/b2-plus/deep-vocabulary.json";
import b2DeepVocabulary from "../deep-vocabulary/content/b2/deep-vocabulary.json";
import a1PlusHiddenWords from "../hidden-words/content/a1-plus/hidden-words.json";
import a1HiddenWords from "../hidden-words/content/a1/hidden-words.json";
import a2PlusHiddenWords from "../hidden-words/content/a2-plus/hidden-words.json";
import a2HiddenWords from "../hidden-words/content/a2/hidden-words.json";
import b1PlusHiddenWords from "../hidden-words/content/b1-plus/hidden-words.json";
import b1HiddenWords from "../hidden-words/content/b1/hidden-words.json";
import b2PlusHiddenWords from "../hidden-words/content/b2-plus/hidden-words.json";
import b2HiddenWords from "../hidden-words/content/b2/hidden-words.json";
import a1PlusProcessingInformation from "../processing-information/content/a1-plus/processing-information.json";
import a2PlusProcessingInformation from "../processing-information/content/a2-plus/processing-information.json";
import a2ProcessingInformation from "../processing-information/content/a2/processing-information.json";
import b1PlusProcessingInformation from "../processing-information/content/b1-plus/processing-information.json";
import b1ProcessingInformation from "../processing-information/content/b1/processing-information.json";
import b2PlusProcessingInformation from "../processing-information/content/b2-plus/processing-information.json";
import b2ProcessingInformation from "../processing-information/content/b2/processing-information.json";
import a2PlusSpellingBee from "../spelling-bee/content/a2-plus/spelling-bee.json";
import a2SpellingBee from "../spelling-bee/content/a2/spelling-bee.json";
import b1PlusSpellingBee from "../spelling-bee/content/b1-plus/spelling-bee.json";
import b1SpellingBee from "../spelling-bee/content/b1/spelling-bee.json";
import b2PlusSpellingBee from "../spelling-bee/content/b2-plus/spelling-bee.json";
import b2SpellingBee from "../spelling-bee/content/b2/spelling-bee.json";
import {
  resolveSpellingSet,
  type SpellingSourceSet,
} from "../spelling-bee/level-window.mjs";
import a1PlusStrands from "../strands/content/a1-plus/strands.json";
import a1Strands from "../strands/content/a1/strands.json";
import a2PlusStrands from "../strands/content/a2-plus/strands.json";
import a2Strands from "../strands/content/a2/strands.json";
import b1PlusStrands from "../strands/content/b1-plus/strands.json";
import b1Strands from "../strands/content/b1/strands.json";
import b2PlusStrands from "../strands/content/b2-plus/strands.json";
import b2Strands from "../strands/content/b2/strands.json";
import a1PlusGrammar from "../the-grammar/content/a1-plus/the-grammar.json";
import a1Grammar from "../the-grammar/content/a1/the-grammar.json";
import a2PlusGrammar from "../the-grammar/content/a2-plus/the-grammar.json";
import a2Grammar from "../the-grammar/content/a2/the-grammar.json";
import b1PlusGrammar from "../the-grammar/content/b1-plus/the-grammar.json";
import b1Grammar from "../the-grammar/content/b1/the-grammar.json";
import b2PlusGrammar from "../the-grammar/content/b2-plus/the-grammar.json";
import b2Grammar from "../the-grammar/content/b2/the-grammar.json";
import a2PlusWordle from "../wordle/content/a2-plus/wordle.json";
import a2Wordle from "../wordle/content/a2/wordle.json";
import b1PlusWordle from "../wordle/content/b1-plus/wordle.json";
import b1Wordle from "../wordle/content/b1/wordle.json";
import b2PlusWordle from "../wordle/content/b2-plus/wordle.json";
import b2Wordle from "../wordle/content/b2/wordle.json";
import a1A2VocabularyCatalog from "./content/vocabulary-catalog.json";
import type { ProgressionLevel, VocabularyGameCode } from "./vocabulary.types";

export {
  GAME_ELIGIBILITY,
  getGameContentLevels,
  isGameCode,
} from "./eligibility";
export type { VocabularyGameCode as GameCode } from "./vocabulary.types";

type ReviewSet = {
  set_id: string;
  block: number;
  progression_units: number[];
  source_unit_ids: string[];
  [key: string]: unknown;
};

type ReviewFile = {
  schema_version: string;
  review_status: string;
  game_key: VocabularyGameCode;
  level: ProgressionLevel;
  source_book_id: string;
  source_book_title: string;
  sets_per_block: number;
  blocks: Array<{
    block: number;
    progression_units: number[];
    sets: ReviewSet[];
  }>;
};

const reviewFiles = [
  a1Connections,
  a1DeepVocabulary,
  a1HiddenWords,
  a1Strands,
  a1Grammar,
  a1PlusConnections,
  a1PlusDeepVocabulary,
  a1PlusHiddenWords,
  a1PlusStrands,
  a1PlusGrammar,
  a1PlusBrowser,
  a1PlusProcessingInformation,
  a2Connections,
  a2DeepVocabulary,
  a2HiddenWords,
  a2SpellingBee,
  a2Strands,
  a2Grammar,
  a2Wordle,
  a2Browser,
  a2ProcessingInformation,
  a2PlusConnections,
  a2PlusDeepVocabulary,
  a2PlusHiddenWords,
  a2PlusSpellingBee,
  a2PlusStrands,
  a2PlusGrammar,
  a2PlusWordle,
  a2PlusBrowser,
  a2PlusProcessingInformation,
  b1Connections,
  b1DeepVocabulary,
  b1HiddenWords,
  b1SpellingBee,
  b1Strands,
  b1Grammar,
  b1Wordle,
  b1Browser,
  b1ProcessingInformation,
  b1PlusConnections,
  b1PlusDeepVocabulary,
  b1PlusHiddenWords,
  b1PlusSpellingBee,
  b1PlusStrands,
  b1PlusGrammar,
  b1PlusWordle,
  b1PlusBrowser,
  b1PlusProcessingInformation,
  b2Connections,
  b2DeepVocabulary,
  b2HiddenWords,
  b2SpellingBee,
  b2Strands,
  b2Grammar,
  b2Wordle,
  b2Browser,
  b2ProcessingInformation,
  b2PlusConnections,
  b2PlusDeepVocabulary,
  b2PlusHiddenWords,
  b2PlusSpellingBee,
  b2PlusStrands,
  b2PlusGrammar,
  b2PlusWordle,
  b2PlusBrowser,
  b2PlusProcessingInformation,
] as unknown as ReviewFile[];

const registry = new Map(
  reviewFiles.map((file) => [`${file.game_key}:${file.level}`, file]),
);
const bannerColors = ["#f7d774", "#abd8c6", "#c8b6e8", "#efad92"];
const hiddenStageNames = ["Scout", "Keeper", "Guide", "Archivist"];
const hiddenStageColors = ["#f2c94c", "#66c9bd", "#8fa9ff", "#d49be8"];
const vocabularyTopicsByUnit: Record<string, string> = {
  "voices-elementary-a2-unit-01": "identity, countries and nationalities",
  "voices-elementary-a2-unit-02": "people, relationships and clothing",
  "voices-elementary-a2-unit-03": "hobbies, housework and fitness",
  "voices-elementary-a2-unit-04": "homes and household features",
  "voices-elementary-a2-unit-05": "describing places",
  "voices-elementary-a2-unit-06": "travel and holidays",
  "voices-elementary-a2-unit-07": "everyday objects and possessions",
  "voices-elementary-a2-unit-08": "stories and past time",
  "voices-elementary-a2-unit-09": "rail travel",
  "voices-elementary-a2-unit-10": "skills and problem-solving",
  "voices-elementary-a2-unit-11": "weather and extreme conditions",
  "voices-elementary-a2-unit-12": "future plans and time",
  "gateway-a2-proposed-a2plus-unit-00": "school, family and descriptions",
  "gateway-a2-proposed-a2plus-unit-01": "routines, free time and town",
  "gateway-a2-proposed-a2plus-unit-02": "home and housework",
  "gateway-a2-proposed-a2plus-unit-03": "body, physical activity and sport",
  "gateway-a2-proposed-a2plus-unit-04": "travel and holidays",
  "gateway-a2-proposed-a2plus-unit-05": "jobs, work and the arts",
  "gateway-a2-proposed-a2plus-unit-06": "food and eating",
  "gateway-a2-proposed-a2plus-unit-07": "animals, nature and weather",
  "gateway-a2-proposed-a2plus-unit-08": "people, feelings and social problems",
  "gateway-a2-proposed-a2plus-unit-09": "clothes, accessories and shopping",
  "gateway-a2-proposed-a2plus-unit-10": "inventions and technology",
  "ready-b1-preliminary-unit-01": "clothing, fashion and time",
  "ready-b1-preliminary-unit-02": "leisure, emotions and clothing websites",
  "ready-b1-preliminary-unit-03": "food, cooking, containers and amounts",
  "ready-b1-preliminary-unit-04": "live entertainment and social media",
  "ready-b1-preliminary-unit-05": "nature, wildlife and environmental issues",
  "ready-b1-preliminary-unit-06": "travel, holidays and descriptions",
  "ready-b1-preliminary-unit-07": "jobs, careers and applications",
  "ready-b1-preliminary-unit-08": "sports, competition and fair play",
  "ready-b1-preliminary-unit-09": "student life and different ways of studying",
  "ready-b1-preliminary-unit-10": "health, treatment and describing intensity",
  "ready-b1-preliminary-unit-11": "buildings, household objects and chores",
  "ready-b1-preliminary-unit-12": "computers, devices, change and invention",
  "gateway-b1plus-unit-01": "appearance, personality and personal profiles",
  "gateway-b1plus-unit-02": "transport, travel and accommodation",
  "gateway-b1plus-unit-03": "homes, places and city descriptions",
  "gateway-b1plus-unit-04": "food, meals and sustainable eating",
  "gateway-b1plus-unit-05": "school subjects, study and education rules",
  "gateway-b1plus-unit-06": "everyday technology and operating devices",
  "gateway-b1plus-unit-07": "sports, equipment, scoring and venues",
  "gateway-b1plus-unit-08": "artists, visual arts and performing arts",
  "gateway-b1plus-unit-09": "countries, national identity and government",
  "gateway-b1plus-unit-10": "shops, online shopping and money",
  "ready-b2-first-unit-01": "lifestyles, clothing and everyday behaviour",
  "ready-b2-first-unit-02": "music, sport and competition",
  "ready-b2-first-unit-03": "technology and changes in education and life",
  "ready-b2-first-unit-04": "films, stories and reviews",
  "ready-b2-first-unit-05": "work, careers and responsibilities",
  "ready-b2-first-unit-06": "relationships and describing people",
  "ready-b2-first-unit-07": "shopping, consumer behaviour and places",
  "ready-b2-first-unit-08": "travel, holidays and urban transport",
  "ready-b2-first-unit-09": "mysteries, survival stories and imagination",
  "ready-b2-first-unit-10": "crime, investigation and punishment",
  "ready-b2-first-unit-11": "weather and global environmental issues",
  "ready-b2-first-unit-12": "food, health and wellbeing",
  "gateway-b2plus-unit-01": "human interaction, communication and behaviour",
  "gateway-b2plus-unit-02": "cars, roads, driving and safety",
  "gateway-b2plus-unit-03": "the mind, intelligence and learning",
  "gateway-b2plus-unit-04": "science, technology, causes and consequences",
  "gateway-b2plus-unit-05":
    "minor offences, punishment and social responsibility",
  "gateway-b2plus-unit-06": "accommodation, homes and cities",
  "gateway-b2plus-unit-07": "advertising, selling, clothes and fashion",
  "gateway-b2plus-unit-08": "adventure, risk and emotions",
  "gateway-b2plus-unit-09": "careers, work experience and personal development",
  "gateway-b2plus-unit-10":
    "language, global communication and cultural understanding",
};

type VocabularyCatalogTerm = {
  english: string;
  lexical_relation?: { usable?: boolean; clue?: string };
};

const lowerLevelDefinitionHints = new Map(
  (a1A2VocabularyCatalog.terms as VocabularyCatalogTerm[])
    .filter(
      (term) => term.lexical_relation?.usable && term.lexical_relation.clue,
    )
    .map(
      (term) =>
        [
          term.english.toLowerCase(),
          `A word meaning “${term.lexical_relation?.clue}”.`,
        ] as const,
    ),
);

// Learner-facing definitions replace the old broad topic labels. The lexical
// relations above fill many A2/A2+ terms; this map covers recurring B1–B2+
// targets and the words used in the visible review rounds.
const spellingDefinitionHints: Record<string, string> = {
  pencil: "A tool for writing or drawing with a thin graphite core.",
  plain: "Simple and not decorated; without special features.",
  palace: "A large, impressive home where a king or queen may live.",
  cap: "A soft hat with a flat part at the front.",
  belt: "A strip worn around the waist to hold clothes in place.",
  bracelet: "A piece of jewellery worn around the wrist.",
  handbag: "A small bag used for carrying personal things.",
  scarf: "A long piece of cloth worn around the neck for warmth or style.",
  sunglasses:
    "Glasses with dark lenses that protect the eyes from bright light.",
  fit: "To be the right size or shape for someone or something.",
  wear: "To have clothes, shoes or jewellery on your body.",
  costume:
    "A set of clothes worn to look like a particular person or character.",
  audience: "The people watching or listening to a performance.",
  review:
    "A report that gives an opinion about a film, book, product or event.",
  success: "The achievement of what you wanted or planned.",
  cave: "A large natural hole in the side of a hill or underground.",
  cliff: "A high, steep side of rock, often beside the sea.",
  forest: "A large area covered mainly by trees.",
  stream: "A small, narrow river.",
  valley: "A low area of land between hills or mountains.",
  waterfall: "Water falling over a high edge of rock.",
  ancient: "Very old; from a time long ago.",
  chef: "A professional cook, especially the main cook in a restaurant.",
  dentist: "A person who looks after people's teeth.",
  nurse: "A trained person who cares for sick or injured people.",
  reporter:
    "A person who collects information and writes or speaks about news.",
  lawyer: "A person trained to advise people about the law.",
  prescription: "A doctor's written instruction for medicine or treatment.",
  armchair: "A comfortable chair with supports for your arms.",
  cupboard: "A piece of furniture with shelves or doors for storing things.",
  drawers: "Parts of furniture that slide out and hold stored items.",
  fridge: "A kitchen appliance that keeps food and drinks cold.",
  sofa: "A long, comfortable seat for two or more people.",
  wardrobe: "A tall piece of furniture for storing clothes.",
  stocky: "Short and strongly built.",
  thin: "Having little fat on the body; not broad or thick.",
  attractive: "Pleasant to look at or interesting to other people.",
  cute: "Pleasant and appealing, often in a small or charming way.",
  bald: "Having little or no hair on the head.",
  moustache: "Hair growing above a man's upper lip.",
  bungalow: "A house with only one level.",
  cottage: "A small house, often in the countryside.",
  mansion: "A very large and impressive house.",
  arrivals: "People or vehicles reaching a place, or the area for them.",
  luggage: "Bags and cases carried when travelling.",
  fare: "The money paid for a journey on public transport.",
  campsite: "A place where people stay in tents or caravans.",
  hostel: "Cheap accommodation where travellers may share rooms.",
  baked: "Cooked in an oven.",
  boiled: "Cooked in water that is very hot and bubbling.",
  fried: "Cooked in hot oil or fat.",
  raw: "Not cooked.",
  rotten: "Decayed and no longer good to eat or use.",
  tasty: "Having a pleasant flavour.",
  button: "A small control that you press to operate something.",
  slot: "A narrow opening for putting something into.",
  socket: "A place in a wall where a plug connects to electricity.",
  assessment: "A test or judgement of someone's ability or work.",
  assignment: "A piece of work given to a student or worker.",
  essay: "A short piece of writing about a subject.",
  research: "A careful study to discover new facts or information.",
  translator: "A person who changes words into another language.",
  choreographer: "A person who creates the movements for a dance.",
  composer: "A person who writes music.",
  drummer: "A musician who plays drums.",
  guitarist: "A musician who plays the guitar.",
  painter: "An artist who creates pictures with paint.",
  singer: "A person who uses their voice to make music.",
  concert: "A live performance of music for an audience.",
  plot: "The main series of events in a story or film.",
  stage: "The raised area where performers act or play music.",
  tune: "A series of musical notes that forms a melody.",
  bargain: "Something bought for less money than it is usually worth.",
  browse: "To look through things without deciding to buy or choose one.",
  cart: "A small vehicle or basket used for carrying shopping.",
  checkout: "The place where you pay for goods in a shop.",
  consumer: "A person who buys or uses goods and services.",
  deliver: "To take something to a person or place.",
  package: "A parcel wrapped so that it can be sent or carried.",
  purchase: "Something that you buy, or the act of buying it.",
  queue: "A line of people waiting for something.",
  receipt: "A written record showing that payment has been made.",
  refund:
    "Money given back after something is returned or a service is cancelled.",
  replace: "To put a new thing where an old one was.",
  sale: "A period when goods are offered at lower prices.",
  baggy: "Loose and larger than the body needs.",
  trendy: "Very fashionable and popular at the moment.",
  smart: "Neat and stylish in appearance.",
  smartphone: "A mobile phone that can use apps and the internet.",
  desktop: "A computer designed to stay on a desk rather than be carried.",
  headset: "Headphones with a microphone attached.",
  playlist: "A list of songs chosen to play one after another.",
  landline:
    "A telephone connected to a fixed line rather than a mobile network.",
  soundtrack: "The music used in a film, programme or game.",
  sequel: "A film, book or story that continues an earlier one.",
  scene: "A part of a film, play or story that happens in one place or time.",
  convincing: "Believable enough to make people accept or trust it.",
  gripping: "So interesting or exciting that it holds your attention.",
  amusing: "Funny or entertaining.",
  critic:
    "A person who gives informed opinions about art, films, books or performances.",
  ambitious: "Wanting to achieve something difficult or important.",
  reliable: "Able to be trusted to work well or do what is expected.",
  sociable: "Enjoying meeting and spending time with other people.",
  sincere: "Honest and genuine, rather than pretending.",
  neglected: "Not cared for properly.",
  prosperous: "Successful and having plenty of money or resources.",
  burglary: "The crime of entering a building illegally to steal.",
  burglar: "A person who enters a building illegally to steal.",
  mugging: "An attack on a person in order to steal from them.",
  shoplifting: "Stealing goods from a shop.",
  vandalism: "Deliberate damage to buildings or property.",
  chew: "To crush food with your teeth before swallowing it.",
  sip: "To drink a small amount slowly.",
  gulp: "To swallow a drink quickly and in large amounts.",
  "stomach ache": "Pain in the area of the stomach.",
  "sore throat": "Pain or irritation in the throat.",
  "runny nose": "A nose that produces a lot of liquid.",
  gasp: "To breathe in suddenly because of surprise, pain or fear.",
  groan: "To make a low sound showing pain, tiredness or annoyance.",
  mutter: "To speak quietly so that it is difficult to hear the words.",
  shriek: "To make a very loud, high cry.",
  sigh: "To breathe out slowly and audibly.",
  whine: "To complain in an annoying high voice.",
  whisper: "To speak very quietly.",
  yell: "To shout loudly.",
  motorway: "A wide public road built for fast traffic.",
  "pile-up": "A road accident involving several vehicles.",
  "road sign":
    "A sign beside a road that gives drivers information or instructions.",
  roundabout: "A circular road junction where traffic moves around a centre.",
  landlord: "A person who owns a property and rents it to others.",
  flatmate: "A person who shares a flat or apartment with someone.",
  villa: "A large house, often used for holidays.",
  bustling: "Full of busy activity and people moving around.",
  cosmopolitan: "Including people or influences from many different countries.",
  picturesque: "Visually attractive like a picture.",
  tranquil: "Calm and peaceful.",
  advert: "A public message that tries to make people buy or use something.",
  billboard: "A large sign used for advertising in a public place.",
  brochure: "A small booklet giving information about something.",
  flyer: "A small sheet of paper used to advertise something.",
  influencer:
    "A person whose online activity affects what others think or buy.",
  logo: "A design or symbol that identifies a company or organisation.",
  slogan: "A short, memorable phrase used in advertising or politics.",
  affordable: "Cheap enough for most people to pay for.",
  chic: "Fashionably elegant.",
  outfit: "A set of clothes worn together.",
  patterned: "Having a repeated design or decoration.",
  vintage: "From an earlier period and valued for its style or quality.",
  applicant: "A person who formally asks for a job, place or opportunity.",
  intern: "A student or trainee gaining work experience.",
  "minimum wage": "The lowest legal amount that an employer can pay a worker.",
  "work placement": "A period of temporary work experience.",
  "back up": "To support a person, idea or statement.",
  "bring up": "To mention a subject in conversation.",
  "cut in": "To interrupt someone who is speaking.",
  "point out": "To draw attention to something.",
  "spell out": "To explain something clearly and fully.",
};

Object.assign(spellingDefinitionHints, {
  address: "The details of where a person lives or a place is located.",
  apple:
    "A round fruit with firm flesh and a skin that may be red, green or yellow.",
  chilli: "A small hot-tasting pepper used to add heat to food.",
  snowing: "With soft white pieces of frozen water falling from the sky.",
  board: "A flat piece of wood or another hard material.",
  glad: "Feeling pleased and happy about something.",
  make: "To create, build or prepare something.",
  back: "The part of the body opposite the chest and stomach.",
  bake: "To cook food using dry heat in an oven.",
  beach: "An area of sand or small stones beside the sea or a lake.",
  book: "A set of written or printed pages joined together.",
  bridge:
    "A structure built over a river, road or railway so people can cross.",
  cake: "A sweet food made from flour, eggs and other ingredients and baked.",
  calendar: "A chart that shows the days, weeks and months of a year.",
  camera: "A device used to take photographs or make videos.",
  charger: "A device used to put electrical power into a battery.",
  check: "To examine something to make sure it is correct or safe.",
  clear: "Easy to understand, see or hear.",
  click: "To press a computer mouse button or a link.",
  clock: "A device that shows the time.",
  coffee: "A hot drink made from roasted coffee beans.",
  cold: "Having a low temperature; not warm.",
  danger: "The possibility that someone may be hurt or harmed.",
  decide: "To choose what to do after thinking about it.",
  degree:
    "A qualification from a university, or a unit for measuring temperature or angles.",
  delayed: "Happening later than planned.",
  desert: "A very dry area with little rain and few plants.",
  dessert: "Sweet food eaten at the end of a meal.",
  discuss: "To talk about something with another person or group.",
  dressed: "Wearing clothes.",
  earring: "A piece of jewellery worn on the ear.",
  engine: "A machine that uses energy to make a vehicle or machine move.",
  face: "The front part of a person's head.",
  garage: "A building or space where a vehicle is kept.",
  glove: "A covering for the hand with separate parts for the fingers.",
  hall: "A passage inside a building that leads to rooms.",
  happen: "To take place or occur.",
  horror: "A story or film made to frighten people.",
  jumper: "A knitted piece of clothing worn on the upper body.",
  kick: "To hit something with the foot.",
  lamp: "A device that produces light.",
  leave: "To go away from a place.",
  licence: "An official document giving permission to do something.",
  look: "To direct your eyes towards something.",
  member: "A person who belongs to a group or organisation.",
  million: "The number 1,000,000.",
  mirror: "A surface that reflects an image.",
  missing: "Not present where it should be.",
  neck: "The part connecting the head to the rest of the body.",
  necklace: "A piece of jewellery worn around the neck.",
  pepper: "A small seed or fruit used to add flavour or heat to food.",
  perfect: "As good as it is possible to be; without mistakes.",
  perfume: "A liquid with a pleasant smell worn on the body.",
  potato: "A round underground vegetable used as food.",
  quiet: "Making very little noise.",
  raining: "With water falling from clouds.",
  shelf:
    "A flat surface fixed to a wall or inside furniture for holding things.",
  snack: "A small amount of food eaten between meals.",
  snow: "Soft white frozen water that falls from the sky.",
  sunny: "Bright because the sun is shining.",
  tights: "Close-fitting clothing covering the legs and feet.",
  umbrella: "A folding cover used to keep rain off.",
  wall: "A vertical structure that forms part of a building or separates spaces.",
  wallet: "A small case for carrying money and cards.",
  warm: "Having a comfortably high temperature.",
  watch: "A small clock worn on the wrist, or to look at something carefully.",
  windy: "With a lot of moving air.",
  yesterday: "The day before today.",
  ankle: "The joint connecting the foot to the leg.",
  athlete: "A person who trains and competes in a sport.",
  ballet: "A style of dance with controlled movements and formal positions.",
  bandana: "A square cloth worn on the head or around the neck.",
  bank: "An organisation that keeps money and provides financial services.",
  baseball: "A team sport played with a bat and ball.",
  bath: "A large container in which people wash their bodies.",
  bean: "A small seed or pod used as food.",
  bear: "A large heavy animal with thick fur and a short tail.",
  beard: "Hair growing on a man's chin and lower face.",
  bedroom: "A room used for sleeping.",
  bike: "A bicycle or motorcycle.",
  blouse: "A shirt worn by a woman or girl.",
  boat: "A vehicle used for travelling on water.",
  boots: "Strong shoes that cover the foot and part of the leg.",
  bother: "To annoy someone or cause them trouble.",
  brother: "A boy or man who has the same parents as another person.",
  build: "To make something by putting parts together.",
  builder: "A person whose job is constructing buildings.",
  burger: "A round flat piece of meat or another food served in a bread roll.",
  cabbage: "A round green vegetable with tightly packed leaves.",
  chair: "A seat for one person, usually with a back.",
  cheek: "The soft part of the face below the eye and beside the nose.",
  chicken: "A common farm bird, or its meat used as food.",
  clinic: "A place where people receive medical treatment.",
  coat: "A piece of outer clothing worn over other clothes.",
  cooker: "A kitchen appliance used for cooking food.",
  cycling: "The activity or sport of riding a bicycle.",
  dance: "A series of movements to music, or to move in this way.",
  design: "A plan or drawing showing how something will look or work.",
  designer: "A person who plans how something will look or work.",
  doctor: "A person qualified to treat people who are ill.",
  dollar: "A unit of money used in the United States and some other countries.",
  door: "A movable panel used to open or close an entrance.",
  drama: "A play for the theatre, television or radio.",
  draw: "To make a picture with a pen or pencil.",
  dress:
    "A piece of clothing that covers the body and legs, or to put on clothes.",
  drop: "To let something fall, or a small amount of liquid.",
  eagle: "A large bird of prey with a strong curved beak.",
  engineer: "A person who designs or builds machines, structures or systems.",
  father: "A male parent.",
  feel: "To experience a physical or emotional sensation.",
  field: "An area of land, or a subject of study or work.",
  fiction: "Stories about imaginary people or events.",
  finger: "One of the long parts at the end of the hand.",
  food: "Things that people or animals eat.",
  football: "A team sport played by kicking a ball into a goal.",
  garden: "An area of ground where plants, flowers or vegetables grow.",
  grass: "A common green plant with narrow leaves that covers the ground.",
  hard: "Difficult to do, or firm and not soft.",
  head: "The part of the body above the neck.",
  heater: "A device used to make a room or object warm.",
  interested: "Wanting to know more about something.",
  invent: "To design or create something that did not exist before.",
  invention: "A new device, idea or process created by someone.",
  inventor: "A person who creates a new device, idea or process.",
  kind: "Caring and helpful to other people, or a type of thing.",
  kitchen: "A room where food is prepared and cooked.",
  knee: "The joint in the middle of the leg.",
  lake: "A large area of water surrounded by land.",
  lazy: "Not wanting to work or make an effort.",
  leopard: "A large wild cat with a spotted coat.",
  light: "The brightness that lets us see, or a lamp that produces it.",
  machine: "A device with moving parts that does a particular job.",
  married: "Having a husband or wife.",
  mechanic: "A person who repairs and maintains machines, especially vehicles.",
  melon: "A large round fruit with sweet flesh and many seeds.",
  mother: "A female parent.",
  niece: "A daughter of your brother or sister.",
  office: "A room or building where people work at desks.",
  pancake: "A thin, flat cake cooked in a pan.",
  park: "An area of public land with grass, trees or paths.",
  pasta: "Food made from flour and water, usually cooked in boiling water.",
  pear: "A sweet fruit with a rounded bottom and narrow top.",
  people: "Human beings in general or a group of human beings.",
  plants: "Living things that grow in soil and usually have leaves.",
  plan: "An idea of what you intend to do and how to do it.",
  planner: "A book or tool used for organising future activities.",
  radiator: "A device that heats a room or cools an engine.",
  read: "To look at written words and understand their meaning.",
  ride: "To travel on or in something such as a bicycle, horse or vehicle.",
  ring: "A circular piece of jewellery worn on a finger.",
  rubber:
    "A material that can stretch, or an eraser used to remove pencil marks.",
  sausage: "A food made from minced meat in a tube-shaped skin.",
  scientist: "A person who studies or works in a science.",
  scooter: "A small vehicle with two wheels and a handlebar.",
  shirt: "A piece of clothing worn on the upper body, usually with sleeves.",
  shoes: "Items worn on the feet, usually with a hard sole.",
  shorts: "Short trousers that do not cover the knees.",
  sink: "A fixed container with taps for washing things.",
  snake: "A long reptile with no legs.",
  table: "A piece of furniture with a flat top and legs.",
  tablet: "A small portable computer with a flat touch screen.",
  teacher: "A person whose job is to help students learn.",
  tennis: "A game in which players hit a ball over a net with rackets.",
  theatre: "A building or place where plays and performances are presented.",
  tired: "Needing rest or sleep.",
  trousers: "Clothing that covers each leg separately from the waist down.",
  water: "The clear liquid that people drink and use for washing.",
  biology: "The scientific study of living things.",
  bottle: "A container with a narrow neck used for liquids.",
  barbecue:
    "A meal or cooking method using food cooked over a fire or hot coals.",
  basketball: "A game in which players throw a ball through a high net.",
  bestseller: "A book or product that sells in very large numbers.",
  beat: "To defeat someone, or a regular sound or rhythm.",
  boil: "To heat a liquid until bubbles form throughout it.",
  cream: "A thick, smooth part of milk, or a soft substance used on the skin.",
  crisps: "Thin slices of potato cooked until hard and crunchy.",
  fair: "Reasonable and treating people equally, or an outdoor event with rides and stalls.",
  farmer: "A person who grows crops or keeps animals for food.",
  fresh: "Recently made, picked or prepared; not old or spoiled.",
  glasses: "A pair of lenses in a frame worn in front of the eyes.",
  goggles: "Glasses that protect the eyes or help someone see underwater.",
  gorgeous: "Very beautiful or attractive.",
  grade: "A mark showing the quality of work, or a level in a system.",
  lamb: "A young sheep, or its meat.",
  lighting: "The arrangement or effect of lights in a place or performance.",
  notebook: "A small book used for writing notes.",
  oven: "A heated appliance used for cooking food.",
  poster: "A large printed notice or picture displayed in a public place.",
  prince:
    "A male member of a royal family, usually the son of a king or queen.",
  princess:
    "A female member of a royal family, usually the daughter of a king or queen.",
  producer:
    "A person who organises or manages the making of a film, programme or product.",
  racket:
    "A piece of sports equipment with a handle and a net or solid surface.",
  save: "To keep something safe or store it for later use.",
  serious: "Important or needing careful thought; not joking.",
  seaside: "The area beside the sea.",
  skis: "Long narrow pieces used on the feet to travel over snow.",
  skiing: "The sport or activity of moving over snow on skis.",
  spotless: "Completely clean; without any marks or dirt.",
  suburbs: "The areas around the edge of a city where many people live.",
  tent: "A portable shelter made of cloth and supported by poles.",
  textbook: "A book used for studying a particular subject.",
  timetable:
    "A plan showing when events, lessons or transport services happen.",
  tight: "Firmly fixed or close-fitting; not loose.",
  wife: "A married woman in relation to her husband.",
  afford: "To have enough money or time to do or buy something.",
  backpack: "A bag carried on the back with shoulder straps.",
  belief: "An idea that someone accepts as true.",
  choice: "An act of choosing, or one thing that can be chosen.",
  cinema: "A place where people watch films.",
  dependence: "The state of needing someone or something for support.",
  financial: "Connected with money or managing money.",
  formal: "Suitable for an official or serious situation.",
  gaming: "The activity of playing computer or video games.",
  height: "The distance from the bottom to the top of something.",
  hopeless: "Without hope or with no chance of success.",
  illegal: "Against the law.",
  illegible: "Impossible or very difficult to read.",
  immoral: "Not considered morally right.",
  intelligent: "Good at learning, understanding and solving problems.",
  kindness: "The quality of being friendly, generous and helpful.",
  loneliness: "The unhappy feeling of being alone.",
  manager:
    "A person responsible for organising or controlling a business or activity.",
  official: "Connected with a person or organisation in authority.",
  onion: "A round vegetable with several thin layers and a strong smell.",
  pleasure: "A feeling of happiness or enjoyment.",
  pressure: "A force or a feeling of stress caused by demands.",
  sadness: "The feeling of being unhappy.",
  salad: "A cold dish of raw vegetables, often with dressing.",
  satnav: "A device or app that gives directions while travelling.",
  sensible: "Showing good judgement and practical understanding.",
  stitches:
    "Loops of thread used to join a cut in the skin or pieces of material.",
  terrible: "Very bad, unpleasant or frightening.",
  baffle: "To confuse someone completely.",
  banner: "A long strip of cloth or paper with a message or design.",
  break: "To damage something so that it separates or stops working.",
  childish: "Like a child in a way that seems silly or immature.",
  classic: "Widely recognised as excellent or important over a long time.",
  coincidence:
    "A surprising situation in which separate events happen at the same time by chance.",
  collectable: "Worth keeping because people value or enjoy collecting it.",
  feedback: "Advice or information about how well someone has done.",
  freebie: "Something given free, usually to attract attention or customers.",
  indeed: "Used to emphasise that something is true.",
  marks: "Scores or symbols showing the quality of work.",
  obedience: "The act of doing what someone in authority tells you to do.",
  against: "In opposition to or touching something else.",
  airline: "A company that transports people by air.",
  album: "A collection of songs or photographs in one book or recording.",
  anyway: "Used to say that something is true despite another fact.",
  badly: "In an unsuccessful, unpleasant or harmful way.",
  barber: "A person whose job is cutting and styling hair.",
  become: "To start to be something different.",
  beetle: "A small insect with a hard shell-like body.",
  beginning: "The first part of something.",
  bill: "A written request for payment, or a proposed law.",
  bitter: "Having a sharp, unpleasant taste; not sweet.",
  blog: "A website where someone regularly writes about ideas or experiences.",
  boiling: "Very hot; at the temperature when a liquid bubbles.",
  candy: "A sweet food made mainly from sugar.",
  canteen: "A place in a school, workplace or army where meals are served.",
  capital: "A city where a country's government is based.",
  career:
    "The series of jobs and experiences a person has during working life.",
  ceiling: "The upper inside surface of a room.",
  celebrate: "To do something special because of a happy event.",
  ceramic: "Made from clay that has been shaped and hardened by heat.",
  channel: "A television station or a passage through which something moves.",
  charge: "To ask someone to pay, or the amount asked for a service.",
  cheese: "A food made from pressed milk.",
  cheque: "A written instruction to a bank to pay money from an account.",
  chin: "The part of the face below the mouth.",
  cleaner: "A person whose job is to clean buildings or rooms.",
  colleague: "A person who works with you.",
  college: "A place where people study after school, often before university.",
  connection: "A relationship or link between people, things or places.",
  cook: "To prepare food by heating it, or a person who does this.",
  court: "A place where legal cases are heard, or an area for some sports.",
  cricket: "A sport in which teams score by hitting a ball with a bat.",
  cycle: "To ride a bicycle, or a series of events that repeats.",
  dark: "With little or no light; not light in colour.",
  decline: "To become less, or to politely refuse something.",
  decrease: "To become smaller or less.",
  disagree: "To have a different opinion from someone else.",
  earn: "To receive money for work or effort.",
  enable: "To make something possible or allow someone to do something.",
  endanger: "To put someone or something at risk.",
  engineering: "The work of designing and building machines or structures.",
  enlarge: "To make something bigger.",
  essays: "Short pieces of writing about particular subjects.",
  fail: "To not succeed in doing or achieving something.",
  fish: "An animal that lives in water and breathes through gills.",
  glass: "A hard, clear material, or a container made from it.",
  gloves: "Hand coverings with separate parts for the fingers.",
  golf: "A sport in which a small ball is hit into holes with clubs.",
  green: "The colour of grass or leaves; covered with plants.",
  half: "One of two equal parts of a whole.",
  helpless: "Unable to protect yourself or solve a problem.",
  karate: "A Japanese fighting sport using controlled punches and kicks.",
  king: "A male ruler of a country or kingdom.",
  kiss: "To touch someone with your lips as a sign of affection.",
  lentil: "A small flat seed used as food, often in soup.",
  librarian:
    "A person who works in a library and helps people find books or information.",
  like: "To enjoy something or feel positive about it.",
  likeable: "Pleasant and easy to like.",
  link: "A connection between people, things or places.",
  meme: "An idea, image or joke that spreads quickly online.",
  miss: "To fail to hit, catch or attend something, or to feel sad about someone absent.",
  october: "The tenth month of the year.",
  port: "A place where ships load, unload or shelter, or a computer connection point.",
  precooked: "Cooked before it is sold or used.",
  quite: "To a fairly large degree; rather.",
  recharge: "To put electrical power back into a battery.",
  recooked: "Cooked again after being cooked before.",
  redesign: "To design something again in a different way.",
  referee: "A person who makes sure the rules are followed in a sports game.",
  researcher: "A person who carries out a careful study to find information.",
  retailer: "A person or business that sells goods to the public.",
  retire: "To stop working, usually because of age.",
  rink: "A specially prepared area for skating.",
  running: "Moving quickly on foot, with both feet sometimes off the ground.",
  saddle: "A seat put on the back of a horse or bicycle.",
  sailing: "Travelling on water in a boat moved by wind or an engine.",
  singing: "Using the voice to make musical sounds.",
  skates: "Shoes or boots with blades or wheels for moving over a surface.",
  someone: "An unspecified person.",
  sour: "Having a sharp taste like lemon; not sweet.",
  studies: "The subjects or activity of learning and academic work.",
  sunday: "The day of the week after Saturday.",
  surfing: "Riding on waves, usually on a board, or browsing the internet.",
  tissues: "Soft paper sheets used for cleaning or wiping.",
  track: "A path or line to follow, or the sound recorded for a film or song.",
  trend:
    "A general direction in which something is changing or becoming popular.",
  usual: "Normal or expected for a person, place or situation.",
});

export function vocabularyDefinition(
  target: { english: string; hint?: string },
  sourceUnitIds: string[],
) {
  if (target.hint?.trim()) return target.hint.trim();
  const word = target.english.toLowerCase();
  return (
    spellingDefinitionHints[word] ??
    lowerLevelDefinitionHints.get(word) ??
    `A word used for a specific idea in the ${vocabularyTopicsByUnit[sourceUnitIds[0]] ?? "lesson"} vocabulary.`
  );
}

type ReviewImage = {
  asset_id: string;
  src: string;
  alt: string;
  caption: string;
  creator?: string;
  creator_url?: string;
  provider?: "unsplash" | "pexels" | "user";
  license?: string;
  license_url?: string;
  source_url?: string;
};

function browserImage(image: ReviewImage) {
  return {
    src: image.src,
    alt: image.alt,
    caption: image.caption,
    creator: image.creator,
    creatorUrl: image.creator_url,
    provider: image.provider,
    license: image.license,
    licenseUrl: image.license_url,
    sourceUrl: image.source_url,
  };
}

function lettersOnly(value: string) {
  return value.toUpperCase().replace(/[^A-Z]/g, "");
}

function correctionParts(sentence: string, corrected: string) {
  if (sentence === corrected) return {};
  let prefix = 0;
  while (
    prefix < sentence.length &&
    prefix < corrected.length &&
    sentence[prefix] === corrected[prefix]
  )
    prefix += 1;
  let suffix = 0;
  while (
    suffix < sentence.length - prefix &&
    suffix < corrected.length - prefix &&
    sentence[sentence.length - 1 - suffix] ===
      corrected[corrected.length - 1 - suffix]
  )
    suffix += 1;
  return {
    errorText: sentence.slice(prefix, sentence.length - suffix || undefined),
    correction: corrected.slice(prefix, corrected.length - suffix || undefined),
  };
}

function semanticHintFromWordleTarget(termId: string, english: string) {
  let descriptor = termId.split("::").at(-1) ?? "";
  descriptor = descriptor
    .replace(/^(?:a2-plus|a2|b1-plus|b1|b2-plus|b2)-u\d+-/, "")
    .replace(
      /^(?:gateway-b1plus|gateway-b2plus|ready-b1-preliminary|ready-b2-first)-unit-\d+-/,
      "",
    )
    .replace(/-r\d+(?:-v\d+)?$/, "");
  const target = english.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  if (!descriptor || descriptor === target) return undefined;
  const remainder = descriptor.startsWith(`${target}-`)
    ? descriptor.slice(target.length + 1)
    : descriptor.endsWith(`-${target}`)
      ? descriptor.slice(0, -(target.length + 1))
      : "";
  if (!remainder || /^r\d/.test(remainder)) return undefined;
  return remainder.replace(/-/g, " ");
}

export function normalizeContent(
  game: VocabularyGameCode,
  level: ProgressionLevel,
  set: ReviewSet,
) {
  const progressionUnit = set.progression_units[0] ?? set.block * 3 - 2;
  const sourceUnitId = set.source_unit_ids[0];
  if (game === "connections") {
    const groups = set.groups as Array<{
      category: string;
      terms: Array<{ term_id: string; english: string }>;
    }>;
    return {
      groups: groups.map((group, index) => ({
        id: `${set.set_id}-g${index + 1}`,
        category: group.category,
        color: bannerColors[index],
        bannerBg: bannerColors[index],
        words: group.terms.map((term) => term.english),
      })),
    };
  }
  if (game === "spelling-bee") {
    const resolved = resolveSpellingSet(
      level,
      set as unknown as SpellingSourceSet,
    );
    const targets = resolved.targets;
    const centerLetter = resolved.centerLetter;
    const letterBank = resolved.letterBank;
    const wordHints = targets.map((target) =>
      vocabularyDefinition(target, set.source_unit_ids),
    );
    return {
      centerLetter,
      outerLetters: letterBank.filter((letter) => letter !== centerLetter),
      validWords: targets.map((target) => target.english),
      sourceLevels: targets.map((target) => target.source_level),
      wordHints,
      pangram: targets[0]?.english ?? "",
      timeLimitSeconds: Number(set.time_limit_seconds) || 120,
      boardMode: String(set.board_mode ?? "expanded-letter-bank"),
      progressionUnit,
      blockId: set.block,
      sourceUnitId,
    };
  }
  if (game === "wordle") {
    const target = set.target as { term_id: string; english: string };
    const targetWord = lettersOnly(target.english);
    const hints = set.hints as [string, string, string];
    const topic = hints[0] ?? "Topic: vocabulary";
    const semanticHint =
      semanticHintFromWordleTarget(target.term_id, target.english) ??
      `Think of a word related to ${topic.replace(/^Topic:\s*/i, "").toLowerCase()}.`;
    return {
      targetWord,
      wordLength: targetWord.length,
      maxGuesses: 6,
      hints: [topic, "", ""],
      semanticHint,
      progressionUnit,
      blockId: set.block,
      sourceUnitId,
    };
  }
  if (game === "strands") {
    const paths = set.paths as Array<{
      kind: "spangram" | "theme";
      answer: string;
      letters: string;
      path: number[][];
    }>;
    const words = paths.map((path) => ({
      word: path.letters.toUpperCase(),
      isSpangram: path.kind === "spangram",
      definition:
        path.kind === "theme"
          ? vocabularyDefinition({ english: path.answer }, set.source_unit_ids)
          : undefined,
      coords: path.path,
    }));
    return {
      theme: String(set.theme),
      spangram:
        paths.find((path) => path.kind === "spangram")?.letters.toUpperCase() ??
        "",
      grid: set.grid,
      themeWords: words,
      progressionUnit,
      blockId: set.block,
      sourceUnitId,
    };
  }
  if (game === "deep-vocabulary") {
    const questions = set.questions as Array<{
      question_id: string;
      prompt: string;
      options: [string, string];
      correct_index: 0 | 1;
    }>;
    return {
      questions: questions.map((question) => ({
        id: `${set.set_id}-${question.question_id}`,
        prompt: question.prompt,
        options: question.options,
        correctIndex: question.correct_index,
        level,
        progressionUnit,
        blockId: set.block,
        sourceUnitId,
      })),
    };
  }
  if (game === "hidden-words") {
    const wordPool = set.word_pool as Array<{
      term_id: string;
      english: string;
      spanish?: string;
      image?: ReviewImage;
    }>;
    const topics = set.topics as Array<{ topic: string; term_ids: string[] }>;
    const rounds = set.rounds as string[][];
    const topicByTermId = new Map(
      topics.flatMap((topic) =>
        topic.term_ids.map((termId) => [termId, topic.topic] as const),
      ),
    );
    const pictureByTermId = new Map(
      wordPool.map((word) => [
        word.term_id,
        {
          id: word.term_id,
          word: word.english,
          label: word.english,
          imageSrc: word.image?.src,
          imageAlt: word.image?.alt,
          imageCaption: word.image?.caption,
          imageCreator: word.image?.creator,
          imageLicense: word.image?.license,
          imageLicenseUrl: word.image?.license_url,
          imageSourceUrl: word.image?.source_url,
          topic: topicByTermId.get(word.term_id),
          sourceUnitId,
          progressionUnit,
          blockId: set.block,
        },
      ]),
    );
    const stages = rounds.map((termIds, index) => ({
      stage: index + 1,
      dollName: hiddenStageNames[index] ?? `Doll ${index + 1}`,
      dollColor: hiddenStageColors[index] ?? hiddenStageColors[0],
      mode: "photo_grid" as const,
      pictures: termIds
        .map((termId) => pictureByTermId.get(termId))
        .filter((picture) => picture !== undefined),
    }));
    const topicPools = topics.map((topic) => ({
      topic: topic.topic,
      pictures: topic.term_ids
        .map((termId) => pictureByTermId.get(termId))
        .filter((picture) => picture !== undefined),
    }));
    return {
      assetStatus: set.image_status,
      wordPool,
      rounds,
      topics,
      stages,
      topicPools,
      progressionUnit,
      blockId: set.block,
      sourceUnitId,
    };
  }
  if (game === "browser") {
    const questions = set.questions as Array<{
      question_id: string;
      operation: string;
      question: string;
      options: string[];
      correct_index: number;
      evidence_quote: string;
      level_rationale: string;
    }>;
    const images = set.images as {
      introduction_image: ReviewImage;
      reading_image: ReviewImage;
    };
    return {
      title: String(set.title),
      format: String(set.format),
      targetReadingLevel: String(set.target_reading_level),
      readingParagraphs: set.reading_paragraphs as string[],
      readingWordCount: Number(set.reading_word_count),
      readingImage: browserImage(images.reading_image),
      questions: questions.map((question) => ({
        id: `${set.set_id}-${question.question_id}`,
        category: question.operation,
        question: question.question,
        options: question.options,
        correctIndex: question.correct_index,
        evidenceQuote: question.evidence_quote,
        feedback: question.level_rationale,
      })),
      progressionUnit,
      blockId: set.block,
      sourceUnitId,
    };
  }
  if (game === "processing-information") {
    const sections = set.sections as Array<{
      section_id: string;
      passage: string;
      word_count: number;
      question: string;
      options: string[];
      correct_index: number;
    }>;
    return {
      title: String(set.title),
      domain: String(set.domain),
      textType: String(set.text_type),
      communicativeFunction: String(set.communicative_function),
      sourceLevel: String(set.source_level),
      playableLevel: level,
      startingWpm: Number(set.starting_wpm),
      checkpoints: sections.map((section) => ({
        id: `${set.set_id}-${section.section_id}`,
        passage: section.passage,
        wordCount: section.word_count,
        question: section.question,
        options: section.options,
        correctIndex: section.correct_index,
      })),
      progressionUnit,
      blockId: set.block,
      sourceUnitId,
    };
  }
  if (game === "the-grammar") {
    const questions = set.questions as Array<{
      question_id: string;
      sentence: string;
      is_valid: boolean;
      corrected_sentence: string;
      explanation: string;
    }>;
    return {
      sentences: questions.map((question) => ({
        id: `${set.set_id}-${question.question_id}`,
        sentence: question.sentence,
        isValid: question.is_valid,
        correctedSentence: question.corrected_sentence,
        ...correctionParts(question.sentence, question.corrected_sentence),
        grammarTopic: String(set.grammar_focus),
        explanation: question.explanation,
        level,
        progressionUnit,
        blockId: set.block,
        sourceUnitId,
      })),
      timerSeconds: Number(set.time_limit_seconds) || 60,
      grammarTopic: String(set.grammar_focus),
      unitTopic: String(set.unit_topic ?? ""),
    };
  }
  return set;
}

export function getReviewFile(
  game: VocabularyGameCode,
  level: ProgressionLevel,
) {
  return registry.get(`${game}:${level}`) ?? null;
}

export function getBlockSets(
  game: VocabularyGameCode,
  level: ProgressionLevel,
  block: number,
) {
  const file = getReviewFile(game, level);
  const blockData = file?.blocks.find((item) => item.block === block);
  if (!file || !blockData) return null;
  return {
    file,
    sets: blockData.sets.map((set) => ({
      raw: set,
      content: normalizeContent(game, level, set),
    })),
  };
}
