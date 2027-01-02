/**
 * The default catalog of Brazilian public exams, written into a fresh database. It is domain data, not a
 * translation: it stays in Portuguese in either language, as the exam notices are.
 */
import catalog from './catalog';
import editais from './editais';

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

const subject = (name: string, shortName: string, topics: string[]): SeedSubject => ({ name, shortName, topics });

const portuguese = subject('Língua Portuguesa', 'Português', [
  'Compreensão e interpretação de textos',
  'Tipologia e gêneros textuais',
  'Coesão e coerência',
  'Concordância verbal e nominal',
  'Regência e crase',
  'Pontuação',
]);
const constitutional = subject('Direito Constitucional', 'Constitucional', [
  'Princípios fundamentais',
  'Direitos e garantias fundamentais',
  'Organização do Estado',
  'Poder Legislativo e processo legislativo',
  'Poder Judiciário e funções essenciais à Justiça',
  'Controle de constitucionalidade',
]);
const administrative = subject('Direito Administrativo', 'Administrativo', [
  'Princípios da Administração Pública',
  'Atos Administrativos',
  'Licitações e Contratos (Lei nº 14.133/2021)',
  'Agentes Públicos',
  'Improbidade Administrativa (Lei nº 8.429/1992)',
  'Controle da Administração Pública',
]);
const reasoning = subject('Raciocínio Lógico-Matemático', 'RLM', [
  'Proposições, conectivos e tabelas-verdade',
  'Equivalências e negações lógicas',
  'Lógica de argumentação',
  'Razão, proporção e porcentagem',
  'Análise combinatória e probabilidade',
]);

const tax = subject('Direito Tributário', 'Tributário', [
  'Sistema Tributário Nacional',
  'Competência tributária, princípios e imunidades',
  'Obrigação e fato gerador',
  'Crédito tributário e lançamento',
  'Suspensão, extinção e exclusão do crédito',
  'Responsabilidade tributária',
]);
const accounting = subject('Contabilidade Geral e Avançada', 'Contabilidade', [
  'Estrutura conceitual (CPC 00)',
  'Balanço patrimonial e demonstração do resultado',
  'Demonstração dos fluxos de caixa',
  'Ativo imobilizado, intangível e redução ao valor recuperável',
  'Instrumentos financeiros',
  'Consolidação e equivalência patrimonial',
]);
const auditing = subject('Auditoria', 'Auditoria', [
  'Normas brasileiras de auditoria (NBC TA)',
  'Planejamento, materialidade e risco',
  'Controle interno',
  'Evidências e procedimentos de auditoria',
  'Amostragem',
  'Relatório do auditor independente',
]);
const taxLegislation = subject('Legislação Tributária', 'Leg. Tributária', [
  'Imposto sobre a Renda (IRPF e IRPJ)',
  'IPI e legislação aduaneira',
  'PIS/Pasep e Cofins',
  'ICMS e Lei Complementar nº 87/1996',
  'Simples Nacional (LC nº 123/2006)',
  'Reforma tributária: IBS e CBS',
]);

const civilProcedure = subject('Direito Processual Civil', 'Proc. Civil', [
  'Normas fundamentais, jurisdição e competência',
  'Sujeitos do processo e intervenção de terceiros',
  'Tutela provisória',
  'Procedimento comum e provas',
  'Sentença e coisa julgada',
  'Recursos e cumprimento de sentença',
]);
const criminalProcedure = subject('Direito Processual Penal', 'Proc. Penal', [
  'Inquérito policial',
  'Ação penal',
  'Competência',
  'Provas',
  'Prisões, medidas cautelares e liberdade provisória',
  'Procedimentos, nulidades e recursos',
]);
const civil = subject('Direito Civil', 'Civil', [
  'LINDB e parte geral',
  'Fatos e negócios jurídicos',
  'Prescrição e decadência',
  'Obrigações e contratos',
  'Responsabilidade civil',
  'Direito das coisas, família e sucessões',
]);
const criminal = subject('Direito Penal', 'Penal', [
  'Aplicação da lei penal',
  'Teoria do crime',
  'Concurso de pessoas e de crimes',
  'Penas e extinção da punibilidade',
  'Crimes contra a pessoa e o patrimônio',
  'Crimes contra a Administração Pública',
]);

const legislativeProcess = subject('Regimento Interno e Processo Legislativo', 'Regimento', [
  'Órgãos da Casa Legislativa e suas competências',
  'Comissões permanentes e temporárias',
  'Proposições e sua tramitação',
  'Discussão, votação e quóruns',
  'Espécies normativas e veto',
  'Orçamento no Congresso Nacional',
]);
const budgeting = subject('Administração Financeira e Orçamentária (AFO)', 'AFO', [
  'Princípios orçamentários',
  'PPA, LDO e LOA',
  'Receita pública',
  'Despesa pública e restos a pagar',
  'Créditos adicionais',
  'Lei de Responsabilidade Fiscal (LC nº 101/2000)',
]);

const softwareEngineering = subject('Engenharia de Software', 'Eng. Software', [
  'Processos e metodologias ágeis',
  'Engenharia de requisitos',
  'Arquitetura e padrões de projeto',
  'Testes e qualidade de software',
  'DevOps, integração e entrega contínuas',
  'Análise de pontos de função',
]);
const databases = subject('Banco de Dados', 'BD', [
  'Modelagem entidade-relacionamento',
  'Modelo relacional e normalização',
  'Linguagem SQL',
  'Transações e concorrência',
  'Data warehouse e modelagem dimensional',
]);
const security = subject('Segurança da Informação', 'Segurança', [
  'Confidencialidade, integridade e disponibilidade',
  'ABNT NBR ISO/IEC 27001 e 27002',
  'Criptografia e certificação digital',
  'Gestão de riscos e de incidentes',
  'Lei Geral de Proteção de Dados (Lei nº 13.709/2018)',
]);
const governance = subject('Governança de TIC e Contratações (Lei nº 14.133/2021 e IN SGD/ME nº 94/2022)', 'Governança de TIC', [
  'COBIT 2019',
  'ITIL 4',
  'Gerenciamento de projetos (PMBOK)',
  'Planejamento da contratação de TIC (IN SGD/ME nº 94/2022)',
  'Gestão e fiscalização de contratos (Lei nº 14.133/2021)',
]);

/** A discipline of the suggestions catalog, with the first topics of its list. */
const listed = (id: keyof typeof catalog.subjects): SeedSubject => {
  const { name, topics } = catalog.subjects[id];
  return subject(name, '', topics.split('; ').slice(0, 6));
};

const weighted = (weight: number, ...subjects: SeedSubject[]) => subjects.map((subject) => ({ subject, weight }));

const others = (slug: string, name: string, ids: (keyof typeof catalog.subjects)[]): SeedArea => ({
  slug,
  name,
  description: '',
  subjects: weighted(1, ...ids.map(listed)),
});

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
    ],
  },
  others('medicina', 'Medicina', ['internalMedicine', 'generalSurgery', 'pediatrics', 'gynecologyAndObstetrics', 'publicHealthAndTheSus', 'epidemiology']),
  others('controle', 'Controle (TCU, TCE, CGU)', ['governmentAuditing', 'publicSectorAccounting', 'externalOversight', 'publicProcurement', 'dataAnalysis']),
  others('policial', 'Policial (PF, PRF, PC, PM)', ['criminalLaw', 'criminalProcedure', 'specialCriminalLaws', 'generalAccounting', 'computingBasics', 'trafficLaw', 'physicalFitnessTest']),
  others('administrativa', 'Administrativa (Executivos e Autarquias)', ['generalManagement', 'publicAdministration', 'archivalScience', 'publicProcurement', 'peopleManagement']),
  others('bancaria', 'Bancária (BB, Caixa, BNDES)', ['bankingKnowledge', 'financialMarkets', 'salesAndNegotiation', 'financialMathematics', 'currentAffairs']),
  others('agencias-reguladoras', 'Agências Reguladoras', ['regulation', 'administrativeLaw', 'economics', 'publicPolicy', 'specificLegislation']),
  others('diplomacia', 'Diplomacia (CACD)', ['history', 'internationalPolitics', 'economics', 'portugueseLanguage', 'essayWriting', 'englishLanguage', 'spanishLanguage', 'frenchLanguage']),
  others('educacao', 'Educação (Professores e Pedagogos)', ['didactics', 'educationFrameworkLaw', 'nationalCurriculum', 'pedagogy', 'educationLegislation']),
  ...editais,
];

export default areas;
