// Assign a Lucide icon to every `amenity` record.
//
// The `icon` field is a free string resolved by src/lib/amenity-icons.ts
// against `icons` from lucide-react; an unknown name silently falls back to
// `Info`. 13 of 20 records were left on "info", and parking carried
// "circle-parking", a name lucide-react no longer exports.
//
// Dry run by default: prints the diff and checks every name against the
// installed lucide-react. Pass --apply to write, then each record that was
// published is published again (the DatoCMS webhook then invalidates the
// site cache, on the primary environment only).
//
//   node --env-file=.env.local scripts/amenity-icons.mjs
//   node --env-file=.env.local scripts/amenity-icons.mjs --apply

import { buildClient } from '@datocms/cma-client-node';
import { icons } from 'lucide-react';

const APPLY = process.argv.includes('--apply');

const client = buildClient({
  apiToken: process.env.DATOCMS_CMA_TOKEN,
  environment: process.env.DATOCMS_ENVIRONMENT || undefined,
});

// record id → Lucide name (kebab-case, like the values already in the CMS).
// Records whose current icon is already right are left out.
const ICONS = {
  1243790: 'volume-off', // Quiet apartment despite the central location
  1274805: 'bath', // Jacuzzi bathtub (was "bubbles")
  1274815: 'circle-letter-p', // Parking (was "circle-parking", no longer exported)
  1274823: 'flower-2', // Private garden
  1275108: 'sunset', // Private roof terrace over the rooftops
  1690877: 'heater', // Independent heating
  2116640: 'tv-minimal-play', // Smart TV with Netflix (was "monitor-play")
  4490655: 'laptop-minimal', // Laptop-friendly workspace
  5160883: 'washing-machine', // Washer, drying rack, iron (duplicate of the next)
  'NVazbnvnRg-WhGkum6a3Hg': 'washing-machine', // Washer, drying rack, iron
  5162896: 'fan', // Ceiling fan
  5162979: 'fence', // Internal balcony over the courtyard (no "balcony" icon)
  5627131: 'sofa', // Sofa bed
  8074243: 'shield-plus', // COVID-19 (content probably outdated)
  146825363: 'arrow-up-down', // Lift (Lucide has no elevator icon)
  148351201: 'car-front', // Outside the ZTL
  'MdzL-tAcS1OiQEkeJcz2og': 'tree-deciduous', // Private quiet courtyard
};

const toPascal = (s) =>
  s
    .split('-')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('');

const missing = Object.values(ICONS).filter((name) => !icons[toPascal(name)]);
if (missing.length) {
  console.error(`Not exported by the installed lucide-react: ${missing.join(', ')}`);
  process.exit(1);
}

const records = [];
for await (const record of client.items.listPagedIterator({
  filter: { type: 'amenity' },
  version: 'current',
})) {
  records.push(record);
}

const byId = new Map(records.map((r) => [String(r.id), r]));
const unknownIds = Object.keys(ICONS).filter((id) => !byId.has(id));
if (unknownIds.length) {
  console.error(`Records not found in this environment: ${unknownIds.join(', ')}`);
  process.exit(1);
}

const name = (r) => (typeof r.name === 'object' ? (r.name?.en ?? r.name?.it) : r.name);

for (const r of records) {
  const next = ICONS[String(r.id)];
  const flag = next && next !== r.icon ? `→ ${next}` : '(unchanged)';
  const status = r.meta?.status;
  console.log(
    `${String(r.id).padEnd(24)} ${String(r.icon).padEnd(18)} ${flag.padEnd(22)} [${status}] ${name(r)}`,
  );
}

const changes = records.filter((r) => ICONS[String(r.id)] && ICONS[String(r.id)] !== r.icon);
console.log(
  `\n${changes.length} record(s) to update${APPLY ? '' : ' — dry run, pass --apply to write'}.`,
);
if (!APPLY) process.exit(0);

for (const r of changes) {
  const wasPublished = r.meta?.status === 'published';
  await client.items.update(r.id, { icon: ICONS[String(r.id)] });
  if (wasPublished) await client.items.publish(r.id);
  console.log(`updated ${r.id}${wasPublished ? ' + published' : ''}`);
}
