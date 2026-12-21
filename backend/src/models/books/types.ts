export type BookSeries =
  "gateways" | "readyfor" | "cambridge-preparation" | "voices";

export type ResourceType = "student" | "workbook" | "practice" | "answer";

export interface BookResource {
  id: string;
  title: string;
  series: BookSeries;
  seriesLabel: string;
  type: ResourceType;
  level: string;
  pdfAvailable?: boolean;
}

export interface FilterOption<T extends string> {
  value: "all" | T;
  label: string;
}
