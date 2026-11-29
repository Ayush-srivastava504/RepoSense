import test from 'node:test';
import assert from 'node:assert/strict';
import { itemListSchema, faqSchema, safeJsonLd } from '../lib/structuredData';
import { directoryLabel } from '../lib/companies';
import { companyIsThin } from '../lib/seo/hubThresholds';
import { truncateTitleForSerp } from '../lib/seo/seoMetrics';
import { companyOgImageUrl } from '../lib/seo/ogImage';

test('itemListSchema numbers entries from startPosition and counts them', () => {
    const s = itemListSchema('Companies A', [{ name: 'Acme', url: 'https://x/a' }, { name: 'Apex', url: 'https://x/b' }], 101);
    assert.equal(s.numberOfItems, 2);
    assert.deepEqual(s.itemListElement.map((i) => i.position), [101, 102]);
    assert.equal(s['@type'], 'ItemList');
});

test('directoryLabel', () => {
    assert.equal(directoryLabel('a'), 'A');
    assert.equal(directoryLabel('0-9'), '0-9');
    assert.equal(directoryLabel('other'), 'Other');
});

test('company title is pixel-truncated for very long names', () => {
    const long = `${'International Business Machines Corporation of Somewhere '.repeat(2)}Jobs & Internships — Openings, Hiring Process`;
    const t = truncateTitleForSerp(long);
    assert.ok(t.length < long.length && t.endsWith('…'));
    assert.equal(truncateTitleForSerp('Acme Jobs & Internships — Current Openings'), 'Acme Jobs & Internships — Current Openings');
});

test('thin gate: 1 job + 5 topics is indexable, 1 job + 4 topics is not', () => {
    assert.equal(companyIsThin(1, false, 5), false);
    assert.equal(companyIsThin(1, false, 4), true);
    assert.equal(companyIsThin(2, false, 0), false);
});

test('faqSchema + safeJsonLd escape angle brackets; company og url shape', () => {
    const json = safeJsonLd(faqSchema([{ question: 'Is it <b>ok</b>?', answer: 'Yes.' }]));
    assert.ok(!json.includes('<b>'));
    assert.equal(companyOgImageUrl('acme').endsWith('/og/company/acme.png'), true);
});

import { companyOrganizationSchema } from '../lib/structuredData';

test('company Organization schema never carries a favicon-service logo', () => {
    const s = companyOrganizationSchema({ name: 'Acme', pageUrl: 'https://x/companies/acme', officialDomain: 'acme.com', isOfficialDomain: true, description: 'Acme builds things.' }) as Record<string, unknown>;
    assert.equal('logo' in s, false);
    assert.equal(s.url, 'https://acme.com');
    assert.equal(s.description, 'Acme builds things.');
});

// ---------- getCompanyBySlug: "couldn't load" must never become a cached 404 ----------
import { getCompanyBySlug } from '../lib/companies';

async function withFetch(handler: (url: string) => Response, fn: () => Promise<void>) {
    const real = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => handler(String(input))) as typeof fetch;
    try { await fn(); } finally { globalThis.fetch = real; }
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const LIST = { top: { companies: [{ company: 'Amazon', job_count: 60, tier: 'top' }], total: 1 }, mass_hire: { companies: [], total: 0 }, startup: { companies: [], total: 0 } };

test('getCompanyBySlug finds a listed company, and 404s only when the API says it does not exist', async () => {
    await withFetch((u) => (u.includes('by-slug') ? json({ detail: 'not found' }, 404) : json(LIST)), async () => {
        assert.equal((await getCompanyBySlug('amazon'))?.company, 'Amazon');
        assert.equal(await getCompanyBySlug('no-such-co'), null);
    });
});

test('getCompanyBySlug throws (never null) when the API is rate limited or down', async () => {
    await withFetch(() => json({ detail: 'Rate limit exceeded' }, 429), async () => {
        await assert.rejects(getCompanyBySlug('amazon'));
    });
    // list down + entity 404 is not proof the company is gone: it may be listed but have no entity row
    await withFetch((u) => (u.includes('by-slug') ? json({}, 404) : json({}, 503)), async () => {
        await assert.rejects(getCompanyBySlug('amazon'));
    });
});

test('getCompanyBySlug falls back to the company entity when the company is not in the list', async () => {
    await withFetch((u) => (u.includes('by-slug') ? json({ slug: 'tata-elxsi', name: 'Tata Elxsi', job_count: 0, topics: [] }) : json(LIST)), async () => {
        assert.equal((await getCompanyBySlug('tata-elxsi'))?.company, 'Tata Elxsi');
    });
});
