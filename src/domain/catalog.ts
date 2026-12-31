/** Disciplines common in Brazilian public exams, offered as suggestions when adding a subject. */
export const CATALOG: { area: string; names: string[] }[] = [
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
