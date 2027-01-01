import type en from '../../../en-US/components/settings/ProfileSection';

const pt: typeof en = {
  anonymous: 'Seu nome aqui',
  noEducation: 'Preencha o perfil abaixo',
  weekly: 'CH semanal',
  countdown: 'Até a prova',
  days: (n: number) => (n === 1 ? '1 dia' : `${n} dias`),
  today: 'É hoje!',
  past: 'Já passou',
  noDate: 'Sem data',
  about: 'Sobre você',
  exam: 'Sua prova',
  saved: 'Cada campo é salvo ao sair dele.',
  name: 'Nome',
  education: 'Formação',
  birth: 'Data de nascimento',
  nextExam: 'Próxima prova',
  targetArea: 'Área ou carreira',
  examDate: 'Data da prova',
  approvals: 'Aprovações',
};

export default pt;
