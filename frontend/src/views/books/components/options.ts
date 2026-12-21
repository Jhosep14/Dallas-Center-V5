import type {
  BookSeries,
  FilterOption,
  ResourceType,
} from "@/views/books/types/books.types";
export const SERIES_OPTIONS: readonly FilterOption<BookSeries>[] = [
  { value: "all", label: "All series" },
  { value: "gateways", label: "Gateways" },
  { value: "readyfor", label: "Ready For" },
  { value: "cambridge-preparation", label: "Cambridge Preparation" },
  { value: "voices", label: "Voices" },
];
export const TYPE_OPTIONS: readonly FilterOption<ResourceType>[] = [
  { value: "all", label: "All resources" },
  { value: "student", label: "Student books" },
  { value: "workbook", label: "Workbooks" },
  { value: "practice", label: "Practice tests" },
  { value: "answer", label: "Answer keys & scripts" },
];
