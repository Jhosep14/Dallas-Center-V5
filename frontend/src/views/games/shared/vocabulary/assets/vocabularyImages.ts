/**
 * Curated local vocabulary images.
 *
 * Games refer to an image id, never to a search query or remote URL. This keeps
 * the visual answer stable and lets a content editor replace one card safely.
 */
export type VocabularyImageId =
  | "garden"
  | "sunlight"
  | "river"
  | "runner"
  | "friends"
  | "messy"
  | "television"
  | "castle"
  | "starlight"
  | "bridge"
  | "breeze"
  | "valley"
  | "horizon"
  | "ocean"
  | "lantern"
  | "compass"
  | "treasure"
  | "autumn";

export type VocabularyImage = {
  id: VocabularyImageId;
  word: string;
  src: string;
  alt: string;
  photographer: string;
  photographerUrl: string;
  sourceUrl: string;
};

const image = (
  id: VocabularyImageId,
  word: string,
  alt: string,
  photographer: string,
  photographerUrl: string,
  sourceUrl: string,
): VocabularyImage => ({
  id,
  word,
  alt,
  photographer,
  photographerUrl,
  sourceUrl,
  src: `/assets/vocabulary/${id}.webp`,
});

export const vocabularyImages: Record<VocabularyImageId, VocabularyImage> = {
  garden: image(
    "garden",
    "garden",
    "A cat walking through a green garden",
    "Tatyana Rubleva",
    "https://unsplash.com/@lisoglazka",
    "https://unsplash.com/photos/a-black-cat-walks-through-a-lush-garden-I-GrLHl5I10",
  ),
  sunlight: image(
    "sunlight",
    "sunlight",
    "Bright sunlight in an orange sky",
    "James Day",
    "https://unsplash.com/@jamesday",
    "https://unsplash.com/photos/sunset-view-5YWf-5hyZcw",
  ),
  river: image(
    "river",
    "river",
    "A flowing river between rocks and trees",
    "kazuend",
    "https://unsplash.com/@kazuend",
    "https://unsplash.com/photos/body-river-surrounded-by-dress-cCthPLHmrzI",
  ),
  runner: image(
    "runner",
    "runner",
    "A runner's legs moving along a road",
    "sporlab",
    "https://unsplash.com/@sporlab",
    "https://unsplash.com/photos/pair-of-blue-and-white-adidas-running-shoes-XiZ7pRvCzro",
  ),
  friends: image(
    "friends",
    "friends",
    "Friends having a picnic together",
    "Microsoft Copilot",
    "https://unsplash.com/@microsoftcopilot",
    "https://unsplash.com/photos/two-people-having-a-picnic-on-the-grass-SQVABUT4DoM",
  ),
  messy: image(
    "messy",
    "messy",
    "A messy office filled with papers",
    "Wonderlane",
    "https://unsplash.com/@wonderlane",
    "https://unsplash.com/photos/office-table-with-pile-of-papers-6jA6eVsRJ6Q",
  ),
  television: image(
    "television",
    "television",
    "A hand using a remote in front of a television",
    "Glenn Carstens-Peters",
    "https://unsplash.com/@glenncarstenspeters",
    "https://unsplash.com/photos/turned-on-flat-screen-television-EOQhsfFBhRk",
  ),
  castle: image(
    "castle",
    "castle",
    "A white castle above a green valley",
    "Rachel Davis",
    "https://unsplash.com/@rmaedavis",
    "https://unsplash.com/photos/white-concrete-castle-in-green-field-tn2rBnvIl9I",
  ),
  starlight: image(
    "starlight",
    "starlight",
    "A night sky full of stars",
    "Olena Bohovyk",
    "https://unsplash.com/@olenkasergienko",
    "https://unsplash.com/photos/stars-in-the-sky-during-night-time-Cq5NaI0yKBE",
  ),
  bridge: image(
    "bridge",
    "bridge",
    "The Golden Gate Bridge above water",
    "Modestas Urbonas",
    "https://unsplash.com/@modestasu",
    "https://unsplash.com/photos/golden-gate-bridge-san-francisco-california-vj_9l20fzj0",
  ),
  breeze: image(
    "breeze",
    "breeze",
    "Tall grass bending in a light breeze",
    "Katarzyna Kos",
    "https://unsplash.com/@kkos",
    "https://unsplash.com/photos/wheat-field-under-clear-blue-sky-sCFKb-7K130",
  ),
  valley: image(
    "valley",
    "valley",
    "A green mountain valley",
    "Tomoe Steineck",
    "https://unsplash.com/@dusk_cicada",
    "https://unsplash.com/photos/landscape-photography-of-mountain-pass-E9eZxxwxW-w",
  ),
  horizon: image(
    "horizon",
    "horizon",
    "A distant horizon between sky and sand",
    "Anthony Cantin",
    "https://unsplash.com/@arizonanthony",
    "https://unsplash.com/photos/time-lapsed-photography-of-cumulus-clouds-ig-lw0Dtz34",
  ),
  ocean: image(
    "ocean",
    "ocean",
    "Waves on the ocean",
    "Matt Hardy",
    "https://unsplash.com/@matthardy",
    "https://unsplash.com/photos/body-of-water-under-sky-6ArTTluciuA",
  ),
  lantern: image(
    "lantern",
    "lantern",
    "A bright lantern at night",
    "Vladimir Fedotov",
    "https://unsplash.com/@fedotov_vs",
    "https://unsplash.com/photos/lighted-kerosene-lantern-aPdUKy65qWE",
  ),
  compass: image(
    "compass",
    "compass",
    "A hand holding a compass in a forest",
    "Jamie Street",
    "https://unsplash.com/@jamie452",
    "https://unsplash.com/photos/person-holding-compass-facing-towards-green-pine-trees-_94HLr_QXo8",
  ),
  treasure: image(
    "treasure",
    "treasure",
    "An open treasure chest glowing in the dark",
    "Ashin K Suresh",
    "https://unsplash.com/@ashin_k_suresh",
    "https://unsplash.com/photos/a-lit-up-box-sitting-on-top-of-a-table-mkxTOAxqTTo",
  ),
  autumn: image(
    "autumn",
    "autumn",
    "A forest in autumn sunlight",
    "Johannes Plenio",
    "https://unsplash.com/@jplenio",
    "https://unsplash.com/photos/forest-heat-by-sunbeam-RwHv7LgeC7s",
  ),
};

export function getVocabularyImage(id: VocabularyImageId): VocabularyImage {
  return vocabularyImages[id];
}
