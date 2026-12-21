type CssModule = Readonly<Record<string, string>>;
type ClassName = string | false | null | undefined;

/**
 * Resolves local CSS Module class names while leaving Tailwind utilities intact.
 */
export function cx(styles: CssModule, ...classNames: ClassName[]) {
  return classNames
    .filter((className): className is string => Boolean(className))
    .flatMap((className) => className.split(/\s+/))
    .map((className) => styles[className] ?? className)
    .join(" ");
}
