// Boost X entry validator (Node 22, standard library only, no network).
// Reads POSTS.json from the repository root, checks that it lists 1-4 distinct
// X post URLs from a single account, then writes a canonical copy to the
// output directory and reads it back to prove the bytes landed intact.
// Local run: mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const botDir = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const POST_URL = /^https:\/\/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/([0-9]+)$/;

function fail(message: string): never {
  console.error(`POSTS.json rejected: ${message}`);
  process.exit(1);
}

let raw: string;
try {
  raw = readFileSync(join(botDir, 'POSTS.json'), 'utf8');
} catch (err) {
  fail(`cannot read POSTS.json in ${botDir}: ${(err as Error).message}`);
}

let parsed: unknown;
try {
  parsed = JSON.parse(raw!);
} catch {
  fail('not valid JSON');
}

const posts = (parsed as { posts?: unknown })?.posts;
if (!Array.isArray(posts) || posts.length < 1 || posts.length > 4) {
  fail('posts must be an array of 1 to 4 URLs');
}

const seenIds = new Set<string>();
let handle: string | null = null;
const canonical: string[] = [];
for (const entry of posts) {
  if (typeof entry !== 'string') fail('every post must be a string URL');
  const match = POST_URL.exec(entry.trim());
  if (!match) fail(`not an X post URL: ${entry}`);
  const [, account, id] = match;
  if (/^0+$/.test(id) || (id.length > 1 && id.startsWith('0'))) fail(`post id is not a real status id: ${id}`);
  if (handle === null) handle = account.toLowerCase();
  if (account.toLowerCase() !== handle) fail(`posts span more than one account (${handle} and ${account})`);
  if (seenIds.has(id)) fail(`duplicate post id ${id}`);
  seenIds.add(id);
  canonical.push(`https://x.com/${account}/status/${id}`);
}

const payload = `${JSON.stringify({ posts: canonical }, null, 2)}\n`;
mkdirSync(outputDir, { recursive: true });
const target = join(outputDir, 'POSTS.json');
writeFileSync(target, payload, 'utf8');
const readBack = readFileSync(target, 'utf8');
if (readBack !== payload) fail('output read-back does not match the canonical payload');
console.log(`validated ${canonical.length} post(s) from @${handle}; wrote ${target}`);
