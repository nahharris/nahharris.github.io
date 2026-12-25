import { $ } from "bun";

async function download({ tag, revision }) {
  const url = `https://github.com/nahharris/wyram/releases/download/${encodeURIComponent(tag)}/wyram-web-${revision}.tar.gz`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Wyram download failed (HTTP ${response.status}) for ${url}`);
  return response.bytes();
}

async function loadWyram(release) {
  if (
    typeof release?.tag !== "string" ||
    !/^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(release.tag) ||
    typeof release.revision !== "string" ||
    !/^[0-9a-f]{40}$/.test(release.revision) ||
    typeof release.sha256 !== "string" ||
    !/^[0-9a-f]{64}$/.test(release.sha256)
  ) {
    throw new Error("Invalid Wyram release pin");
  }

  const local = process.env.WYRAM_ARCHIVE;
  const bytes = local ? await Bun.file(local).bytes() : await download(release);
  const hash = new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
  if (hash !== release.sha256) throw new Error("Wyram archive SHA-256 mismatch");

  const files = new Map();
  for (const [name, file] of await new Bun.Archive(bytes).files()) {
    const path = name.replace(/^\.\//, "");
    const parts = path.split("/");
    if (
      files.has(path) ||
      /[\\:]/.test(path) ||
      parts.some((part) => !part || part === "." || part === "..")
    ) {
      throw new Error("Invalid Wyram archive path: " + name);
    }
    files.set(path, file);
  }
  if (!files.get("index.html")?.size) throw new Error("Missing Wyram index.html at archive root");
  const revision = files.get("REVISION");
  if (
    !revision ||
    !Buffer.from(await revision.bytes()).equals(Buffer.from(release.revision + "\n"))
  ) {
    throw new Error("Wyram REVISION does not match the pin");
  }
  return files;
}

const { release } = await Bun.file("wyram.json").json();
const files = release === null ? [] : await loadWyram(release);
await $`astro build`.env({ ...process.env, WYRAM_ENABLED: release === null ? "0" : "1" });
for (const [path, file] of files) {
  await Bun.write(`dist/wyram/${path}`, file);
}
