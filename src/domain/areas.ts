/**
 * The careers a student can prepare for, each with the subjects its exams lean on: first the dominant axis,
 * then what tells it apart. An area with a queue starts the progressive plan. The first set-up adds them to the cycle, where they can be renamed or removed.
 */
import { localized } from '../i18n/locale';
import en from '../locales/en-US/areas';
import pt from '../locales/pt-BR/areas';
import catalogEn from '../locales/en-US/catalog';
import catalogPt from '../locales/pt-BR/catalog';
import type { SubjectId } from './catalog';

type AreaId = keyof typeof en.areas;
type Subject = SubjectId | keyof typeof en.subjects;

const AREAS: { id: AreaId; subjects: Subject[]; queued?: Subject[] }[] = [
  {
    id: 'tax',
    subjects: ['taxLaw', 'generalAccounting', 'portugueseLanguage', 'constitutionalLaw', 'administrativeLaw', 'logicalAndMathematicalReasoning'],
    queued: ['statistics', 'auditing', 'dataAnalysis'],
  },
  { id: 'courts', subjects: ['civilProcedure', 'criminalProcedure', 'laborProcedure', 'electoralLaw', 'rulesOfProcedure'] },
  { id: 'judiciary', subjects: ['civilLaw', 'criminalLaw', 'constitutionalLaw', 'civilProcedure', 'criminalProcedure', 'caseLaw', 'judgmentDrafting'] },
  { id: 'legislature', subjects: ['legislativeProcess', 'rulesOfProcedure', 'publicFinancialManagementAndBudgeting', 'legislativeDrafting', 'publicPolicy'] },
  { id: 'medicine', subjects: ['medicalSpecialty', 'internalMedicine', 'publicHealthAndTheSus', 'epidemiology'] },
  { id: 'auditCourts', subjects: ['governmentAuditing', 'publicFinancialManagementAndBudgeting', 'publicSectorAccounting', 'externalOversight', 'publicProcurement', 'dataAnalysis'] },
  { id: 'police', subjects: ['criminalLaw', 'criminalProcedure', 'specialCriminalLaws', 'generalAccounting', 'computingBasics', 'trafficLaw', 'physicalFitnessTest'] },
  { id: 'administrative', subjects: ['generalManagement', 'publicAdministration', 'publicFinancialManagementAndBudgeting', 'archivalScience', 'publicProcurement', 'peopleManagement'] },
  { id: 'informationTechnology', subjects: ['softwareEngineering', 'databases', 'computerNetworks', 'informationSecurity', 'cloudComputing', 'dataAnalysis', 'itGovernance'] },
  { id: 'banking', subjects: ['bankingKnowledge', 'financialMarkets', 'salesAndNegotiation', 'financialMathematics', 'currentAffairs'] },
  { id: 'regulatoryAgencies', subjects: ['regulation', 'administrativeLaw', 'economics', 'publicPolicy', 'specificLegislation'] },
  { id: 'diplomacy', subjects: ['history', 'internationalPolitics', 'economics', 'portugueseLanguage', 'essayWriting', 'englishLanguage', 'spanishLanguage', 'frenchLanguage'] },
  { id: 'education', subjects: ['didactics', 'educationFrameworkLaw', 'nationalCurriculum', 'pedagogy', 'subjectMatterKnowledge'] },
];

/** Named in the app's language, as the subjects will be stored. */
export const careerAreas = localized((locale) => {
  const [text, catalog] = locale === 'pt-BR' ? [pt, catalogPt] : [en, catalogEn];
  const extra: Record<string, string> = text.subjects;
  const named = (subjects: Subject[]) => subjects.map((subject) => extra[subject] ?? catalog.subjects[subject as SubjectId].name);
  return AREAS.map(({ id, subjects, queued = [] }) => ({ id, name: text.areas[id], subjects: named(subjects), queued: named(queued) }));
});
