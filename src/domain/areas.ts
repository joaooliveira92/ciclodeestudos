/**
 * The careers a student can prepare for, each with the subjects its exams lean on: first the dominant axis,
 * then what tells it apart. The first set-up adds them to the cycle, where they can be renamed or removed.
 */
import { locale } from '../i18n/locale';
import { ENGLISH_NAMES } from './catalog';

const AREAS: [area: string, english: string, subjects: string[]][] = [
  ['Fiscal', 'Tax', ['Direito Tributário', 'Contabilidade Geral', 'Auditoria', 'Matemática', 'Estatística', 'Análise de Dados']],
  ['Tribunais', 'Courts', ['Direito Processual Civil', 'Direito Processual Penal', 'Direito Processual do Trabalho', 'Direito Eleitoral', 'Regimento Interno']],
  ['Magistratura', 'Judiciary', ['Direito Civil', 'Direito Penal', 'Direito Constitucional', 'Direito Processual Civil', 'Direito Processual Penal', 'Jurisprudência', 'Prática de Sentença']],
  ['Legislativo', 'Legislature', ['Processo Legislativo', 'Regimento Interno', 'Administração Financeira e Orçamentária', 'Técnica Legislativa', 'Políticas Públicas']],
  ['Medicina', 'Medicine', ['Especialidade Médica', 'Clínica Médica', 'Saúde Pública e SUS', 'Epidemiologia']],
  ['Controle (TCU, TCE, CGU)', 'Audit courts (TCU, TCE, CGU)', ['Auditoria Governamental', 'Administração Financeira e Orçamentária', 'Contabilidade Pública', 'Controle Externo', 'Licitações e Contratos', 'Análise de Dados']],
  ['Policial (PF, PRF, PC, PM)', 'Police (PF, PRF, PC, PM)', ['Direito Penal', 'Direito Processual Penal', 'Legislação Penal Especial', 'Contabilidade Geral', 'Informática', 'Legislação de Trânsito', 'Teste de Aptidão Física (TAF)']],
  ['Administrativa (Executivos e Autarquias)', 'Administrative (executive bodies)', ['Administração Geral', 'Administração Pública', 'Administração Financeira e Orçamentária', 'Arquivologia', 'Licitações e Contratos', 'Gestão de Pessoas']],
  ['Tecnologia da Informação (TI)', 'Information technology (IT)', ['Engenharia de Software', 'Banco de Dados', 'Redes de Computadores', 'Segurança da Informação', 'Computação em Nuvem', 'Análise de Dados', 'Governança de TI']],
  ['Bancária (BB, Caixa, BNDES)', 'Banking (BB, Caixa, BNDES)', ['Conhecimentos Bancários', 'Mercado Financeiro', 'Vendas e Negociação', 'Matemática Financeira', 'Atualidades']],
  ['Agências Reguladoras', 'Regulatory agencies', ['Regulação', 'Direito Administrativo', 'Economia', 'Políticas Públicas', 'Legislação Específica']],
  ['Diplomacia (CACD)', 'Diplomacy (CACD)', ['História', 'Política Internacional', 'Economia', 'Língua Portuguesa', 'Redação', 'Língua Inglesa', 'Língua Espanhola', 'Língua Francesa']],
  ['Educação (Professores e Pedagogos)', 'Education (teachers)', ['Didática', 'Lei de Diretrizes e Bases (LDB)', 'Base Nacional Comum Curricular (BNCC)', 'Conhecimentos Pedagógicos', 'Conhecimento Específico da Disciplina']],
];

/** English for the subjects the catalog doesn't have. */
const ENGLISH: Record<string, string> = {
  'Análise de Dados': 'Data Analysis',
  'Regimento Interno': 'Rules of Procedure',
  'Jurisprudência': 'Case Law',
  'Prática de Sentença': 'Judgment Drafting',
  'Processo Legislativo': 'Legislative Process',
  'Técnica Legislativa': 'Legislative Drafting',
  'Políticas Públicas': 'Public Policy',
  'Especialidade Médica': 'Medical Specialty',
  'Clínica Médica': 'Internal Medicine',
  'Epidemiologia': 'Epidemiology',
  'Auditoria Governamental': 'Government Auditing',
  'Licitações e Contratos': 'Public Procurement',
  'Legislação Penal Especial': 'Special Criminal Laws',
  'Legislação de Trânsito': 'Traffic Law',
  'Teste de Aptidão Física (TAF)': 'Physical Fitness Test (TAF)',
  'Redes de Computadores': 'Computer Networks',
  'Computação em Nuvem': 'Cloud Computing',
  'Conhecimentos Bancários': 'Banking Knowledge',
  'Mercado Financeiro': 'Financial Markets',
  'Vendas e Negociação': 'Sales and Negotiation',
  'Regulação': 'Regulation',
  'História': 'History',
  'Política Internacional': 'International Politics',
  'Língua Francesa': 'French Language',
  'Didática': 'Didactics',
  'Lei de Diretrizes e Bases (LDB)': 'Education Framework Law (LDB)',
  'Base Nacional Comum Curricular (BNCC)': 'National Curriculum (BNCC)',
  'Conhecimento Específico da Disciplina': 'Subject Matter Knowledge',
};

const english = locale === 'en-US';

/** In the app's language, as the subjects will be stored. */
export const CAREER_AREAS = AREAS.map(([area, translated, subjects]) => ({
  area: english ? translated : area,
  subjects: english ? subjects.map((name) => ENGLISH_NAMES[name] ?? ENGLISH[name]) : subjects,
}));
