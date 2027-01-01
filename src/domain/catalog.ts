import { localized } from '../i18n/locale';
import en from '../locales/en-US/catalog';
import pt from '../locales/pt-BR/catalog';

type AreaId = keyof typeof en.areas;
export type SubjectId = keyof typeof en.subjects;

/** The disciplines of each area, in the order they are offered. */
const AREAS: [AreaId, SubjectId[]][] = [
  [
    'generalKnowledge',
    [
      'portugueseLanguage',
      'englishLanguage',
      'spanishLanguage',
      'essayWriting',
      'logicalReasoning',
      'logicalAndMathematicalReasoning',
      'legislationAndEthics',
      'mathematics',
      'financialMathematics',
      'statistics',
      'computingBasics',
      'currentAffairs',
      'ethicsInPublicService',
      'historyOfBrazil',
      'geographyOfBrazil',
      'frenchLanguage',
      'history',
      'internationalPolitics',
      'physicalFitnessTest',
    ],
  ],
  [
    'law',
    [
      'constitutionalLaw',
      'administrativeLaw',
      'civilLaw',
      'civilProcedure',
      'criminalLaw',
      'criminalProcedure',
      'taxLaw',
      'laborLaw',
      'laborProcedure',
      'socialSecurityLaw',
      'businessLaw',
      'electoralLaw',
      'environmentalLaw',
      'publicFinanceLaw',
      'consumerLaw',
      'humanRights',
      'specificLegislation',
      'caseLaw',
      'judgmentDrafting',
      'rulesOfProcedure',
      'legislativeProcess',
      'legislativeDrafting',
      'specialCriminalLaws',
      'trafficLaw',
    ],
  ],
  [
    'managementAndOversight',
    [
      'generalManagement',
      'publicAdministration',
      'publicFinancialManagementAndBudgeting',
      'peopleManagement',
      'generalAccounting',
      'publicSectorAccounting',
      'costAccounting',
      'auditing',
      'externalOversight',
      'economics',
      'macroeconomics',
      'microeconomics',
      'finance',
      'statisticsAndEconometrics',
      'archivalScience',
      'governmentAuditing',
      'publicProcurement',
      'publicPolicy',
      'regulation',
      'bankingKnowledge',
      'financialMarkets',
      'salesAndNegotiation',
    ],
  ],
  [
    'informationTechnology',
    [
      'softwareEngineering',
      'databases',
      'itInfrastructure',
      'informationSecurity',
      'itGovernance',
      'computerNetworks',
      'cloudComputing',
      'dataAnalysis',
    ],
  ],
  [
    'healthAndEducation',
    [
      'publicHealthAndTheSus',
      'pedagogy',
      'educationLegislation',
      'internalMedicine',
      'generalSurgery',
      'pediatrics',
      'gynecologyAndObstetrics',
      'epidemiology',
      'didactics',
      'educationFrameworkLaw',
      'nationalCurriculum',
    ],
  ],
];

/** The catalog as shown, offered as suggestions when adding a subject. */
export const catalog = localized((locale) => {
  const text = locale === 'pt-BR' ? pt : en;
  return AREAS.map(([area, ids]) => ({ area: text.areas[area], names: ids.map((id) => text.subjects[id].name) }));
});

/** Ignores case, accents and extra space. */
export const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');

/** Whether a subject other than `id` already goes by `name`. Blank names may repeat. */
export const isNameTaken = (subjects: { id: number; name: string }[], name: string, id?: number) =>
  normalize(name) !== '' && subjects.some((s) => s.id !== id && normalize(s.name) === normalize(name));

/** Every typed word must appear, so "adm law" finds "Administrative Law". Empty groups are dropped. */
export function searchCatalog(query: string) {
  const words = normalize(query).split(/\s+/);
  return catalog().map(({ area, names }) => ({
    area,
    names: names.filter((name) => words.every((word) => normalize(name).includes(word))),
  })).filter((group) => group.names.length > 0);
}
