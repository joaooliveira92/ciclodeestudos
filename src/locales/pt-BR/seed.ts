/**
 * The default catalog of Brazilian public exams, written into a fresh database. It is domain data, not a
 * translation: it stays in Portuguese in either language, as the exam notices are.
 */
import catalog from './catalog';
import {
  accessibility, accounting, administrative, advertising, archiveLaw, archiveTechnology, archives, architecture, auditing,
  bankAccounting, brazilianEconomy, budgeting, businessLaw, civil, civilProcedure, communication, computing, constitutional,
  construction, costAccounting, criminal, criminalProcedure, dataAnalysis, dataEngineering, databases, development,
  developmentBanks, diversity, economics, english, environmentalLaw, finance, financialLaw, financialMathematics,
  financialSystem, governance, governmentAuditing, infrastructure, innovation, internationalEconomics, internationalLaw,
  journalism, laborLaw, legislativeProcess, logistics, machineLearning, macroeconomics, management, marketing, mathematics,
  media, mentalHealth, microeconomics, networks, orgPsychology, people, portuguese, programming, projectAnalysis, projects,
  publicAccounting, publicEconomics, publicPolicy, reasoning, securities, security, sectors, softwareEngineering, statistics,
  sustainability, tax, taxAccounting, taxLegislation, urbanDevelopment,
} from './subjects';
import * as defined from './subjects';

export interface SeedSubject {
  name: string;
  shortName: string;
  topics: string[];
}

export interface SeedArea {
  /** Identifies a default area after it was renamed. */
  slug: string;
  name: string;
  description: string;
  /** In the order offered, with the weight of each in this area's exams. `queued` waits in the progressive plan. */
  subjects: { subject: SeedSubject; weight: number; queued?: boolean }[];
}

const byName = new Map(Object.values(defined).map((s) => [s.name, s]));

/** A discipline of the suggestions catalog: the one defined in `subjects`, or else the first topics of its list. */
const listed = (id: keyof typeof catalog.subjects): SeedSubject => {
  const { name, topics } = catalog.subjects[id];
  return byName.get(name) ?? { name, shortName: '', topics: topics.split('; ').slice(0, 6) };
};

const weighted = (weight: number, ...subjects: SeedSubject[]) => subjects.map((subject) => ({ subject, weight }));
/** Offered by the area, but waiting in the progressive plan, so its core stays small. */
const later = (...subjects: SeedSubject[]) => subjects.map((subject) => ({ subject, weight: 1, queued: true }));

const others = (slug: string, name: string, ids: (keyof typeof catalog.subjects)[], ...more: SeedSubject[]): SeedArea => ({
  slug,
  name,
  description: '',
  subjects: weighted(1, ...ids.map(listed), ...more),
});

const field = (slug: string, name: string, ...groups: [weight: number, ...subjects: SeedSubject[]][]): SeedArea => ({
  slug,
  name,
  description: '',
  subjects: groups.flatMap(([weight, ...subjects]) => weighted(weight, ...subjects)),
});

/** The fields that arrived when the areas of single exam notices were merged. */
export const fields: SeedArea[] = [
  field('contabilidade-e-auditoria', 'Contabilidade e Auditoria',
    [3, accounting, publicAccounting],
    [2, auditing, governmentAuditing, costAccounting, bankAccounting, taxAccounting],
    [1, portuguese, budgeting, securities, sustainability]),
  field('economia-e-financas', 'Economia e Finanças',
    [3, microeconomics, macroeconomics, finance],
    [2, statistics, brazilianEconomy, internationalEconomics, publicEconomics, development, securities, projectAnalysis],
    [1, portuguese, reasoning, economics, financialMathematics, bankAccounting]),
  field('ciencia-de-dados', 'Ciência de Dados',
    [3, machineLearning, programming, statistics],
    [2, mathematics, dataEngineering, dataAnalysis, databases],
    [1, portuguese, reasoning, english, projects]),
  field('engenharia', 'Engenharia',
    [2, statistics, economics, financialMathematics, costAccounting, management, projectAnalysis, sectors],
    [2, finance, sustainability, projects, innovation],
    [1, portuguese, english]),
  field('arquitetura-e-urbanismo', 'Arquitetura e Urbanismo',
    [3, architecture, urbanDevelopment, construction], [2, accessibility], [1, portuguese]),
  field('arquivologia', 'Arquivologia', [3, archives, archiveTechnology, archiveLaw], [1, portuguese]),
  field('comunicacao-social', 'Comunicação Social',
    [3, communication, journalism, advertising], [2, media, marketing], [1, portuguese, english, sustainability]),
  field('psicologia', 'Psicologia', [3, orgPsychology, mentalHealth], [2, people], [1, portuguese, diversity]),
];

const areas: SeedArea[] = [
  {
    slug: 'area-fiscal',
    name: 'Área Fiscal',
    description: 'Auditor Fiscal: Receita Federal e SEFAZ',
    subjects: [
      ...weighted(3, tax, accounting),
      ...weighted(2, portuguese, constitutional, administrative),
      ...weighted(1, reasoning),
      { subject: auditing, weight: 2, queued: true },
      { subject: taxLegislation, weight: 3, queued: true },
    ],
  },
  {
    slug: 'tribunais',
    name: 'Tribunais',
    description: 'Analista Judiciário: Área Judiciária e Administrativa',
    subjects: [
      ...weighted(3, portuguese),
      ...weighted(2, constitutional, administrative, civilProcedure, criminalProcedure, civil, criminal),
      ...weighted(1, reasoning),
    ],
  },
  {
    slug: 'magistratura-e-procuradorias',
    name: 'Magistratura e Procuradorias',
    description: 'Juiz Substituto e Procurador',
    subjects: [
      ...weighted(3, constitutional, civil, civilProcedure, criminal, criminalProcedure),
      ...weighted(2, administrative),
      ...weighted(1, portuguese),
      ...later(businessLaw, financialLaw, laborLaw, environmentalLaw, internationalLaw),
    ],
  },
  {
    slug: 'area-legislativa',
    name: 'Área Legislativa',
    description: 'Consultor e Analista Legislativo',
    subjects: [
      ...weighted(3, legislativeProcess, constitutional),
      ...weighted(2, budgeting, administrative, portuguese),
      ...weighted(1, reasoning),
    ],
  },
  {
    slug: 'tecnologia-da-informacao',
    name: 'Tecnologia da Informação (SISP / Controle)',
    description: 'Analista de TI e Auditor de TI',
    subjects: [
      ...weighted(3, softwareEngineering, databases, security, governance),
      ...weighted(2, portuguese),
      ...weighted(1, constitutional, administrative, reasoning),
      ...later(programming, computing, networks, infrastructure, dataAnalysis),
    ],
  },
  others('medicina', 'Medicina', ['internalMedicine', 'generalSurgery', 'pediatrics', 'gynecologyAndObstetrics', 'publicHealthAndTheSus', 'epidemiology']),
  others('controle', 'Controle (TCU, TCE, CGU)', ['governmentAuditing', 'publicSectorAccounting', 'externalOversight', 'publicProcurement', 'dataAnalysis']),
  others('policial', 'Policial (PF, PRF, PC, PM)', ['criminalLaw', 'criminalProcedure', 'specialCriminalLaws', 'generalAccounting', 'computingBasics', 'trafficLaw', 'physicalFitnessTest']),
  others('administrativa', 'Administrativa (Executivos e Autarquias)', ['generalManagement', 'publicAdministration', 'archivalScience', 'publicProcurement', 'peopleManagement'], management, marketing, logistics, projects, budgeting),
  others('bancaria', 'Bancária (BB, Caixa, BNDES)', ['bankingKnowledge', 'financialMarkets', 'salesAndNegotiation', 'financialMathematics', 'currentAffairs'], financialSystem, securities, developmentBanks, publicPolicy, english, sustainability),
  others('agencias-reguladoras', 'Agências Reguladoras', ['regulation', 'administrativeLaw', 'economics', 'publicPolicy', 'specificLegislation']),
  others('diplomacia', 'Diplomacia (CACD)', ['history', 'internationalPolitics', 'economics', 'portugueseLanguage', 'essayWriting', 'englishLanguage', 'spanishLanguage', 'frenchLanguage']),
  others('educacao', 'Educação (Professores e Pedagogos)', ['didactics', 'educationFrameworkLaw', 'nationalCurriculum', 'pedagogy', 'educationLegislation']),
  ...fields,
];

export default areas;
