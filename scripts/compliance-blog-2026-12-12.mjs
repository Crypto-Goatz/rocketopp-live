#!/usr/bin/env node
/**
 * Blog edits, 2026-12-12 (owner ruling: "free app, paid CRM" — a CRM account only on a plan of $97/mo or more).
 *
 * The post bodies live in `blog_posts` (Supabase rtwtaisjtvdajrdyivkn), not in this repo, so a code deploy
 * cannot change them. This script makes these edits, exactly and reversibly:
 *
 *   gohighlevel-all-in-one-platform-for-agencies   UNPUBLISHED (status -> 'draft'), and its "run our own agency on"
 *                                                  sentence + "How we think about it" section removed. Owner may
 *                                                  republish it with --revert.
 *   white-labeling-for-agencies-your-brand-our-infrastructure
 *                                                  sign-up no longer described as creating a CRM sub-location.
 *   why-your-crm-needs-ai-orchestration-not-just-automation
 *                                                  "auto-provisioning creates your sub-location" + "Get started free"
 *                                                  -> connect the CRM you already have; "Get started".
 *   scaling-from-5-to-50-clients-without-hiring    "Start free" -> "Get started".
 *   building-ai-agents-that-actually-execute       "auto-provisioning creates your sub-location" -> link the CRM account
 *                                                  you already have.
 *   0ncore-saas-factory-build-your-own-platform-in-days
 *                                                  sign-up no longer described as provisioning a CRM sub-location
 *                                                  (body + meta_description).
 *
 *   node scripts/compliance-blog-2026-12-12.mjs           dry run: shows what would change, writes nothing
 *   node scripts/compliance-blog-2026-12-12.mjs --apply   saves the touched rows to the backup file FIRST, then updates
 *   node scripts/compliance-blog-2026-12-12.mjs --revert  restores content, meta_description and status from the backup
 *
 * The backup holds the original post text, so it is written OUTSIDE this (public) repo:
 * ~/.0n/backups/compliance-blog-2026-12-12.backup.json (~/.0n is git-ignored). Override with BLOG_BACKUP=<path>.
 *
 * Every edit must match exactly once or the script refuses to write anything. Reads SUPABASE_SERVICE_ROLE_KEY and
 * NEXT_PUBLIC_SUPABASE_URL from the environment or .env.local; never prints them.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const BACKUP = process.env.BLOG_BACKUP || join(homedir(), '.0n', 'backups', 'compliance-blog-2026-12-12.backup.json')

function env(name) {
  if (process.env[name]) return process.env[name]
  try {
    for (const line of readFileSync(join(here, '..', '.env.local'), 'utf8').split('\n')) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
      if (m && m[1] === name) return m[2].trim().replace(/^["']|["']$/g, '')
    }
  } catch {}
  return ''
}
const URL_ = env('NEXT_PUBLIC_SUPABASE_URL')
const KEY = env('SUPABASE_SERVICE_ROLE_KEY')
if (!URL_ || !KEY) { console.error('missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY'); process.exit(1) }
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }

const once = (s, old, neu, label) => {
  const n = s.split(old).length - 1
  if (n !== 1) throw new Error(`${label}: expected 1 match, found ${n}`)
  return s.replace(old, neu)
}

/** Body edits: (content) => new content. */
const EDITS = {
  'gohighlevel-all-in-one-platform-for-agencies': (c) => {
    c = once(c, ' We only recommend tools we actually run our own agency on.*', '*', 'disclosure sentence')
    const head = '\n## How we think about it\n'
    if (c.split(head).length - 1 !== 1) throw new Error('"How we think about it" section: expected 1 match')
    return c.slice(0, c.indexOf(head)).replace(/\s+$/, '') + '\n'
  },
  'white-labeling-for-agencies-your-brand-our-infrastructure': (c) => {
    c = once(c,
      '2. **Auto-provision clients** — when a client signs up, 0nCore creates their CRM sub-location, seeds K-layers, enables capabilities',
      '2. **Provision clients** — when a client signs up, 0nCore seeds K-layers and enables capabilities. A client\'s own CRM account comes only with a paid CRM plan',
      'step 2')
    c = once(c,
      '  2. Provision CRM sub-location\n  3. Enable CRO9 add-on + trial\n  4. Seed K-layers (capabilities + company)\n  5. Create initial site entry\n',
      '  2. Enable CRO9 add-on + trial\n  3. Seed K-layers (capabilities + company)\n  4. Create initial site entry\n',
      'SaaS Factory block')
    return c
  },
  'why-your-crm-needs-ai-orchestration-not-just-automation': (c) => {
    c = once(c, '0nCore connects to your current CRM as a sub-location, imports', '0nCore connects to your current CRM, imports', 'getting started para')
    c = once(c, '1. **Connect your CRM** — auto-provisioning creates your sub-location in 30 seconds', '1. **Connect your CRM** — link the CRM account you already have', 'step 1')
    c = once(c, '[Get started free →](/login)*', '[Get started →](/login)*', 'footer CTA')
    return c
  },
  'scaling-from-5-to-50-clients-without-hiring': (c) => once(c, '[Start free →](/login)*', '[Get started →](/login)*', 'footer CTA'),
  'building-ai-agents-that-actually-execute': (c) =>
    once(c, '1. **Connect your CRM** — auto-provisioning creates your sub-location\n', '1. **Connect your CRM** — link the CRM account you already have\n', 'step 1'),
  '0ncore-saas-factory-build-your-own-platform-in-days': (c) => {
    c = once(c,
      '1. Creates a Supabase auth account\n2. Provisions a CRM sub-location\n3. Enables CRO9 add-on capabilities\n4. Seeds K-layers (platform capabilities + company info)\n5. Creates the initial CRO9 site entry\n6. Returns a dashboard URL\n',
      '1. Creates a Supabase auth account\n2. Enables CRO9 add-on capabilities\n3. Seeds K-layers (platform capabilities + company info)\n4. Creates the initial CRO9 site entry\n5. Returns a dashboard URL\n',
      'provisioning steps')
    c = once(c, '  Auth account + CRM sub-location + K-layers + Capabilities →\n', '  Auth account + K-layers + Capabilities →\n', 'pattern block')
    return c
  },
}

/** meta_description edits: (meta) => new meta. */
const META = {
  '0ncore-saas-factory-build-your-own-platform-in-days': (m) =>
    once(m, 'CRM sub-locations, K-layers, Stripe Connect.', 'K-layers, capabilities, Stripe Connect.', 'meta_description'),
}

/** Posts taken off the site (status -> 'draft'); --revert puts the original status back. */
const UNPUBLISH = new Set(['gohighlevel-all-in-one-platform-for-agencies'])

const mode = process.argv.includes('--apply') ? 'apply' : process.argv.includes('--revert') ? 'revert' : 'dry'
const slugs = [...new Set([...Object.keys(EDITS), ...Object.keys(META), ...UNPUBLISH])]

async function patch(id, fields) {
  const r = await fetch(`${URL_}/rest/v1/blog_posts?id=eq.${id}`, { method: 'PATCH', headers: { ...H, Prefer: 'return=minimal' }, body: JSON.stringify(fields) })
  if (!r.ok) throw new Error(`update ${id}: HTTP ${r.status} ${await r.text()}`)
}

if (mode === 'revert') {
  if (!existsSync(BACKUP)) { console.error(`no backup at ${BACKUP}; nothing to revert`); process.exit(1) }
  for (const row of JSON.parse(readFileSync(BACKUP, 'utf8'))) {
    const fields = { content: row.content }
    if ('meta_description' in row) fields.meta_description = row.meta_description
    if ('status' in row) fields.status = row.status
    await patch(row.id, fields)
    console.log('restored', row.slug)
  }
  process.exit(0)
}

const q = `${URL_}/rest/v1/blog_posts?select=id,slug,content,meta_description,status&slug=in.(${slugs.join(',')})`
const res = await fetch(q, { headers: H })
if (!res.ok) { console.error('read failed', res.status); process.exit(1) }
const rows = await res.json()
if (rows.length !== slugs.length) { console.error(`expected ${slugs.length} rows, got ${rows.length}`); process.exit(1) }

const out = []
for (const row of rows) {
  // Every edit runs (and throws on any mismatch) before anything is written.
  const fields = {}
  if (EDITS[row.slug]) fields.content = EDITS[row.slug](row.content)
  if (META[row.slug]) fields.meta_description = META[row.slug](row.meta_description || '')
  if (UNPUBLISH.has(row.slug)) fields.status = 'draft'
  out.push({ row, fields })
  const parts = []
  if (fields.content !== undefined) parts.push(`content ${row.content.length} -> ${fields.content.length} chars`)
  if (fields.meta_description !== undefined) parts.push('meta_description edited')
  if (fields.status !== undefined) parts.push(`status ${row.status} -> ${fields.status}`)
  console.log(`${row.slug}: ${parts.join('; ')}`)
}
if (mode === 'dry') { console.log(`dry run: nothing written (use --apply). Backup would go to ${BACKUP}`); process.exit(0) }

if (!existsSync(BACKUP)) {
  mkdirSync(dirname(BACKUP), { recursive: true })
  writeFileSync(BACKUP, JSON.stringify(rows.map(({ id, slug, content, meta_description, status }) => ({ id, slug, content, meta_description, status })), null, 2))
  console.log('backup written to', BACKUP)
}
for (const { row, fields } of out) { await patch(row.id, fields); console.log('updated', row.slug) }
