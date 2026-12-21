import names from "./mvc-class-names.json";
const custom = new Set<string>(names);
export function mvc(...values: Array<string | false | null | undefined>) {
  return values
    .filter(Boolean)
    .join(" ")
    .split(/\s+/)
    .filter(Boolean)
    .map((name) => (custom.has(name) ? `mvc-${name}` : name))
    .join(" ");
}
