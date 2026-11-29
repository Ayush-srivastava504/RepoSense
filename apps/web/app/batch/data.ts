// Module: app/batch/data.ts
// Defines component(s)/export(s): BATCHES
// Defines function(s): getBatchByYear, getRelatedBatches
// Defines type(s): BatchDefinition
//
// PHASE_PLAN.md Phase 3 item 1 — batch/passout-year hub pages, mirroring
// the existing app/skills/data.ts and app/jobs-in/data.ts curated-list
// pattern rather than generating a page per arbitrary year: batches are
// filtered server-side via GET /api/jobs/?batches=2026 (routes/jobs.py's
// `allowed_passout_years` overlap match, wired through lib/jobs.ts's
// `batches` option), the same way skill/city hubs filter by
// skill/location — this file just curates which years get a static page.
//
// Range covers the graduating classes still realistically job-hunting
// right now plus the next couple of years out, since postings for a given
// passout year start appearing well before that year's students graduate.

import { fitDescription, listOf } from '@/lib/seo/metaDescription';

export interface BatchDefinition {
    year: string;
    metaTitle: string;
    metaDescription: string;
    heroDescription: string;
    relatedYears: string[];
}

function batch(year: string, relatedYears: string[]): BatchDefinition {
    return {
        year,
        metaTitle: `${year} Batch Jobs & Internships for Freshers`,
        metaDescription: `Live jobs and internships open to the ${year} passout batch, from company career pages and job boards, refreshed daily, plus free resume tools.`,
        heroDescription: `Every active job and internship on InternFlow that accepts the ${year} passout batch, aggregated from company career pages and job boards and refreshed daily — with the companies hiring and the tools to get your application ready.`,
        relatedYears,
    };
}

export const BATCHES: BatchDefinition[] = [
    batch('2025', ['2026', '2027', '2024']),
    batch('2026', ['2027', '2025', '2028']),
    batch('2027', ['2026', '2028', '2025']),
    batch('2028', ['2027', '2029', '2026']),
    batch('2029', ['2028', '2027', '2026']),
];

// Who a batch page is for depends on where that class is now: already graduated, in final year, or still studying.
// Indian placement seasons run July–June, so the final-year class from July onwards is next calendar year's batch.
const now = new Date();
const finalYearBatch = now.getUTCMonth() >= 6 ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
for (const b of BATCHES) {
    const y = Number(b.year);
    const lead = y < finalYearBatch
        ? `${b.year} batch jobs for graduates: off-campus drives and fresher roles that still accept ${b.year} passouts, updated daily.`
        : y === finalYearBatch
            ? `${b.year} batch jobs and internships for final-year students: off-campus drives, fresher roles and internships open to ${b.year} passouts.`
            : `Internships and early-career programs open to the ${b.year} batch, for students graduating in ${b.year}, updated daily.`;
    b.metaDescription = fitDescription([
        lead,
        ['Free resume and ATS tools.', 'Free resume tools.'],
    ]);
}

export function getBatchByYear(year: string): BatchDefinition | undefined {
    return BATCHES.find((b) => b.year === year);
}

export function getRelatedBatches(batchDef: BatchDefinition, limit = 4): BatchDefinition[] {
    return batchDef.relatedYears
        .map((year) => getBatchByYear(year))
        .filter((b): b is BatchDefinition => Boolean(b))
        .slice(0, limit);
}
