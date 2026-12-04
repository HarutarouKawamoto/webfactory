import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import YAML from 'yaml';
import { z } from 'zod';
import { BriefSchema, type Brief } from './schema/brief.js';
import { SpecSchema, validateCollection, type Spec } from './schema/spec.js';
import { lintSpec } from './schema/spec-lint.js';
import { p } from './paths.js';

export class ValidationError extends Error {
  constructor(
    readonly what: string,
    readonly problems: string[],
  ) {
    super(`${what} is invalid:\n- ${problems.join('\n- ')}`);
  }
}

const issues = (e: z.ZodError) => e.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`);

export async function loadBrief(id: string): Promise<Brief> {
  const raw = YAML.parse(await readFile(p.brief(id), 'utf8'));
  const parsed = BriefSchema.safeParse(raw);
  if (!parsed.success) throw new ValidationError(`briefs/${id}.yaml`, issues(parsed.error));
  if (parsed.data.id !== id)
    throw new ValidationError(`briefs/${id}.yaml`, [`id "${parsed.data.id}" must match the file name`]);
  return parsed.data;
}

export function parseSpec(raw: unknown, brief?: Brief): Spec {
  const parsed = SpecSchema.safeParse(raw);
  if (!parsed.success) throw new ValidationError('spec.json', issues(parsed.error));
  const spec = parsed.data;
  if (brief) {
    const problems: string[] = [];
    if (spec.id !== brief.id) problems.push(`id must be "${brief.id}"`);
    if (spec.archetype !== brief.archetype) problems.push(`archetype must be "${brief.archetype}"`);
    // Traceability: every must-have in the human's brief is proven by at least one example.
    for (const must of brief.must) {
      if (!spec.acceptance.some((a) => a.covers.includes(must)))
        problems.push(`brief must-have not covered by any acceptance example: "${must}"`);
    }
    const unknown = spec.acceptance.flatMap((a) =>
      a.covers.filter((c) => !brief.must.includes(c)).map((c) => `${a.id} covers "${c}", which is not in the brief`),
    );
    problems.push(...unknown);
    if (brief.archetype === 'landing' && (spec.variants?.length ?? 1) !== brief.variants) {
      problems.push(`brief asks for ${brief.variants} variant(s), spec defines ${spec.variants?.length ?? 1}`);
    }
    // Spec lint (schema/spec-lint.ts): the patterns the AI review kept vetoing, caught here for free.
    problems.push(...lintSpec(spec, brief).errors);
    if (problems.length) throw new ValidationError('spec.json', problems);
  }
  return spec;
}

export async function loadSpec(id: string, brief?: Brief): Promise<Spec> {
  if (!existsSync(p.spec(id))) {
    throw new ValidationError(`sites/${id}/spec/spec.json`, [
      `not written yet — run \`npm run factory -- new ${id}\` to have the spec AI draft it`,
    ]);
  }
  const spec = parseSpec(JSON.parse(await readFile(p.spec(id), 'utf8')), brief);
  if (spec.data) {
    const file = p.specData(id, spec.data.collection);
    if (!existsSync(file)) throw new ValidationError('spec data', [`missing ${path.basename(file)} in spec/data/`]);
    const problems = validateCollection(spec.data, JSON.parse(await readFile(file, 'utf8')));
    if (problems.length) throw new ValidationError(`spec/data/${spec.data.collection}.json`, problems.slice(0, 20));
  }
  return spec;
}

export async function writeFileEnsured(file: string, content: string) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content);
}

export async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as T;
  } catch {
    return fallback;
  }
}
