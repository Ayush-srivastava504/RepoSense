// Module: app/careers/data.ts
// Defines component(s)/export(s): CAREERS
// Defines function(s): getCareerBySlug, getRelatedCareers
// Defines type(s): CareerDefinition

import { fitDescription, listOf } from '@/lib/seo/metaDescription';
import { SKILLS } from '@/app/skills/data';

export interface CareerDefinition {
    slug: string;
    name: string;
    searchTerm: string;
    metaTitle: string;
    metaDescription: string;
    heroDescription: string;
    whatTheyDo: string[];
    relatedSkillSlugs: string[];
    relatedSlugs: string[];
}

function career(
    slug: string,
    name: string,
    searchTerm: string,
    whatTheyDo: string[],
    relatedSkillSlugs: string[],
    relatedSlugs: string[],
): CareerDefinition {
    return {
        slug,
        name,
        searchTerm,
        metaTitle: `${name} Career Path — Skills, Jobs & Resume Guide`,
        metaDescription: `What a ${name} does, the skills employers screen for, live jobs and internships, and how to write a resume for the role.`,
        heroDescription: `A one-stop overview of the ${name} path: what the role actually involves, the skills that show up in real job descriptions, live openings you can apply to right now, and how to get your resume and interview prep in shape.`,
        whatTheyDo,
        relatedSkillSlugs,
        relatedSlugs,
    };
}

export const CAREERS: CareerDefinition[] = [
    career(
        'software-engineer',
        'Software Engineer',
        'software engineer',
        [
            'Designs, writes, and maintains code for applications, services, or internal tools',
            'Works with a team through code review, version control, and shared coding standards',
            'Debugs production issues and writes automated tests to prevent regressions',
            'Participates in system design discussions as projects grow in scale',
        ],
        ['dsa', 'backend-development', 'react', 'git', 'sql'],
        ['ai-ml-engineer', 'devops-engineer', 'data-engineer'],
    ),
    career(
        'ai-ml-engineer',
        'AI/ML Engineer',
        'machine learning engineer',
        [
            'Builds and trains models for tasks like classification, recommendation, or NLP',
            'Cleans and prepares datasets, then evaluates models against real metrics',
            'Deploys models into production systems and monitors their performance over time',
            'Works closely with data engineers to keep training data pipelines reliable',
        ],
        ['machine-learning', 'python', 'data-analysis', 'sql'],
        ['data-engineer', 'data-analyst', 'software-engineer'],
    ),
    career(
        'devops-engineer',
        'DevOps Engineer',
        'devops engineer',
        [
            'Builds and maintains CI/CD pipelines so code ships to production reliably',
            'Manages cloud infrastructure, often using infrastructure-as-code tools',
            'Sets up monitoring, alerting, and incident response for live systems',
            'Works with engineering teams to reduce deployment friction and downtime',
        ],
        ['devops', 'docker', 'kubernetes', 'aws'],
        ['software-engineer', 'data-engineer', 'ai-ml-engineer'],
    ),
    career(
        'data-engineer',
        'Data Engineer',
        'data engineer',
        [
            'Builds pipelines that move and transform data from source systems into usable form',
            'Designs data warehouse or lake schemas that other teams query and report from',
            'Owns data quality and reliability so downstream dashboards and models can trust it',
            'Works with orchestration tools to schedule and monitor recurring data jobs',
        ],
        ['sql', 'python', 'aws', 'data-analysis'],
        ['ai-ml-engineer', 'data-analyst', 'devops-engineer'],
    ),
    career(
        'data-analyst',
        'Data Analyst',
        'data analyst',
        [
            'Answers business questions by querying and analyzing existing data',
            'Builds dashboards and reports that stakeholders check regularly',
            'Runs analyses like A/B tests or cohort breakdowns to support decisions',
            'Communicates findings in plain language, not just charts and numbers',
        ],
        ['sql', 'excel', 'power-bi', 'data-analysis'],
        ['data-engineer', 'ai-ml-engineer', 'software-engineer'],
    ),
];

// "an AI/ML Engineer", "a Data Analyst": pick the article from how the name is said, not just its first letter.
const article = (name: string) => (/^[AEIO]/.test(name) || /^(SDE|SRE|ML|MLOps)\b/.test(name) ? 'an' : 'a');

// Descriptions lead with what the role actually does and name the skills it needs, so each career page is distinct.
for (const c of CAREERS) {
    const duty = c.whatTheyDo[0] ? c.whatTheyDo[0].replace(/^./, (ch) => ch.toLowerCase()).replace(/\.$/, '') : null;
    const skills = c.relatedSkillSlugs.map((slug) => SKILLS.find((s) => s.slug === slug)?.name).filter((n): n is string => Boolean(n));
    c.metaDescription = fitDescription([
        duty ? `What ${article(c.name)} ${c.name} does: ${duty}.` : `What ${article(c.name)} ${c.name} does.`,
        skills.length ? [`Key skills: ${listOf(skills, 3)}.`, `Key skills: ${listOf(skills, 2)}.`] : null,
        ['Live jobs, internships and a resume guide.', 'Live jobs and a resume guide.'],
    ]);
}

export function getCareerBySlug(slug: string): CareerDefinition | undefined {
    return CAREERS.find((c) => c.slug === slug);
}

export function getRelatedCareers(current: CareerDefinition): CareerDefinition[] {
    return current.relatedSlugs
        .map((slug) => getCareerBySlug(slug))
        .filter((c): c is CareerDefinition => Boolean(c));
}
