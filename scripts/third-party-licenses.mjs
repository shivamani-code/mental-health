import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const lock = JSON.parse(await readFile("package-lock.json", "utf8"));
const base = "licenses/npm";
await mkdir(base, { recursive: true });
const index = [];
for (const [path, entry] of Object.entries(lock.packages)) {
  if (!path || entry.dev) continue;
  const name = path.split("node_modules/").at(-1);
  const packagePath = join(process.cwd(), path);
  const local = await readdir(packagePath).catch(() => []);
  const filename = `${name.replaceAll("/", "__")}@${entry.version}.txt`;
  const notices = [];
  for (const file of local.filter((item) =>
    /^(licen[cs]e|copying|notice|copyright)(\b|_)/i.test(item),
  )) {
    const contents = await readFile(join(packagePath, file), "utf8").catch(
      () => "",
    );
    if (contents) notices.push(file + "\n" + contents);
  }
  if (name === "victory-vendor" && local.includes("lib-vendor")) {
    const vendorDirectory = join(packagePath, "lib-vendor");
    for (const dependency of await readdir(vendorDirectory)) {
      const license = await readFile(
        join(vendorDirectory, dependency, "LICENSE"),
        "utf8",
      ).catch(() => "");
      if (license) notices.push(dependency + "/LICENSE\n" + license);
    }
  }
  index.push({
    name,
    version: entry.version,
    license: entry.license ?? null,
    path,
    notice: notices.length ? filename : null,
    optional: !!entry.optional,
  });
  if (notices.length)
    await writeFile(join(base, filename), notices.join("\n\n"));
}
await writeFile(
  join(base, "index.json"),
  JSON.stringify(index, null, 2) + "\n",
);
console.log(
  `Recorded ${index.length} production dependency entries. ${index.filter((item) => !item.notice).length} have no local notice file.`,
);
