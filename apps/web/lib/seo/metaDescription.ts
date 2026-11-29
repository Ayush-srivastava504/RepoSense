// Module: lib/seo/metaDescription.ts
// Builds meta descriptions from a page's real data instead of a fixed sentence with a name swapped in.
//
// fitDescription() takes clauses in priority order. The first is always kept (cut at a word boundary
// only if it alone is too long); every later clause is added only if it still fits, so lower-priority
// facts drop out first and a description never ends mid-word or with "…".
// A clause can also be a list of alternatives, longest first: the first one that fits is used, and at
// most one of them is ever added.
import type { Job } from '@/lib/jobs';
import type { Hackathon } from '@/lib/hackathons';

export const META_DESCRIPTION_MAX = 158;

type Clause = string | false | null | undefined;

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

function cutAtWord(text: string, max: number): string {
    if (text.length <= max)
        return text;
    const slice = text.slice(0, max);
    const lastSpace = slice.lastIndexOf(' ');
    const cut = slice.slice(0, lastSpace > 40 ? lastSpace : max);
    // Don't leave a dangling joining word ("…, REST APIs and.").
    return cut.replace(/[\s,;:–—-]+$/, '').replace(/\s+(and|or|like|such as|with|for|to|of|the|a|an|in|at|by)$/i, '') + '.';
}

/** Join clauses in priority order, skipping any that would push the text past `max`. */
export function fitDescription(clauses: (Clause | Clause[])[], max: number = META_DESCRIPTION_MAX): string {
    const groups = clauses
        .map((c) => (Array.isArray(c) ? c : [c]).filter((x): x is string => Boolean(x && clean(x))).map(clean))
        .filter((g) => g.length > 0);
    if (groups.length === 0)
        return '';
    const [first, ...rest] = groups;
    let out = first.find((x) => x.length <= max) ?? cutAtWord(first[first.length - 1], max);
    for (const group of rest) {
        const pick = group.find((x) => out.length + 1 + x.length <= max);
        if (pick)
            out = `${out} ${pick}`;
    }
    return out;
}

/** "a, b and c" */
export function listOf(items: string[], max = 3): string {
    const xs = items.filter(Boolean).slice(0, max);
    if (xs.length <= 1)
        return xs.join('');
    return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}

/** Candidate lists from longest to shortest, for use as fitDescription alternatives. */
function shrinkingLists(items: string[], from: number, make: (list: string) => string): string[] {
    const out: string[] = [];
    for (let n = Math.min(from, items.length); n >= 1; n--)
        out.push(make(listOf(items, n)));
    return out;
}

/** Leading sentences of a longer text that together stay within `max`. */
export function leadingSentences(text: string | undefined | null, max = 150): string[] {
    if (!text)
        return [];
    const sentences = clean(text).match(/[^.!?]+[.!?]+(\s|$)/g)?.map((s) => s.trim()) ?? [];
    const out: string[] = [];
    let acc = '';
    for (const s of sentences) {
        const next = acc ? `${acc} ${s}` : s;
        if (next.length > max)
            break;
        acc = next;
        out.unshift(acc);
    }
    return out; // longest first
}

const cityOf = (location?: string) => (location ? location.split(',')[0].trim() : '');

function experienceText(job: Job): string | null {
    const { experience_min: lo, experience_max: hi } = job;
    if (lo == null && hi == null)
        return null;
    if ((lo ?? 0) === 0 && (hi ?? 0) <= 1)
        return 'open to freshers';
    if (lo != null && hi != null && hi > lo)
        return `${lo}–${hi} years' experience`;
    return `${lo ?? hi}+ years' experience`;
}

function batchText(job: Job): string | null {
    const ys = [...(job.allowed_passout_years ?? [])].sort();
    if (ys.length === 0)
        return null;
    return ys.length === 1 ? `${ys[0]} batch` : `${ys[0]}–${ys[ys.length - 1]} batches`;
}

/** Job, internship and remote-job detail pages. */
export function jobMetaDescription(job: Job, kind: 'job' | 'internship' | 'remote' = 'job'): string {
    const isIntern = kind === 'internship' || job.type === 'internship';
    const where = job.is_remote || kind === 'remote' ? 'remote' : cityOf(job.location);
    const role = isIntern && !/intern/i.test(job.title) ? `${job.title} internship` : job.title;
    const lead = `${role} at ${job.company}${where ? (where === 'remote' ? ' (remote)' : ` in ${where}`) : ''}.`;
    const pay = isIntern ? job.stipend || job.salary : job.salary || job.stipend;
    const facts = [
        isIntern ? null : job.type === 'contract' ? 'Contract' : job.type === 'part-time' ? 'Part-time' : 'Full-time',
        job.work_mode && /hybrid/i.test(job.work_mode) ? 'hybrid' : null,
        experienceText(job),
        pay ? `${isIntern ? 'stipend' : 'pay'} ${pay}` : null,
        batchText(job),
    ].filter(Boolean) as string[];
    const factLine = facts.length ? `${facts.join(', ').replace(/^./, (c) => c.toUpperCase())}.` : null;
    const skills = (job.required_skills?.length ? job.required_skills : job.enriched_keywords) ?? [];
    return fitDescription([
        lead,
        factLine,
        shrinkingLists(skills, 4, (l) => `Skills: ${l}.`),
        job.allowed_degrees?.length ? shrinkingLists(job.allowed_degrees, 3, (l) => `For ${l} graduates.`) : null,
        // Thin listings get a sentence of the AI overview, so the description still says what the job is.
        ...(skills.length === 0 ? [leadingSentences(job.enriched_overview, 100)] : []),
        ['See eligibility, how to prepare and apply on the company site.', 'See eligibility and apply.'],
    ]);
}

/** Government job detail pages. */
export function governmentJobMetaDescription(job: Job, lastDate: string | null): string {
    const lead = job.department ? `${job.department} recruitment: ${job.title}.` : `${job.title}.`;
    return fitDescription([
        lead,
        job.vacancies ? `${job.vacancies} vacancies.` : null,
        lastDate ? `Last date to apply: ${lastDate}.` : null,
        job.location ? `Location: ${cityOf(job.location)}.` : null,
        ['Check eligibility, age limit, fees and the official notification.', 'Check eligibility and the official notification.', 'See the official notification.'],
    ]);
}

/** Company hub pages. */
export function companyMetaDescription(p: {
    company: string; jobCount: number; location?: string; overview?: string | null; hasHiringProcess: boolean; page?: number;
}): string {
    const where = cityOf(p.location);
    const roles = p.jobCount === 1 ? '1 open role' : `${p.jobCount} open jobs and internships`;
    const lead = p.jobCount > 0
        ? `${p.company} is hiring: ${roles}${where ? `, including in ${where}` : ''}.`
        : `${p.company} jobs, internships and company profile.`;
    return fitDescription([
        lead,
        p.page && p.page > 1 ? `Page ${p.page}.` : null,
        leadingSentences(p.overview, 90),
        p.hasHiringProcess
            ? ['See the hiring process and the skills each role asks for.', 'See the hiring process.']
            : ['See the skills each role asks for and apply on the official site.', 'See the skills each role asks for.'],
        'Updated daily.',
    ]);
}

/** Hackathon detail pages. */
export function hackathonMetaDescription(h: Hackathon, deadline: string | null): string {
    const mode = h.participation_mode === 'online' ? 'Online' : h.participation_mode === 'hybrid' ? 'Hybrid' : h.location ? cityOf(h.location) : null;
    const team = h.team_size_max
        ? `teams of ${h.team_size_min && h.team_size_min !== h.team_size_max ? `${h.team_size_min}–` : h.team_size_min === h.team_size_max ? '' : 'up to '}${h.team_size_max}`
        : null;
    const facts = [mode && `${mode} hackathon`, h.organizer && `by ${h.organizer}`].filter(Boolean).join(' ');
    return fitDescription([
        `${h.title}${facts ? `: ${facts}` : ''}.`,
        h.prize_pool_text ? `Prizes: ${h.prize_pool_text}.` : null,
        deadline ? `Register by ${deadline}.` : null,
        h.themes?.length ? shrinkingLists(h.themes, 3, (l) => `Themes: ${l}.`) : null,
        team ? `For ${team}.` : null,
        h.is_student_friendly ? 'Student friendly.' : null,
        leadingSentences(h.description, 100),
        ['Dates, eligibility and how to register.', 'How to register.'],
    ]);
}
