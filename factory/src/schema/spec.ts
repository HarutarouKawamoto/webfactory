import { z } from 'zod';
import { ARCHETYPES, SiteId } from './brief.js';

/**
 * spec.json — written by the spec AI, approved by a human, then frozen.
 * The acceptance criteria are *examples*, not prose: a tiny DSL the generator turns into
 * Playwright tests mechanically, so no AI stands between the approved examples and the tests.
 */

/** Accessible-role locators only: if a test can find it by role + name, so can a screen reader. */
export const ROLES = [
  'button',
  'link',
  'heading',
  'textbox',
  'spinbutton',
  'combobox',
  'checkbox',
  'radio',
  'listitem',
  'list',
  'img',
  'status',
  'alert',
  'region',
  'navigation',
  'main',
  'banner',
  'contentinfo',
  'article',
  'table',
  'row',
  'cell',
  'progressbar',
  'dialog',
  'form',
  'searchbox',
  'option',
  'tab',
  'tabpanel',
] as const;

export const Target = z.union([
  z.object({ role: z.enum(ROLES), name: z.string().min(1), exact: z.boolean().optional() }).strict(),
  // Like role names, visible text is matched exactly unless the spec opts out with exact: false.
  z.object({ text: z.string().min(1), exact: z.boolean().optional() }).strict(),
]);
export type Target = z.infer<typeof Target>;

const PathRef = z.string().regex(/^\/[a-z0-9\-/]*$/, 'a site path such as / or /products/ethiopia/');

export const Step = z.discriminatedUnion('action', [
  z.object({ action: z.literal('goto'), path: PathRef }).strict(),
  z.object({ action: z.literal('fill'), target: Target, value: z.string() }).strict(),
  z.object({ action: z.literal('click'), target: Target }).strict(),
  z.object({ action: z.literal('select'), target: Target, value: z.string() }).strict(),
  z.object({ action: z.literal('check'), target: Target }).strict(),
]);
export type Step = z.infer<typeof Step>;

export const Expectation = z.union([
  z.object({ target: Target, visible: z.literal(true) }).strict(),
  z.object({ target: Target, hidden: z.literal(true) }).strict(),
  // Wholly inside the first screen (1280×720, no scrolling) — for "最初の画面で…" must-haves.
  z.object({ target: Target, inViewport: z.literal(true) }).strict(),
  // The element's whole text must equal `text` (whitespace-normalised). A substring check would
  // let "250円" satisfy an expected "0円"; opt in with contains: true only for longer prose.
  z.object({ target: Target, text: z.string().min(1), contains: z.boolean().optional() }).strict(),
  z.object({ target: Target, count: z.number().int().min(0) }).strict(),
  z.object({ url: PathRef }).strict(),
  z.object({ title: z.string().min(1) }).strict(),
]);
export type Expectation = z.infer<typeof Expectation>;

export const AcceptanceCriterion = z
  .object({
    id: z.string().regex(/^AC-\d{2,3}$/),
    title: z.string().min(3),
    kind: z.enum(['normal', 'error', 'boundary']),
    /** Which brief `must` items this example proves — the traceability link to human intent. */
    covers: z.array(z.string()).min(1),
    page: PathRef,
    /**
     * Run this example on a phone-sized screen (375×812) instead of the 1280×720 desktop.
     * Every expectation — inViewport included — is then judged on the mobile screen.
     */
    viewport: z.literal('mobile').optional(),
    steps: z.array(Step).default([]),
    expect: z.array(Expectation).min(1, 'an example without an expectation proves nothing'),
  })
  .strict();
export type AcceptanceCriterion = z.infer<typeof AcceptanceCriterion>;

export const Page = z
  .object({
    path: z.string().regex(/^\/([a-z0-9-]+\/|\[[a-z]+\]\/)*$/, 'e.g. / , /result/ , /products/[slug]/'),
    title: z.string().min(1),
    purpose: z.string().min(3),
    sections: z
      .array(z.object({ id: z.string().regex(/^[a-z][a-z0-9-]*$/), purpose: z.string() }).strict())
      .default([]),
  })
  .strict();
export type Page = z.infer<typeof Page>;

const Json = z.unknown();

export const LogicFunction = z
  .object({
    name: z.string().regex(/^[a-z][A-Za-z0-9]*$/),
    /** TypeScript signature, e.g. "(attendees: number, hourlyRate: number, hours: number) => number".
     *  ジェネリック関数は型引数を先頭に書く: "<T>(items: T[]) => T[]" */
    signature: z.string().regex(/^(<[^()]+>\s*)?\(.*\)\s*=>\s*.+$/),
    description: z.string(),
    examples: z
      .array(
        z.union([
          z.object({ args: z.array(Json), returns: Json }).strict(),
          z.object({ args: z.array(Json), throws: z.string().min(1) }).strict(),
        ]),
      )
      .min(2, 'give at least two worked examples per function'),
  })
  .strict();

export const Logic = z
  .object({
    module: z.string().regex(/^[a-z][A-Za-z0-9]*$/),
    functions: z.array(LogicFunction).min(1),
  })
  .strict();

export const FIELD_TYPES = ['string', 'number', 'boolean', 'string[]'] as const;
export const DataCollection = z
  .object({
    collection: z.string().regex(/^[a-z][a-z0-9-]*$/),
    key: z.string().describe('field used as the URL slug'),
    fields: z
      .array(z.object({ name: z.string(), type: z.enum(FIELD_TYPES), required: z.boolean().default(true) }).strict())
      .min(1),
    minEntries: z.number().int().min(1),
  })
  .strict();

/** Archetypes whose spec may declare a data collection (spec/data/<collection>.json). Required for catalog. */
export const DATA_ARCHETYPES: readonly string[] = ['catalog', 'prototype'];

export const Variant = z.object({ id: z.string().regex(/^[a-c]$/), path: PathRef, angle: z.string().min(3) }).strict();

export const SpecSchema = z
  .object({
    id: SiteId,
    archetype: z.enum(ARCHETYPES),
    title: z.string().min(1).max(60),
    description: z.string().min(20).max(160),
    lang: z.literal('ja'),
    audience: z.string(),
    tone: z.string(),
    pages: z.array(Page).min(1),
    acceptance: z.array(AcceptanceCriterion).min(3),
    logic: Logic.optional(),
    data: DataCollection.optional(),
    variants: z.array(Variant).optional(),
    nonGoals: z.array(z.string()).default([]),
  })
  .strict()
  .superRefine((spec, ctx) => {
    const ids = spec.acceptance.map((a) => a.id);
    const dup = ids.find((id, i) => ids.indexOf(id) !== i);
    if (dup) ctx.addIssue({ code: 'custom', message: `duplicate acceptance id ${dup}`, path: ['acceptance'] });
    if (!spec.acceptance.some((a) => a.kind !== 'normal')) {
      ctx.addIssue({ code: 'custom', message: 'include at least one error or boundary example', path: ['acceptance'] });
    }
    if (spec.archetype === 'micro-tool' && !spec.logic) {
      ctx.addIssue({
        code: 'custom',
        message: 'micro-tool specs must define logic with worked examples',
        path: ['logic'],
      });
    }
    if (spec.archetype === 'catalog' && !spec.data) {
      ctx.addIssue({ code: 'custom', message: 'catalog specs must define a data collection', path: ['data'] });
    }
    // A prototype may carry its dummy data the same way (optional): the human approves it in the
    // spec PR, and dynamic detail pages (/meetings/[id]/) get getStaticPaths from it.
    if (!DATA_ARCHETYPES.includes(spec.archetype) && spec.data) {
      ctx.addIssue({
        code: 'custom',
        message: 'only catalog and prototype specs carry a data collection',
        path: ['data'],
      });
    }
    if (spec.archetype === 'landing' && spec.variants) {
      for (const v of spec.variants) {
        if (!spec.pages.some((p) => p.path === v.path)) {
          ctx.addIssue({
            code: 'custom',
            message: `variant ${v.id} points at ${v.path}, which is not a page`,
            path: ['variants'],
          });
        }
      }
    }
  });

export type Spec = z.infer<typeof SpecSchema>;

/** Validate a catalog's entries against the declared fields. Returns human-readable problems. */
export function validateCollection(data: z.infer<typeof DataCollection>, entries: unknown): string[] {
  if (!Array.isArray(entries)) return ['data file must be a JSON array'];
  const problems: string[] = [];
  if (entries.length < data.minEntries)
    problems.push(`expected at least ${data.minEntries} entries, got ${entries.length}`);
  const seen = new Set<string>();
  entries.forEach((e, i) => {
    if (typeof e !== 'object' || e === null) return problems.push(`entry ${i} is not an object`);
    const row = e as Record<string, unknown>;
    for (const f of data.fields) {
      const v = row[f.name];
      if (v === undefined || v === null) {
        if (f.required) problems.push(`entry ${i}: missing ${f.name}`);
        continue;
      }
      const ok =
        f.type === 'string[]' ? Array.isArray(v) && v.every((x) => typeof x === 'string') : typeof v === f.type;
      if (!ok) problems.push(`entry ${i}: ${f.name} should be ${f.type}`);
    }
    const key = row[data.key];
    if (typeof key !== 'string' || !/^[a-z0-9-]+$/.test(key))
      problems.push(`entry ${i}: ${data.key} must be a url-safe slug`);
    else if (seen.has(key)) problems.push(`entry ${i}: duplicate ${data.key} "${key}"`);
    else seen.add(key);
  });
  return problems;
}
