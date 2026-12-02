// Assign a Lucide icon to every `amenity`, `comfort` and `essential` record.
//
// The `icon` field of the three models is a free string resolved by
// src/lib/amenity-icons.ts against `icons` from lucide-react; an unknown name
// silently falls back to `Info`. Most records were left on "info", and some
// carried names lucide-react no longer exports ("circle-parking",
// "square-parking", "bottle").
//
// Dry run by default: prints the diff and checks every name against the
// installed lucide-react. Pass --apply to write, then each record that was
// published is published again (the DatoCMS webhook then invalidates the
// site cache, on the primary environment only).
//
//   node --env-file=.env.local scripts/list-icons.mjs
//   node --env-file=.env.local scripts/list-icons.mjs --apply

import { buildClient } from '@datocms/cma-client-node';
import { icons } from 'lucide-react';

const APPLY = process.argv.includes('--apply');

const client = buildClient({
  apiToken: process.env.DATOCMS_CMA_TOKEN,
  environment: process.env.DATOCMS_ENVIRONMENT || undefined,
});

// model → record id → Lucide name (kebab-case, like the values already in the
// CMS). Records whose current icon is already right are left out.
const ICONS = {
  amenity: {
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
  },
  comfort: {
    KzAvDMvLR0qpHBoFajjCJg: 'circle-letter-p', // Parking (was "square-parking", no longer exported)
    bp7rE3WqTCOrlkLMF8XpeQ: 'concierge-bell', // Acacia guest support
    'MohTsKJ-SAuFIEYb8yKrtA': 'luggage', // Luggage storage at Acacia reception
  },
  essential: {
    1274792: 'bed-double', // Percale bed linen, bath and kitchen set
    1275019: 'soap-dispenser-droplet', // Acqua dell'Elba courtesy set (was "bottle", no longer exported)
    1274849: 'luggage', // Luggage storage at Acacia reception
    1274844: 'key-round', // Easy self check-in and check-out
    5147365: 'clock-4', // Check-in 4-8 pm (was "circle-check-big")
  },
};

const toPascal = (s) =>
  s
    .split('-')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('');

const missing = Object.values(ICONS)
  .flatMap((m) => Object.values(m))
  .filter((name) => !icons[toPascal(name)]);
if (missing.length) {
  console.error(`Not exported by the installed lucide-react: ${missing.join(', ')}`);
  process.exit(1);
}

const name = (r) => (typeof r.name === 'object' ? (r.name?.en ?? r.name?.it) : r.name);
const changes = [];

for (const [type, map] of Object.entries(ICONS)) {
  const records = [];
  for await (const record of client.items.listPagedIterator({
    filter: { type },
    version: 'current',
  })) {
    records.push(record);
  }

  const ids = new Set(records.map((r) => String(r.id)));
  const unknownIds = Object.keys(map).filter((id) => !ids.has(id));
  if (unknownIds.length) {
    console.error(`${type}: records not found in this environment: ${unknownIds.join(', ')}`);
    process.exit(1);
  }

  console.log(`\n## ${type}`);
  for (const r of records) {
    const next = map[String(r.id)];
    const flag = next && next !== r.icon ? `→ ${next}` : '(unchanged)';
    console.log(
      `${String(r.id).padEnd(24)} ${String(r.icon).padEnd(18)} ${flag.padEnd(26)} [${r.meta?.status}] ${name(r)}`,
    );
    if (next && next !== r.icon) changes.push({ record: r, icon: next });
  }
}

console.log(
  `\n${changes.length} record(s) to update${APPLY ? '' : ' — dry run, pass --apply to write'}.`,
);
if (!APPLY) process.exit(0);

for (const { record: r, icon } of changes) {
  const wasPublished = r.meta?.status === 'published';
  await client.items.update(r.id, { icon });
  if (wasPublished) await client.items.publish(r.id);
  console.log(`updated ${r.id}${wasPublished ? ' + published' : ''}`);
}
