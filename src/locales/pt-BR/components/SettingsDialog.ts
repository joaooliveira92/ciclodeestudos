import type en from '../../en-US/components/SettingsDialog';

const pt: typeof en = {
  sections: {
    subjects: { title: 'Disciplinas e assuntos', description: 'As disciplinas entram no ciclo de estudos, e os assuntos no Controle de Questões.', terms: 'matérias tópicos edital adicionar' },
    reviews: { title: 'Intervalos de revisão', description: 'Quantos dias depois da passagem anterior vence cada revisão.', terms: 'dias prazo repetição espaçada' },
    target: { title: 'Meta de acerto', description: 'O percentual de acerto que você quer alcançar. As cores, os pontos em jogo e os gráficos usam esta meta. Cada disciplina ou assunto pode ter a própria, em Disciplinas e assuntos.', terms: 'porcentagem questões objetivo' },
    timer: { title: 'Cronômetro', description: 'O que o relógio mostra numa contagem regressiva, neste aparelho. Clicar duas vezes no relógio também alterna.', terms: 'relógio tempo restante decorrido regressiva' },
    profile: { title: 'Perfil do aluno', description: 'Seus dados e a próxima prova.', terms: 'nome formação nascimento data aprovações carga horária ch semanal' },
    appearance: { title: 'Aparência', description: 'Como o app aparece neste aparelho.', terms: 'tema claro escuro cores' },
    language: { title: 'Idioma', description: 'O idioma do app neste aparelho. O que você digitou não é traduzido.', terms: 'language língua português inglês english' },
    data: { title: 'Dados e backup', description: 'Tudo fica salvo neste navegador. Exporte um backup para não perder nada ou para levar a outro aparelho.', terms: 'exportar importar restaurar padrões apagar json' },
  },
  groups: { study: 'Estudo', you: 'Você e o app', data: 'Seus dados' },
  gapsSaved: 'Intervalos de revisão salvos.',
  targetSaved: 'Meta de acerto salva.',
  heading: 'Configurações',
  search: 'Buscar configurações',
  clearSearch: 'Limpar busca',
  categories: 'Categorias',
  nothing: 'Nada encontrado',
  noMatch: (query: string) => `Nenhuma configuração corresponde a “${query}”.`,
};

export default pt;
