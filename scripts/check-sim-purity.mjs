// Guard for ADR 0001: packages/sim must stay free of Phaser, DOM, timers, network
// and nondeterministic sources. Run as part of `pnpm test`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL("..", import.meta.url)), "packages", "sim", "src");

const forbidden = [
  [/from\s+["']phaser["']/, "imports Phaser"],
  [/\bwindow\b|\bdocument\b|\bnavigator\b|\blocalStorage\b/, "touches the DOM / browser globals"],
  [/\bsetTimeout\b|\bsetInterval\b|\brequestAnimationFrame\b/, "uses timers"],
  [/\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\b/, "uses the network"],
  [/\bDate\.now\b|\bnew Date\b|\bperformance\.now\b/, "reads the wall clock"],
  [/\bMath\.random\b/, "uses Math.random (use the seeded rng)"],
  [/from\s+["']node:/, "imports a Node module"],
];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

let bad = 0;
for (const file of walk(root).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    const code = line.replace(/\/\/.*$/, "").replace(/^\s*(\/\*|\*).*$/, "");
    for (const [re, why] of forbidden) {
      if (re.test(code)) {
        console.error(`sim purity: ${relative(process.cwd(), file)}:${i + 1} ${why}: ${line.trim()}`);
        bad++;
      }
    }
  });
}
if (bad) {
  console.error(`\n${bad} violation(s) of ADR 0001 (pure simulation package).`);
  process.exit(1);
}
console.log("sim purity check passed");
