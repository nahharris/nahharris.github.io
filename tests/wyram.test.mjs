import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { test } from "node:test";
const dist = new URL("../dist/", import.meta.url);
const page = (path) => readFileSync(new URL(path, dist), "utf8");

test("Play Wyram is available only with a pinned release", () => {
  const { release } = JSON.parse(readFileSync(new URL("../wyram.json", import.meta.url), "utf8"));
  const link = /<a\b[^>]*href="\/wyram\/"[^>]*>\s*Play Wyram/;
  if (release === null) {
    assert.ok(!page("index.html").includes("/wyram/"));
    assert.ok(!existsSync(new URL("wyram/", dist)));
    return;
  }
  assert.ok(link.test(page("index.html")), "Play Wyram must link to /wyram/");
  assert.ok(existsSync(new URL("wyram/index.html", dist)));
  assert.equal(page("wyram/REVISION"), release.revision + "\n");
});
