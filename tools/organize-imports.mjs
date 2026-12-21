import ts from "typescript";
import fs from "node:fs";
import path from "node:path";
for (const folder of ["backend", "frontend"]) {
  const configPath = path.resolve(folder, "tsconfig.json");
  const read = ts.readConfigFile(configPath, ts.sys.readFile);
  const config = ts.parseJsonConfigFileContent(
    read.config,
    ts.sys,
    path.dirname(configPath),
  );
  const files = config.fileNames.filter(
    (p) =>
      /\.(ts|tsx)$/.test(p) && !p.endsWith(".d.ts") && !p.includes("/.next"),
  );
  const host = {
    ...ts.sys,
    getCompilationSettings: () => config.options,
    getScriptFileNames: () => config.fileNames,
    getScriptVersion: () => "0",
    getScriptSnapshot: (file) =>
      fs.existsSync(file)
        ? ts.ScriptSnapshot.fromString(fs.readFileSync(file, "utf8"))
        : undefined,
    getCurrentDirectory: () => process.cwd(),
    getDefaultLibFileName: (options) => ts.getDefaultLibFilePath(options),
  };
  const service = ts.createLanguageService(host);
  for (const file of files) {
    const changes = service.organizeImports(
      { type: "file", fileName: file },
      {},
      {},
    );
    for (const change of changes) {
      let content = fs.readFileSync(change.fileName, "utf8");
      for (const edit of [...change.textChanges].sort(
        (a, b) => b.span.start - a.span.start,
      ))
        content =
          content.slice(0, edit.span.start) +
          edit.newText +
          content.slice(edit.span.start + edit.span.length);
      fs.writeFileSync(change.fileName, content);
    }
  }
  service.dispose();
  console.log("Organized imports:", folder, files.length);
}
