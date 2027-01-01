/**
 * Values the app stored or linked to while it existed only in Portuguese. They are still read, so that
 * nothing saved by a student, in the browser or in a backup file, is lost. Not a translation.
 */
export default {
  /** The namespace of everything kept in the browser, and the `app` field of a backup file. */
  storageId: 'ciclo-pre',
  /** Question priorities as stored before they were renamed. */
  priorities: { alta: 'high', media: 'medium', baixa: 'low' },
  /** Study experience, as the first set-up stored it before it was renamed. */
  experienceLevels: { iniciante: 'beginner', intermediario: 'intermediate', avancado: 'advanced' },
  /** Page addresses, for bookmarks. */
  views: {
    hoje: 'today',
    ciclo: 'cycle',
    questoes: 'questions',
    atividades: 'activities',
    historico: 'history',
    acompanhamento: 'timeline',
    anual: 'annual',
    'nova-atividade': 'new-activity',
    atividade: 'activity',
    estatisticas: 'statistics',
    simulados: 'mocks',
    execucao: 'progress',
  },
} as const;
