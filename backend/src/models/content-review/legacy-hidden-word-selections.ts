import type { HiddenWordLegacySelection } from "./hidden-image-review.types";

/**
 * Selections made in the previous Hidden Words image-review workflow.
 * These are shown for verification only; they never overwrite the current
 * review database automatically.
 */
const LEGACY_SELECTIONS: Record<string, HiddenWordLegacySelection> = {
  tv: {
    provider: "unsplash",
    id: "Sd87V72cJEU",
    previewUrl:
      "https://images.unsplash.com/photo-1646861039459-fd9e3aabf3fb?auto=format&fit=crop&w=900&q=80",
    imageUrl:
      "https://images.unsplash.com/photo-1646861039459-fd9e3aabf3fb?ixid=M3wxMDM5NTA0fDB8MXxzZWFyY2h8Mnx8dHZ8ZW58MHwwfHx8MTc4NzQzNzUxMXww&ixlib=rb-4.1.0",
    sourceUrl:
      "https://unsplash.com/photos/a-flat-screen-tv-sitting-on-top-of-a-white-cabinet-Sd87V72cJEU",
    alt: "A flat screen TV sitting on top of a white cabinet",
    creator: "Oscar Nord",
    creatorUrl: "https://unsplash.com/@oscar_nord",
    license: "Unsplash License",
    candidateIndex: 3,
  },
  "t-shirt": {
    provider: "pexels",
    id: "4440566",
    previewUrl:
      "https://images.pexels.com/photos/4440566/pexels-photo-4440566.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
    imageUrl:
      "https://images.pexels.com/photos/4440566/pexels-photo-4440566.jpeg",
    sourceUrl:
      "https://www.pexels.com/photo/a-person-folding-t-shirts-neatly-4440566/",
    alt: "Top view of neatly folded colored T-shirts laid out on a blue bedspread",
    creator: "Polina Tankilevitch",
    creatorUrl: "https://www.pexels.com/@polina-tankilevitch",
    license: "Pexels License",
    candidateIndex: 2,
  },
  "watch tv": {
    provider: "wikimedia",
    id: "watching-tv-at-okellys",
    previewUrl:
      "https://upload.wikimedia.org/wikipedia/commons/thumb/6/64/Watching_TV_at_OKelly%27s.jpg/960px-Watching_TV_at_OKelly%27s.jpg",
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/6/64/Watching_TV_at_OKelly%27s.jpg",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Watching_TV_at_OKelly%27s.jpg",
    alt: "People watching television together in a pub",
    creator: "Unknown author",
    license: "Public domain",
    candidateIndex: 1,
  },
  "id card": {
    provider: "wikimedia",
    id: "new-lithuanian-id-card-2021-front",
    previewUrl:
      "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5d/New_lithuanian_ID_card_%282021%29_%28front%29.png/960px-New_lithuanian_ID_card_%282021%29_%28front%29.png",
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/5/5d/New_lithuanian_ID_card_%282021%29_%28front%29.png",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:New_lithuanian_ID_card_(2021)_(front).png",
    alt: "Lithuanian identity card shown from the front",
    creator: "Government of Lithuania",
    license: "Public domain",
    candidateIndex: 2,
  },
  "smart tv": {
    provider: "wikimedia",
    id: "via-quadcore-smart-tv",
    previewUrl:
      "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f3/VIA_QuadCore_%40_Computex_2011-Gigabyte_Smart_TV_%285810902333%29.jpg/960px-VIA_QuadCore_%40_Computex_2011-Gigabyte_Smart_TV_%285810902333%29.jpg",
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/f/f3/VIA_QuadCore_%40_Computex_2011-Gigabyte_Smart_TV_%285810902333%29.jpg",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:VIA_QuadCore_@_Computex_2011-Gigabyte_Smart_TV_(5810902333).jpg",
    alt: "Smart television displayed at a technology exhibition",
    creator: "VIA Gallery",
    creatorUrl: "https://www.flickr.com/people/15932083@N05",
    license: "CC BY 2.0",
    candidateIndex: 1,
  },
  "air-conditioner": {
    provider: "wikimedia",
    id: "air-conditioner-14",
    previewUrl:
      "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9a/Air_conditioner_14.jpg/960px-Air_conditioner_14.jpg",
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/9/9a/Air_conditioner_14.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Air_conditioner_14.jpg",
    alt: "Wall-mounted air conditioner",
    creator: "Dibyendutwipzbiswas",
    license: "CC BY 4.0",
    candidateIndex: 1,
  },
  "caribbean cruise": {
    provider: "wikimedia",
    id: "caribbean-princess-cruise-terminal",
    previewUrl:
      "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7b/Caribbean_Princess%2C_Cruise_Terminal%2C_Liverpool_%28geograph_2973608%29.jpg/960px-Caribbean_Princess%2C_Cruise_Terminal%2C_Liverpool_%28geograph_2973608%29.jpg",
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/7/7b/Caribbean_Princess%2C_Cruise_Terminal%2C_Liverpool_%28geograph_2973608%29.jpg",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Caribbean_Princess,_Cruise_Terminal,_Liverpool_(geograph_2973608).jpg",
    alt: "Caribbean Princess cruise ship at a terminal",
    creator: "El Pollock",
    creatorUrl: "https://www.geograph.org.uk/profile/38853",
    license: "CC BY-SA 2.0",
    candidateIndex: 2,
  },
};

export function getLegacyHiddenWordSelection(wordKey: string) {
  return LEGACY_SELECTIONS[wordKey] ?? null;
}
