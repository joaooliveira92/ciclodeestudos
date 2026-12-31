import { locale } from '../i18n/locale';

/** Disciplines common in Brazilian public exams, under their Portuguese names, which key the rest. */
const PT_CATALOG: { area: string; names: string[] }[] = [
  {
    area: 'Conhecimentos gerais',
    names: [
      'Língua Portuguesa',
      'Língua Inglesa',
      'Língua Espanhola',
      'Redação',
      'Raciocínio Lógico',
      'Raciocínio Lógico Matemático',
      'Legislação e Ética',
      'Matemática',
      'Matemática Financeira',
      'Estatística',
      'Informática',
      'Atualidades',
      'Ética no Serviço Público',
      'História do Brasil',
      'Geografia do Brasil',
    ],
  },
  {
    area: 'Direito',
    names: [
      'Direito Constitucional',
      'Direito Administrativo',
      'Direito Civil',
      'Direito Processual Civil',
      'Direito Penal',
      'Direito Processual Penal',
      'Direito Tributário',
      'Direito do Trabalho',
      'Direito Processual do Trabalho',
      'Direito Previdenciário',
      'Direito Empresarial',
      'Direito Eleitoral',
      'Direito Ambiental',
      'Direito Financeiro',
      'Direito do Consumidor',
      'Direitos Humanos',
      'Legislação Específica',
    ],
  },
  {
    area: 'Gestão e controle',
    names: [
      'Administração Geral',
      'Administração Pública',
      'Administração Financeira e Orçamentária',
      'Gestão de Pessoas',
      'Contabilidade Geral',
      'Contabilidade Pública',
      'Contabilidade de Custos',
      'Auditoria',
      'Controle Externo',
      'Economia',
      'Macroeconomia',
      'Microeconomia',
      'Finanças',
      'Estatística e Econometria',
      'Arquivologia',
    ],
  },
  {
    area: 'Tecnologia da informação',
    names: ['Engenharia de Software', 'Banco de Dados', 'Infraestrutura de TI', 'Segurança da Informação', 'Governança de TI'],
  },
  {
    area: 'Saúde e educação',
    names: ['Saúde Pública e SUS', 'Conhecimentos Pedagógicos', 'Legislação Educacional'],
  },
];

export const ENGLISH_NAMES: Record<string, string> = {
  'Conhecimentos gerais': 'General knowledge',
  'Língua Portuguesa': 'Portuguese Language',
  'Língua Inglesa': 'English Language',
  'Língua Espanhola': 'Spanish Language',
  'Redação': 'Essay Writing',
  'Raciocínio Lógico': 'Logical Reasoning',
  'Raciocínio Lógico Matemático': 'Logical and Mathematical Reasoning',
  'Legislação e Ética': 'Legislation and Ethics',
  'Matemática': 'Mathematics',
  'Matemática Financeira': 'Financial Mathematics',
  'Estatística': 'Statistics',
  'Informática': 'Computing Basics',
  'Atualidades': 'Current Affairs',
  'Ética no Serviço Público': 'Ethics in Public Service',
  'História do Brasil': 'History of Brazil',
  'Geografia do Brasil': 'Geography of Brazil',
  'Direito': 'Law',
  'Direito Constitucional': 'Constitutional Law',
  'Direito Administrativo': 'Administrative Law',
  'Direito Civil': 'Civil Law',
  'Direito Processual Civil': 'Civil Procedure',
  'Direito Penal': 'Criminal Law',
  'Direito Processual Penal': 'Criminal Procedure',
  'Direito Tributário': 'Tax Law',
  'Direito do Trabalho': 'Labor Law',
  'Direito Processual do Trabalho': 'Labor Procedure',
  'Direito Previdenciário': 'Social Security Law',
  'Direito Empresarial': 'Business Law',
  'Direito Eleitoral': 'Electoral Law',
  'Direito Ambiental': 'Environmental Law',
  'Direito Financeiro': 'Public Finance Law',
  'Direito do Consumidor': 'Consumer Law',
  'Direitos Humanos': 'Human Rights',
  'Legislação Específica': 'Specific Legislation',
  'Gestão e controle': 'Management and oversight',
  'Administração Geral': 'General Management',
  'Administração Pública': 'Public Administration',
  'Administração Financeira e Orçamentária': 'Public Financial Management and Budgeting',
  'Gestão de Pessoas': 'People Management',
  'Contabilidade Geral': 'General Accounting',
  'Contabilidade Pública': 'Public Sector Accounting',
  'Contabilidade de Custos': 'Cost Accounting',
  'Auditoria': 'Auditing',
  'Controle Externo': 'External Oversight',
  'Economia': 'Economics',
  'Macroeconomia': 'Macroeconomics',
  'Microeconomia': 'Microeconomics',
  'Finanças': 'Finance',
  'Estatística e Econometria': 'Statistics and Econometrics',
  'Arquivologia': 'Archival Science',
  'Tecnologia da informação': 'Information technology',
  'Engenharia de Software': 'Software Engineering',
  'Banco de Dados': 'Databases',
  'Infraestrutura de TI': 'IT Infrastructure',
  'Segurança da Informação': 'Information Security',
  'Governança de TI': 'IT Governance',
  'Saúde e educação': 'Health and education',
  'Saúde Pública e SUS': 'Public Health and the SUS',
  'Conhecimentos Pedagógicos': 'Pedagogy',
  'Legislação Educacional': 'Education Legislation',
};

const named = (name: string) => (locale === 'en-US' ? ENGLISH_NAMES[name] : name);

/** The catalog as shown, offered as suggestions when adding a subject. */
export const CATALOG = PT_CATALOG.map(({ area, names }) => ({ area: named(area), names: names.map(named) }));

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

/** Every typed word must appear, so "dir adm" finds "Direito Administrativo". Empty groups are dropped. */
export function searchCatalog(query: string) {
  const words = normalize(query).split(/\s+/);
  return CATALOG.map(({ area, names }) => ({
    area,
    names: names.filter((name) => words.every((word) => normalize(name).includes(word))),
  })).filter((group) => group.names.length > 0);
}
