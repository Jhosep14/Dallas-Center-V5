export const TOPICS_VERSION = "pilot-1";
export const WORD_TOPICS = [
  {
    id: "health",
    label: "Health & Medicine",
    description: "Health, illness, treatment, and care.",
  },
  {
    id: "food",
    label: "Food & Cooking",
    description: "Ingredients, food, and cooking.",
  },
  {
    id: "travel",
    label: "Travel & Transport",
    description: "Journeys, transport, and places to stay.",
  },
  {
    id: "education",
    label: "School & Education",
    description: "Learning, teaching, and studying.",
  },
  {
    id: "work",
    label: "Jobs & Work",
    description: "Occupations, workplaces, and employment.",
  },
  {
    id: "home",
    label: "Home & Furniture",
    description: "Rooms, furniture, and household objects.",
  },
  {
    id: "animals",
    label: "Animals",
    description: "Animal names, behavior, and habitats.",
  },
  {
    id: "sports",
    label: "Sports & Exercise",
    description: "Sports, training, and equipment.",
  },
  {
    id: "nature",
    label: "Weather & Nature",
    description: "Weather, landscapes, and plants.",
  },
  {
    id: "technology",
    label: "Technology",
    description: "Computers, devices, and digital communication.",
  },
] as const;
export type WordTopic = { id: string; label: string; description: string };
