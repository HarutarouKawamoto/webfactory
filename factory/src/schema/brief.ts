import { z } from 'zod';

/** Gate 0: the only thing a human writes by hand. Everything else is derived from it. */
export const ARCHETYPES = ['landing', 'micro-tool', 'catalog', 'prototype'] as const;
export type Archetype = (typeof ARCHETYPES)[number];

export const SiteId = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{1,40}$/, 'lowercase letters, digits and hyphens (2–41 chars)');

export const BriefSchema = z
  .object({
    id: SiteId,
    archetype: z.enum(ARCHETYPES),
    title: z.string().min(1).max(60),
    goal: z.string().min(10, 'say what the site is for in a full sentence'),
    audience: z.string().min(2),
    tone: z.string().min(2),
    must: z.array(z.string().min(2)).min(1, 'list at least one must-have'),
    variants: z.number().int().min(1).max(3).default(1),
    content: z.string().optional().describe('Hints about the content or data, e.g. "30 products"'),
    notes: z.string().optional(),
  })
  .strict()
  .refine((b) => b.variants === 1 || b.archetype === 'landing', {
    message: 'variants > 1 is only meaningful for landing pages (A/B tests)',
    path: ['variants'],
  });

export type Brief = z.infer<typeof BriefSchema>;
