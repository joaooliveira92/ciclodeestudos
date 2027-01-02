/**
 * Careers written from exam notices: CVM (Edital 1/2024), BNDES (Edital 01/2024) and Banco Central (2024).
 * One career per post. The topics are the syllabus of each notice, condensed.
 *
 * Every subject carries its exam board's name, since topics belong to the subject: a subject shared by two
 * notices would show each one the other's syllabus. A name must be defined only once.
 */
import type { SeedArea, SeedSubject } from './seed';

/** A subject of one notice. `tag` tells it apart, `name` is the short form; topics are split at `;`. */
const subjectsOf =
  (tag: string) =>
  (name: string, topics: string, qualifier = ''): SeedSubject => ({
    name: `${name} (${tag}${qualifier && ` ${qualifier}`})`,
    shortName: name,
    topics: topics.split(';').map((topic) => topic.trim()),
  });

type Weighted = [weight: number, ...subjects: SeedSubject[]];

const career = (slug: string, name: string, description: string, ...groups: Weighted[]): SeedArea => ({
  slug,
  name,
  description,
  subjects: groups.flatMap(([weight, ...subjects]) => subjects.map((subject) => ({ subject, weight }))),
});

// Where a notice gives the number of questions: up to 7 weigh 1, up to 15 weigh 2, more weigh 3.

// CVM

const cvm = subjectsOf('CVM');

const cvmPortuguese = cvm('Língua Portuguesa', `
  Interpretação e compreensão de texto; Organização estrutural dos textos; Coesão, coerência e intertextualidade;
  Modos de organização discursiva; Tipos textuais; Textos literários e não literários;
  Estrutura e tipologia da frase; Norma culta; Pontuação e sinais gráficos; Organização sintática das frases;
  Tipos de discurso; Registros e funções da linguagem; Estrutura e formação de palavras; Classes de palavras;
  Semântica, polissemia e ambiguidade; Dicionários e vocabulário; Ortografia e acentuação gráfica; Crase`);

const cvmMarketStructure = cvm('Estrutura do Mercado de Valores Mobiliários', `
  Sistema Financeiro Nacional; Mercado financeiro e de capitais; Regulação e autorregulação;
  Lei de Liberdade Econômica (Lei nº 13.874/2019); Análise de impacto regulatório (Decreto nº 10.411/2020);
  CVM: natureza, competências e organização; Carteiras, analistas, assessores e consultores;
  Entidades administradoras de mercados organizados e crowdfunding; Mercados de bolsa e de balcão;
  Intermediários, custodiantes, escrituradores e depositários; Companhias abertas e registro de emissor;
  Fundos de investimento; Securitização (Lei nº 14.430/2022); Auditores independentes e agências de rating;
  Valores mobiliários e distribuição; Leis nº 6.385/1976 e nº 6.404/1976`);

const cvmLaw = cvm('Fundamentos de Direito', `
  Constitucional: princípios e aplicabilidade das normas; Constitucional: direitos e garantias fundamentais;
  Constitucional: organização do Estado e Administração Pública; Constitucional: poderes e processo legislativo;
  Constitucional: funções essenciais à justiça e ordem econômica; Administrativo: atos administrativos;
  Administrativo: agentes públicos e Lei nº 8.112/1990; Administrativo: poderes e princípios;
  Responsabilidade civil do Estado; Serviços públicos (Lei nº 13.460/2018); Organização administrativa;
  Controle da Administração Pública; Improbidade administrativa (Lei nº 8.429/1992);
  Processo administrativo (Lei nº 9.784/1999); Licitações e contratos (Lei nº 14.133/2021);
  Ética pública e conflito de interesses; Acesso à informação e LGPD; LINDB (arts. 20 a 30)`);

const cvmDataFluency = cvm('Fluência de Dados', `
  Conceitos, atributos, métricas e transformação de dados; Análise de dados, agrupamentos e projeções;
  Analytics, aprendizado de máquina e inteligência artificial; Processamento de linguagem natural;
  Governança de dados; Ciência de dados e ciclo de vida do processo; Big Data e sua arquitetura;
  Computação em nuvem para Big Data`);

const cvmReasoning = cvm('Raciocínio Lógico', `
  Proposições, conectivos, equivalências e quantificadores; Conjuntos e diagramas; Números, porcentagem e juros;
  Proporcionalidade direta e inversa; Unidades de medida; Relações entre pessoas, objetos e eventos;
  Gráficos e tabelas; Problemas aritméticos, geométricos e matriciais; Contagem e probabilidade;
  Geometria básica e plano cartesiano; Média, moda, mediana e desvio padrão`);

const cvmMarketOperation = cvm('Funcionamento do Mercado de Valores Mobiliários', `
  Ofertas públicas de distribuição; Emissores estrangeiros e BDR; Governança corporativa e conflitos de agência;
  Divulgação ASG, TCFD e ISSB; Ofertas públicas de aquisição de ações (OPA); Espécies de valores mobiliários;
  Fundos de investimento: cotas, encargos e categorias; Securitização: CRI e CRA;
  Prevenção à lavagem de dinheiro e suitability; Negociação em bolsa e balcão;
  Depósito, custódia, compensação e liquidação; Autorregulação e investidor não residente;
  Risco, retorno, CAPM e APT; Derivativos e empréstimo de valores mobiliários; Índices de valores mobiliários;
  Sandbox regulatório, criptoativos e blockchain; Legislação do mercado de valores mobiliários`);

const cvmEconomics = cvm('Economia e Finanças', `
  Teoria do consumidor e demanda; Escolha intertemporal e sob incerteza; Teoria da firma, produção e custos;
  Estruturas de mercado e falhas de mercado; Equilíbrio geral e bem-estar; Economia comportamental e da regulação;
  Sistema monetário e multiplicador; Balanço de pagamentos e contas nacionais; Modelos keynesiano e IS-LM;
  Política monetária e fiscal; Oferta e demanda agregadas e Curva de Phillips; Economia aberta e IS-LM-BP;
  Ciclos e crescimento econômico; Economia brasileira; Análise de balanços e indicadores;
  Custo e estrutura de capital; Avaliação de empresas, EVA e MVA; Política de dividendos;
  Eficiência de mercado e finanças comportamentais; Teoria de carteiras, CAPM e APT;
  Estrutura a termo, renda fixa e duration; Derivativos e precificação de opções; Gestão de riscos e VaR;
  Finanças sustentáveis; Microestrutura de mercados e investimentos alternativos`);

const cvmAccounting = cvm('Contabilidade', `
  Lei nº 6.404/1976 e convergência ao IFRS; IASB e Comitê de Pronunciamentos Contábeis (CPC);
  Pronunciamentos, orientações e interpretações do CPC; Normas contábeis da CVM para fundos de investimento`);

const cvmAuditing = cvm('Auditoria', `
  Normas profissionais do CFC e pronunciamentos do IBRACON; Normas da CVM sobre auditoria independente;
  Técnicas de auditoria; Controle interno da entidade auditada; Planejamento e programa de auditoria;
  Circularização e procedimentos alternativos; Fraude e erro; Evidência de auditoria; Papéis de trabalho;
  Revisão analítica e principais assuntos de auditoria; Asseguração razoável e limitada; Opinião nos relatórios;
  Independência e controle de qualidade; Organismos internacionais (IAASB e IESBA)`);

const cvmStatistics = cvm('Estatística', `
  Análise exploratória e distribuição de frequências; Medidas de posição, dispersão e associação;
  Probabilidade e teorema de Bayes; Variáveis aleatórias; Distribuições discretas e contínuas;
  Teorema central do limite e lei dos grandes números; Amostragem; Estimação pontual e por intervalo;
  Testes de hipóteses; Regressão linear simples e múltipla; ANOVA e análise multivariada;
  Dados categorizados e qui-quadrado; Séries temporais e ARIMA`);

const cvmSustainability = cvm('Sustentabilidade', `
  ISSB e CBPS: estrutura e funcionamento; Relatório de sustentabilidade;
  Materialidade financeira e de impacto; IFRS S1; IFRS S2; Resolução CVM nº 193/2023;
  Relato integrado (Resolução CVM nº 14/2020)`);

const cvmPublicManagement = cvm('Administração e Gestão Pública', `
  Planejamento e gestão estratégica; Indicadores de desempenho e BSC; Gestão de pessoas no serviço público;
  Gestão estratégica de pessoas, cultura e clima; Diversidade e inclusão; Gestão por competências;
  Recrutamento, seleção e provimento; Remuneração, cargos e benefícios; Treinamento e desenvolvimento;
  Gestão do desempenho e de carreira; Saúde ocupacional e qualidade de vida; People analytics;
  Gestão de projetos e PMBOK; Gestão de processos e BPM`);

const cvmAdministrativeLaw = cvm('Direito Administrativo', `
  Ato administrativo; Agentes públicos e Lei nº 8.112/1990; Poderes da Administração Pública;
  Princípios da Administração Pública; Responsabilidade civil do Estado; Serviços públicos e delegação;
  Organização administrativa e terceiro setor; Bens públicos; Controle da Administração Pública;
  Improbidade e Lei Anticorrupção; Convenções contra a corrupção; Abuso de autoridade;
  Processo administrativo (Lei nº 9.784/1999); Licitações e contratos (Lei nº 14.133/2021);
  Acesso à informação e LGPD; Atuação no domínio econômico e LINDB`, '– Gestão');

const cvmBudgeting = cvm('Administração Financeira e Orçamentária', `
  Orçamento público e princípios; Orçamento-programa; PPA, LDO e LOA; Ciclo e processo orçamentário;
  Créditos adicionais; Receita pública; Despesa pública; Dívida ativa; Restos a pagar;
  Despesas de exercícios anteriores; Dívida pública; Suprimento de fundos;
  Execução e descentralização de créditos; Sistema de planejamento e orçamento (Lei nº 10.180/2001)`, '– Gestão');

const cvmPublicAuditing = cvm('Auditoria Governamental', `
  Auditoria interna e governamental; Conformidade, operacional e demonstrações contábeis;
  Instrumentos de fiscalização; Plano de auditoria e escopo; Materialidade, risco e relevância;
  Controle interno; Matriz de planejamento e programas; Testes e amostragem; Técnicas e procedimentos;
  Evidências e achados; Relatórios e opinião do auditor; Monitoramento e controle de qualidade`, '– Gestão');

const cvmPublicAccounting = cvm('Contabilidade do Setor Público', `
  NBC TSP Estrutura Conceitual; Patrimônio público e RCPG; Demonstrações contábeis do setor público;
  Plano de contas e escrituração; Dívida pública e restos a pagar (LRF); Receita e despesa pública;
  Créditos adicionais e execução orçamentária; Suprimento de fundos e despesas de exercícios anteriores;
  Despesa com pessoal; Relatórios fiscais (MDF): RREO e RGF; MCASP; PCASP;
  Custos no setor público (NBC TSP 34)`);

const cvmPublicBudgeting = cvm('Administração Financeira e Orçamentária', `
  Orçamento público: abordagens, técnicas e princípios; Orçamento na Constituição e na LRF;
  PPA, LDO, LOA e anexos fiscais; Ciclo e processo orçamentário; Programação e execução orçamentária;
  Classificação da receita e da despesa (MTO); Dívida ativa, restos a pagar e suprimento de fundos;
  Lei nº 4.320/1964; Lei de Responsabilidade Fiscal; Dívida pública e endividamento; SIAFI;
  Retenções tributárias (IR, ISS e INSS); SPED, eSocial, EFD-Reinf e DCTFWeb`, '– Contabilidade');

const cvmGovernmentControl = cvm('Auditoria Governamental', `
  Auditoria interna e governamental; Conformidade, operacional e demonstrações contábeis;
  Instrumentos de fiscalização; Tomada e prestação de contas (IN TCU 84/2020);
  Controle interno: estrutura e componentes; Controles internos, riscos e governança (IN MP/CGU 1/2016);
  Auditoria interna na gestão de riscos; Modelo de três linhas`, '– Contabilidade');

const cvmControlLaw = cvm('Direito Administrativo', `
  Controle da Administração Pública; Improbidade administrativa (Lei nº 8.429/1992); Lei Anticorrupção;
  Abuso de autoridade; Processo administrativo (Lei nº 9.784/1999); Licitações e contratos (Lei nº 14.133/2021);
  Sistema de registro de preços; Acesso à informação e dados abertos; LGPD;
  Atuação do Estado no domínio econômico; LINDB (arts. 20 a 30)`, '– Contabilidade');

const cvmDataScience = cvm('Ciência de Dados', `
  Classificação, regressão e agrupamento; Redução de dimensionalidade e recomendação;
  Visão computacional e deep learning; Aprendizado por reforço e semissupervisionado;
  KDD e séries temporais; Avaliação de modelos, overfitting e regularização;
  Hiperparâmetros, validação cruzada e seleção de atributos; Ensemble; Tratamento de dados e desbalanceamento;
  Inferência bayesiana em aprendizado de máquina; Ingestão de dados; Processamento batch, em tempo real e MapReduce;
  PLN e grandes modelos de linguagem; Qualidade e governança de dados; Nuvem, containers e versionamento;
  Big Data e data lake; Ética, privacidade e LGPD; Regtech e suptech; Power BI e visualização`);

const cvmLanguages = cvm('Linguagens e Banco de Dados', `
  Python: sintaxe, estruturas e orientação a objetos; Pandas e NumPy; Matplotlib e Seaborn;
  TensorFlow, Keras, PyTorch, Scikit-learn e XGBoost; NLTK, gensim e spaCy; Dask e PySpark;
  SQL e PL-SQL; Javascript, HTML, Scala e Java; Modelagem relacional e normalização;
  Data warehouse, modelagem multidimensional e OLAP; Data mining, ETL e data lakes; JSON e XML;
  Transações, concorrência e otimização de consultas; Índices e algoritmos de busca;
  SQL Server, MySQL e PostgreSQL`);

const cvmMathematics = cvm('Matemática e Estatística', `
  Álgebra linear: vetores e matrizes; Autovalores e decomposição matricial; Análise exploratória de dados;
  Medidas de posição, dispersão e associação; Probabilidade e teorema de Bayes;
  Variáveis aleatórias e distribuições; Estimação e intervalos de confiança; Testes de hipóteses;
  Regressão linear, logística, Lasso e Ridge; Análise multivariada; Séries temporais e ARIMA;
  Inferência bayesiana e MCMC`);

const cvmProjects = cvm('Gestão de Projetos', `
  Conceitos e ciclo de vida do projeto; Planejamento e gerenciamento; Grupos de processo e áreas de conhecimento;
  PMI e PMBOK; Competências do gerente de projetos; Ferramentas e técnicas; Gestão do tempo e reuniões;
  Tomada de decisão e acompanhamento; Indicadores de desempenho; Gerenciamento por processos`);

const cvmSoftware = cvm('Engenharia de Software e Desenvolvimento', `
  Scrum, XP e Kanban; Engenharia de requisitos; Prototipação e usabilidade; UML; Gerência de configuração;
  Qualidade e métricas de software; Testes e automação; Análise de pontos de função e SNAP; CMMI e MPS.BR;
  Padrões de projeto; Arquiteturas hexagonal, multicamadas e SOA; Microsserviços, SOAP e REST;
  DDD, Clean Architecture e TDD; Serverless e nuvem; Lógica e complexidade de algoritmos;
  Estruturas de dados, ordenação e busca; Paradigmas de programação; Java, PHP, Javascript e Python;
  SQL, HTML, CSS, XML e JSON`);

const cvmSystems = cvm('Arquitetura, Sistemas Operacionais e Redes', `
  Organização de computadores; Paralelismo e interrupções; Processos e threads;
  Escalonamento, sincronização e deadlocks; Gerenciamento de memória; Entrada, saída e sistemas de arquivos;
  Modelos OSI e TCP/IP; SSL, HTTPS, FTPS e SFTP; Redes P2P, WAN, LAN e WLAN`);

const cvmDevelopmentGovernance = cvm('Projetos e Governança de TI', `
  Plano Diretor de TIC; Governança digital e de TIC; Gerenciamento de projetos e produtos; PMBOK; ITIL 4;
  Gestão de riscos de TIC; LGPD`, '– Sistemas');

const cvmSecurity = cvm('Segurança da Informação', `
  Hardening, firewall, IDS, IPS e EDR; Disponibilidade, integridade, confidencialidade e autenticidade;
  SGSI e ISO/IEC 27001; ISO/IEC 27002 e CIS Controls; Ataques e vulnerabilidades; Blue Team e Red Team;
  MITRE ATT&CK e NIST CSF; Gestão de riscos (ISO/IEC 27005); SIEM, IAM, antivírus e antispam;
  Certificação e assinatura digital, ICP-Brasil; Criptografia e hash; VPN;
  Controle de acesso e segurança em nuvem`);

const cvmCloud = cvm('Computação em Nuvem', `
  Elasticidade, autoatendimento e pay-per-use; Nuvem pública, privada e híbrida; IaaS, PaaS e SaaS;
  Infraestrutura como código (Ansible); Serverless; E-mail na nuvem: SPF, DKIM e DMARC; Office 365;
  OAuth, SAML e MFA`);

const cvmServers = cvm('Infraestrutura de Servidores', `
  Windows Server e Active Directory; PowerShell; DNS, DHCP, Radius e Kerberos; SMB, NTFS e CIFS;
  Linux (Red Hat e Ubuntu); Apache e NGINX; LDAP e NFS; Docker e Kubernetes; Shell script e Python;
  HTTP, SSL, proxy e balanceamento de carga; Armazenamento DAS, NAS e em objetos; Backup e RAID;
  Monitoramento: SNMP, Zabbix e Grafana`);

const cvmNetworks = cvm('Infraestrutura de Redes', `
  Modelos OSI e TCP/IP; Endereçamento IPv4 e IPv6, sub-redes e NAT; VLANs e roteamento;
  Redes de acesso: switches, ARP e Spanning Tree; IEEE 802.1x e RADIUS; Redes Wi-Fi (IEEE 802.11);
  MPLS, RIP, BGP, SD-WAN e SDN; Ataques de rede e proteção; VoIP: SIP, H.323 e codecs;
  Ethernet, TCP, UDP e DNS`);

const cvmDatabases = cvm('Banco de Dados', `
  SQL Server, Oracle, MySQL e PostgreSQL; Instalação, configuração e administração; Backup e recuperação;
  Ajuste de desempenho; Bancos NoSQL; SQL e programação para banco de dados;
  Tolerância a falhas e continuidade; Auditoria de banco de dados; Transações`);

const cvmInfrastructureGovernance = cvm('Projetos e Governança de TI', `
  Abordagens cascata e ágil; PMBOK; ITIL 4; Planejamento estratégico e tático de TIC; Gestão de riscos de TIC;
  COBIT 2019`, '– Infraestrutura');

const cvmBasics: Weighted = [2, cvmPortuguese, cvmMarketStructure, cvmLaw];
const cvmLightBasics: Weighted = [1, cvmDataFluency, cvmReasoning];
const cvmCareer = (slug: string, post: string, ...specific: Weighted[]) =>
  career(`cvm-${slug}`, `CVM – ${post}`, 'Edital CVM nº 1/2024', cvmBasics, cvmLightBasics, ...specific);

const cvmCareers = [
  cvmCareer('mercado-de-capitais', 'Inspetor e Analista: Mercado de Capitais',
    [3, cvmMarketOperation], [2, cvmEconomics, cvmAccounting, cvmAuditing, cvmStatistics]),
  cvmCareer('inspetor-contabilidade', 'Inspetor: Contabilidade e Auditoria',
    [3, cvmAccounting, cvmMarketOperation], [2, cvmAuditing, cvmEconomics], [1, cvmSustainability]),
  cvmCareer('gestao', 'Analista: Gestão',
    [3, cvmPublicManagement], [2, cvmAdministrativeLaw, cvmBudgeting, cvmPublicAuditing]),
  cvmCareer('contabilidade-publica', 'Analista: Contabilidade Pública',
    [3, cvmPublicAccounting, cvmPublicBudgeting], [2, cvmGovernmentControl, cvmControlLaw]),
  cvmCareer('ciencia-de-dados', 'Analista: Ciência de Dados',
    [3, cvmDataScience, cvmLanguages], [2, cvmMathematics, cvmProjects]),
  cvmCareer('ti-sistemas', 'Analista: TI, Sistemas e Desenvolvimento',
    [3, cvmSoftware, cvmSystems], [2, cvmDevelopmentGovernance]),
  cvmCareer('ti-infraestrutura', 'Analista: TI, Infraestrutura e Segurança',
    [2, cvmSecurity, cvmCloud, cvmServers, cvmNetworks, cvmDatabases, cvmInfrastructureGovernance]),
];

// BNDES

const bndes = subjectsOf('BNDES');

const bndesBasics = [
  bndes('Língua Portuguesa', `
    Compreensão de texto; Ortografia oficial; Coesão textual; Significação das palavras; Classes de palavras;
    Coordenação e subordinação; Pontuação; Concordância verbal e nominal; Regência verbal e nominal`),
  bndes('Língua Inglesa', `
    Compreensão de texto; Itens gramaticais relevantes; Vocabulário; Referenciação e sequenciação; Semântica`),
  bndes('Políticas Públicas e Desenvolvimento', `
    Planejamento governamental, finanças e gestão pública; Papel das instituições;
    Ciclo orçamentário e controles interno e externo; Ciclo da política pública; Monitoramento e avaliação;
    Programas sociais, incentivos e subsídios; Compras públicas e adensamento produtivo;
    Políticas fiscal e monetária verdes`),
  bndes('Papel do BNDES no Desenvolvimento', `
    História política e econômica do Brasil; BNDES nos planos econômicos e a questão regional;
    Novo PAC, Nova Indústria Brasil e Transformação Ecológica; Bancos de fomento;
    Atuação direta e indireta; Projetos de infraestrutura; Financiamento à exportação;
    Micro, pequenas e médias empresas; Mercado de capitais e indústria`),
  bndes('Clima, Sustentabilidade e Responsabilidade Socioambiental', `
    Política Nacional de Meio Ambiente e licenciamento; Unidades de conservação (SNUC); Código Florestal;
    Mudanças climáticas, riscos físicos e de transição; Política Nacional sobre Mudança do Clima e NDC;
    Emissões de gases de efeito estufa; Economia circular, bioeconomia e biodiversidade; ODS e Agenda 2030;
    PRSAC e Resoluções CMN nº 4.557/2017 e nº 4.945/2021; Finanças sustentáveis e ASG`),
  bndes('Análise de Dados e Informações', `
    Tipos e produtos de dados e governança; CRISP-DM, KPIs e causa raiz; Lógica proposicional e argumentação;
    Coleta e preparação de dados; Estatística descritiva; Correlação e causalidade;
    Inferência, amostragem e probabilidade; Visualização de dados e storytelling; LGPD`),
  bndes('Diversidade e Inclusão', `
    Estado e combate à pobreza; BNDES e redução de desigualdades; Direitos humanos e ODS;
    Interseccionalidade e discriminação; IDIVERSA B3; Inclusão de grupos vulnerabilizados;
    Desigualdades urbanas e regionais`),
];

const bndesCareer = (slug: string, emphasis: string, ...specific: SeedSubject[]) =>
  career(`bndes-${slug}`, `BNDES – Analista: ${emphasis}`, 'Edital BNDES nº 01/2024', [1, ...bndesBasics], [2, ...specific]);

const bndesAdministration = bndesCareer(
  'administracao',
  'Administração',
  bndes('Sistema BNDES', `
    FINAME, BNDESPAR e BNDES; Lei nº 4.595/1964; Lei nº 5.662/1971; Taxa de Longo Prazo (Lei nº 13.483/2017)`),
  bndes('Administração Pública e Direito Administrativo', `
    Estado e governo; Princípios da Administração Pública; Atos, poderes e processos administrativos;
    Contratos e licitações; PPP e concessões; Arranjos institucionais; Gestão pública e privada;
    Lei de Responsabilidade Fiscal; Políticas públicas; Accountability e controle social`),
  bndes('Direito Comercial', `
    Sociedades mercantis e anônimas; Títulos de crédito; Contratos mercantis e bancários; Arrendamento mercantil;
    Garantias reais e pessoais`),
  bndes('Administração Geral', `
    Evolução do pensamento administrativo; Estruturas organizacionais; Papéis do administrador;
    Processos e decisão; Controle e poder; Empreendedorismo; Gerenciamento de projetos;
    Sistemas de informação; Inovação e sua gestão`),
  bndes('Estratégia Empresarial', `
    Administração estratégica; Ambientes externo e interno; Competências essenciais e visão baseada em recursos;
    Alianças e liderança estratégica; Cadeia de valor; Implementação da estratégia; BSC e KPIs`),
  bndes('Gestão de Pessoas e Comportamento Organizacional', `
    Gestão por competências e desempenho; Desenvolvimento e educação corporativa; Motivação e liderança;
    Assédio e comunicação não violenta; Gestão da mudança e do conhecimento; Conflitos e negociação;
    Cultura, clima e qualidade de vida; Diversidade e inclusão`),
  bndes('Marketing', `
    Conceitos e processos; Mercados consumidores e organizacionais; Serviços e marketing institucional;
    Gestão de produtos; Distribuição, preços e comunicação`, '– Administração'),
  bndes('Produção e Logística', `
    Sistemas de produção; Arranjos físicos e fluxo; Tecnologia de processo; Estoques e armazenagem;
    Transportes; Cadeia de suprimentos; Gestão da qualidade`),
  bndes('Matemática Financeira e Estatística', `
    Juros, equivalência e descontos; Anuidades, amortização e séries de pagamentos; Estatística descritiva;
    Correlação e números índice; Probabilidade e variáveis aleatórias; Estimação e testes de hipóteses;
    Regressão linear simples`, '– Administração'),
  bndes('Contabilidade e Finanças', `
    Convergência ao IFRS; Contabilidade gerencial e de custos; Análise por indicadores; Risco, retorno e CAPM;
    VPL, TIR e payback; Opções reais; Custo e estrutura de capital; Avaliação de empresas;
    Captação e fundos de investimento; Project finance; Gestão de riscos; Finanças sustentáveis e blended finance`),
  bndes('Economia', `
    Agregados e sistema monetário; Economia aberta e políticas econômicas; Ciclos e crescimento;
    Teorias do consumidor, da produção e dos custos; Estruturas de mercado e bem-estar;
    Conjuntura internacional e comércio exterior; Economia brasileira`, '– Administração'),
  bndes('Sistema Financeiro Nacional', `
    Estrutura e órgãos reguladores; Mercado bancário; Títulos públicos e taxas de juros;
    Mercados de ações, futuro e câmbio`),
  bndes('Sustentabilidade e Governança Corporativa', `
    Abordagem ASG; Responsabilidade social corporativa; Ética, integridade e compliance; Governança corporativa;
    Gestão ambiental e climática; ODS; Negócios de impacto e transição energética`),
);

const bndesCybersecurity = bndesCareer(
  'ciberseguranca',
  'Análise de Sistemas – Cibersegurança',
  bndes('Segurança Ofensiva', `
    Vulnerabilidades, ameaças e ataques; Ataques passivos e ativos; Etapas do ataque;
    Ataques a protocolos de comunicação; Man-in-the-middle, sniffing e spoofing; Código malicioso;
    Engenharia social e phishing; Ferramentas de hacking`),
  bndes('Segurança Defensiva', `
    Defesa em profundidade; OWASP e DevSecOps; Atributos de segurança da informação;
    Criptografia e certificado digital; TLS, IPsec e DNSSEC; Segurança de endpoint;
    Hardening de Linux e Windows (CIS); SIEM, IAM e SOAR; MFA e SSO; SAML, OAuth, OpenID, LDAP e RADIUS;
    RBAC e ABAC; Python, Bash e Git; Nuvem e contêineres`),
  bndes('Frameworks de Segurança', `
    CIS Controls v8; NIST Cybersecurity Framework 2.0; FIRST CSIRT Services Framework`),
  bndes('Bases de Conhecimento de Segurança', `
    MITRE ATT&CK; CVE; NVD; CVSS 4.0; CWE`),
  bndes('Compliance de Segurança e Privacidade', `
    ISO/IEC 27001 e 27002; ISO/IEC 27005; ISO 22301 e 22313; ISO/IEC 27035 e 29100;
    Instruções Normativas do GSI/PR; Marco Civil da Internet; LGPD; Resolução CMN nº 4.893/2021`),
);

const bndesDevelopment = bndesCareer(
  'desenvolvimento',
  'Análise de Sistemas – Desenvolvimento',
  bndes('Sistemas de Computação', `
    Organização de computadores e aritmética binária; Sistemas operacionais; Redes e protocolos;
    Computação distribuída; Lógica; Algoritmos e estruturas de dados; Teoria dos grafos`),
  bndes('Desenvolvimento de Sistemas', `
    Fundamentos de linguagens de programação; Orientação a objetos; Desenvolvimento seguro e OWASP;
    Refatoração e débito técnico; Padrões de projeto e de arquitetura; Integração e APIs REST;
    Arquitetura em nuvem; Java, Python e Javascript`),
  bndes('Banco de Dados', `
    Modelo relacional, álgebra e formas normais; Transações e concorrência; NoSQL;
    Modelo entidade-relacionamento; SQL ANSI; PL/SQL e T-SQL; Modelagem dimensional;
    Data lake e engenharia de dados`, '– Desenvolvimento'),
  bndes('Produtos Digitais', `
    Requisitos, integração e testes; Análise de pontos de função; Análise e projeto orientado a objetos;
    DDD e TDD; Métodos ágeis; Design thinking e MVP; UX e prototipagem; DevSecOps`),
  bndes('Gestão de TI', `
    Planejamento estratégico e governança de TI; Valor, portfólio e projetos; ITIL;
    Segurança, riscos e continuidade`),
  bndes('Tecnologias Emergentes', `
    Machine learning e redes neurais; PLN e visão computacional; IA generativa e LLMs; Ética em IA;
    Blockchain e consenso; Contratos inteligentes e Solidity`),
);

const bndesSupport = bndesCareer(
  'suporte',
  'Análise de Sistemas – Suporte',
  bndes('Sistemas Operacionais', `
    Funções e estruturas; Gerenciamento de processos; Gerenciamento de memória; Sistemas de arquivos;
    Entrada e saída`),
  bndes('Sistemas de Armazenamento', `
    SAN, NAS e DAS; SATA, SAS, Fibre Channel e iSCSI; HDD e SSD; RAID; Backup e restauração`),
  bndes('Segurança Ofensiva e Defensiva', `
    Ameaças e ataques; Man-in-the-middle; Código malicioso; Engenharia social; Defesa em profundidade e endpoint;
    Segurança da informação; Criptografia, certificados e MFA; SAML e OAuth`),
  bndes('Infraestrutura de Redes', `
    Modelo OSI; Switches e Spanning Tree; TCP/IP, endereçamento e roteamento; Redes Wi-Fi; Serviços de rede;
    VLAN, MPLS e SD-WAN`),
  bndes('Nuvem, Servidores e Virtualização', `
    Computação em nuvem; Windows Server, Active Directory e Office 365; Red Hat Linux, LDAP e NFS;
    VMware e Hyper-V`),
  bndes('Banco de Dados', `
    SGBD: conceitos; Big Data e engenharia de dados; SQL Server, Oracle e NoSQL;
    Alta disponibilidade, tuning e auditoria`, '– Suporte'),
  bndes('Infraestrutura de Aplicações', `
    Servidores de aplicação; API Manager e Apache Kafka; Clusterização e balanceamento;
    Docker, Kubernetes e OpenShift; Serverless`),
  bndes('Automação de Infraestrutura', `
    Infraestrutura como código e Ansible; DevOps, Jenkins e Git; SonarQube, OWASP ZAP e Dependency-Track;
    PowerShell, Bash e Python; IA para automação`),
  bndes('Monitoração e Observabilidade', `
    Operação de TI; Zabbix, Prometheus, ElasticSearch e Grafana; AIOps`),
  bndes('Governança e Gestão de TI', `
    ITIL; Contratos de TI na administração pública; Scrum e Kanban`),
);

const bndesArchitecture = bndesCareer(
  'arquitetura',
  'Arquitetura e Urbanismo',
  bndes('Gerenciamento de Obras', `
    Planilhas, cronogramas e orçamentos; Especificações para contratação; Fiscalização de obras;
    Gestão de projetos e processos construtivos; Riscos e qualidade; Viabilidade e controle financeiro`),
  bndes('Projeto de Arquitetura e Urbanismo', `
    Programa funcional e dimensionamento; Materiais e processos sustentáveis; Representação de projetos;
    Instalações prediais; Compatibilização de projetos`),
  bndes('Desenvolvimento Urbano e Regional', `
    Transporte e mobilidade urbana; Revitalização urbana; Infraestrutura e bacias hidrográficas;
    Saneamento básico e resíduos; Soluções baseadas na natureza; Segurança pública`),
  bndes('Estruturação de Projetos Urbanos', `
    Parcelamento do solo e Estatuto da Cidade; Estatuto da Metrópole e regularização fundiária;
    Plano Diretor e viabilidade urbana; Incorporação e função social da propriedade;
    Operações urbanas, concessões e PPP; Grandes projetos e áreas centrais`),
  bndes('Acessibilidade', `
    Conceitos e aplicações; Desenho universal; ABNT NBR 9050`),
  bndes('Ergonomia e Conforto', `
    NR-17; Conforto térmico, acústico e luminoso; Mobiliário e postos de trabalho;
    Análise ergonômica e ergonomia cognitiva`),
  bndes('Informática Aplicada à Arquitetura', `
    Excel; AutoCAD; SketchUp, CAD e BIM`),
  bndes('Avaliação Imobiliária', `
    ABNT NBR 14.653; Coleta de dados de mercado`),
  bndes('Normas, Legislação e Políticas Urbanas', `
    Leis de licitações e das estatais; Licenciamento ambiental; Patrimônio histórico e cultural;
    Política urbana e habitação; Saúde e segurança do trabalho; Infraestrutura e políticas nacionais;
    ONU-Habitat e ODS`),
  bndes('Políticas Setoriais do BNDES', `
    Fundo Clima e adaptação; Patrimônio histórico; Urbanismo: Periferias, Finem e PMAT; Blended finance`),
);

const bndesArchives = bndesCareer(
  'arquivologia',
  'Arquivologia Digital',
  bndes('Fundamentos de Arquivologia', `
    Origem, função e princípios; Documento arquivístico e três idades; Gênero, espécie e tipo documental;
    Autenticidade e integridade; Documento digital e metadados; Acesso, preservação e conservação`),
  bndes('Gestão de Documentos', `
    Protocolo; Classificação e avaliação; Tabela de temporalidade; Segurança e sigilo;
    Transferência e recolhimento; Destinação final`),
  bndes('Arquivos Permanentes', `
    Conceitos e atividades; Arranjo; Instrumentos de descrição; NOBRADE e normas internacionais`),
  bndes('Tecnologia Arquivística', `
    Microfilmagem; Digitalização; SIGAD e gerenciamento eletrônico; Certificação e assinaturas digitais;
    Repositórios digitais confiáveis; Preservação digital`),
  bndes('Legislação Arquivística', `
    Lei nº 8.159/1991 e Decreto nº 4.073/2002; Microfilmagem (Lei nº 5.433/1968);
    Acesso à informação e LGPD; Documentos digitalizados (Decreto nº 10.278/2020); Assinaturas eletrônicas;
    ICP-Brasil; Segurança da informação; Resoluções do CONARQ; e-ARQ Brasil e InterPARES`),
);

const bndesAccounting = bndesCareer(
  'ciencias-contabeis',
  'Ciências Contábeis',
  bndes('Contabilidade de Instituições Financeiras', `
    Sistema Financeiro Nacional; COSIF: princípios e instrumentos financeiros; Arrendamento e ativos;
    Provisões e patrimônio líquido; Resolução CMN nº 4.966/2021; Índices de Basileia e limites operacionais`),
  bndes('Contabilidade Societária', `
    Lei nº 6.404/1976: demonstrações financeiras; Lucro, reservas e dividendos; CPC 00;
    CPC 01, 03 e 04; CPC 05, 06 e 07; CPC 15, 18 e 19; CPC 20 a 24; CPC 25 a 29; CPC 31, 32 e 36;
    CPC 39, 40 e 48; CPC 41, 44 e 45; CPC 46 e 47`),
  bndes('Contabilidade Gerencial, Custos e Orçamento', `
    Classificação dos custos; Custo, volume e lucro; Absorção, variável e custo-padrão; Ordem e processo;
    Margem de contribuição; Responsabilidade e preços de transferência; Orçamento empresarial;
    Planejamento estratégico`),
  bndes('Contabilidade do Setor Público', `
    NBC TSP Estrutura Conceitual; Patrimônio público e RCPG; Demonstrações contábeis; Plano de contas;
    Lei de Responsabilidade Fiscal; Receita, despesa e créditos; MCASP`),
  bndes('Contabilidade Tributária', `
    Tributos: conceitos; IRPJ: lucro real, presumido e arbitrado; LALUR e ECF; CSLL; Incentivos fiscais;
    Tributos diferidos e provisões; PIS, Cofins e IOF`),
  bndes('Sustentabilidade', `
    CBPS e relatório de sustentabilidade; Materialidade e informação material; IFRS S1; IFRS S2;
    Resolução CVM nº 193/2023; Relato integrado`),
  bndes('Auditoria e Compliance', `
    Normas de auditoria do CFC; Controles internos; Planejamento e riscos; Testes e evidências;
    Papéis de trabalho e revisão analítica; Asseguração e revisão intermediária; Relatórios e opinião;
    Independência; Compliance em instituições financeiras`),
  bndes('Análise Econômico-Financeira', `
    Ajustes e padronização; Análise horizontal, vertical e por índices; Liquidez, solvência e rentabilidade;
    Capital de giro; Fluxo de caixa e alavancagem; EBITDA; Risco de crédito`),
  bndes('Finanças', `
    Projeção de resultados e fluxo de caixa; TIR, VPL e payback; WACC e CAPM; Estrutura de capital;
    Captação de longo prazo; Avaliação de empresas; EVA e MVA`),
  bndes('Matemática Financeira e Estatística', `
    Juros, taxas e descontos; Equivalência, anuidades e amortização; Medidas de posição e dispersão;
    Correlação; Variáveis aleatórias e distribuições; Amostragem`, '– Contábeis'),
);

const bndesDataScience = bndesCareer(
  'ciencia-de-dados',
  'Ciência de Dados',
  bndes('Matemática', `
    Cálculo: limites, derivadas e integrais; Álgebra linear; Autovalores e decomposição matricial; Otimização`),
  bndes('Probabilidade e Estatística', `
    Probabilidade; Variáveis aleatórias e distribuições; Estatística descritiva;
    Teoremas fundamentais; Distribuições amostrais; Inferência e teste A/B; Correlação; Inferência bayesiana`,
    '– Ciência de Dados'),
  bndes('Finanças Quantitativas', `
    Matemática financeira; Mercados e curvas de juros; Medidas de desempenho e risco; Otimização de carteiras;
    Simulação de Monte Carlo; Derivativos e Black-Scholes`),
  bndes('Dados e Bases de Dados', `
    Tipos e formatos de dados; Bases de dados e tidy data; Warehouse, lake e vector stores; SGBD SQL e NoSQL;
    Modelos de dados; Ingestão batch e stream; Big Data: Spark e Hadoop`),
  bndes('Gestão de Projetos de Ciência de Dados', `
    Ciclo de vida; CRISP-DM e TDSP; Métodos ágeis e design thinking; Papéis no projeto`),
  bndes('Qualidade e Preparação de Dados', `
    Metadados e linhagem; Coleta, APIs e web scraping; Problemas de qualidade; Limpeza e vieses;
    Normalização e encoding; Feature engineering; Divisão de dados`),
  bndes('Modelagem', `
    Pipeline de treinamento; Otimização de hiperparâmetros; Métricas de avaliação; Regularização;
    Dados desbalanceados; Validação cruzada; Interpretabilidade; Implantação e MLOps; Monitoramento e drift`),
  bndes('Classes de Modelos', `
    Redução de dimensionalidade; Clusterização; Classificação; Regressão; Ensembles; Sistemas de recomendação;
    Séries temporais; Painel, GLM e GARCH; Modelos causais; Redes neurais; Aprendizado por reforço;
    Visão computacional; Quantificação de incertezas`),
  bndes('Processamento de Linguagem Natural', `
    Pré-processamento de texto; Representação e embeddings; Modelagem de tópicos; Modelos de linguagem;
    Tarefas básicas de NLP; RAG, chatbots e agentes`),
  bndes('Programação e Ferramentas', `
    Python; Bibliotecas Python; SQL; Testes e Git; Jupyter, linha de comando e ambientes; Power BI`),
  bndes('Visualização e Storytelling', `
    Tipos de gráficos; Design de visualizações; Dashboards; Storytelling com dados; Reportes executivos`),
  bndes('Governança e Segurança de Dados', `
    Governança de dados (DMBOK); Qualidade e integridade; Privacidade e proteção de dados`),
  bndes('Governança e IA Responsável', `
    Governança de IA e ciclo de vida; Riscos e vulnerabilidades de IA; Ética, transparência e justiça;
    Responsabilização e compliance`),
);

const bndesCommunication = bndesCareer(
  'comunicacao-social',
  'Comunicação Social',
  bndes('Fundamentos da Comunicação', `
    Teorias da comunicação; Canais e novos meios; Opinião pública; Sociedade em rede e plataformização;
    Capitalismo de vigilância`),
  bndes('Comunicação Pública', `
    Finalidade e instrumentos; Transparência e cidadania; Lei de Acesso à Informação; LGPD; Ética;
    Redes sociais no governo`),
  bndes('Planejamento de Comunicação', `
    Planejamento estratégico, tático e operacional; Diagnóstico, objetivos e metas;
    Plano de comunicação integrada; Avaliação e mensuração`),
  bndes('Comunicação Corporativa', `
    Imagem e reputação; Posicionamento e marca; Relacionamento com públicos; Gestão de crise;
    Auditoria de imagem`),
  bndes('Marketing', `
    Fundamentos; Marketing promocional e digital; SEO; Integração on e offline; Patrocínio e influência;
    Comportamento do consumidor`, '– Comunicação'),
  bndes('Conteúdo Noticioso', `
    Produção da notícia; Entrevista e reportagem; Checagem de dados; Linguagem jornalística;
    Noticiabilidade; Jornalismo multimeios; Fake news; Legislação e ética`),
  bndes('Assessoria de Imprensa', `
    Conceito e produtos; Meios de divulgação; Relacionamento com a imprensa; Veículos e agências;
    Usabilidade e infografia`),
  bndes('Pesquisa de Opinião e Mercado', `
    Tipos, técnicas e métodos; Amostragem; Coleta e análise de dados; Públicos e opinião pública;
    Pesquisa qualitativa e quantitativa`),
  bndes('Publicidade', `
    Teorias e técnicas; Criação e direção de arte; Redação publicitária; Publicidade digital; Agências;
    Planejamento de mídia e briefing; Mensuração de campanhas`),
  bndes('Editoração', `
    Produção do livro; Partes do livro e normalização; Projeto gráfico; Copidesque e revisão;
    Editoração eletrônica; Produção gráfica e formatos digitais`),
  bndes('Mídias Digitais', `
    Curadoria e gestão de conteúdo; Calendário editorial; Engajamento e métricas; Narrativas digitais;
    Webdesign, UI e UX; Marketing de conteúdo e influenciadores; Produção audiovisual`),
  bndes('Comunicação Organizacional', `
    Gestão estratégica; Comunicação interna e endomarketing; Eventos e cerimonial; Cultura e fluxos;
    Memória institucional`),
  bndes('Relações Públicas', `
    Fundamentos; Comunicação integrada; Comunicação dirigida; Culturas organizacionais; Instrumentos`),
  bndes('Sustentabilidade e Responsabilidade Social', `
    Conceito de sustentabilidade; Gestão ambiental; Indicadores; Jornalismo socioambiental;
    Consumo consciente`),
);

const bndesLaw = bndesCareer(
  'direito',
  'Direito',
  bndes('Direito Civil', `
    LINDB; Pessoas e bens; Fato e negócio jurídico; Prescrição e decadência; Obrigações; Inadimplemento;
    Posse, propriedade e garantias reais; Casamento e regime de bens; Contratos; Responsabilidade civil;
    Direito digital, LGPD e Marco Civil; Ativos virtuais e contratação digital`),
  bndes('Direito de Empresa', `
    Empresa e empresário; Sociedades; Sociedade por ações e governança; Reorganizações societárias;
    Títulos de crédito e debêntures; Fundos de investimento; Recuperação judicial e extrajudicial; Falência;
    Desconsideração da personalidade jurídica`),
  bndes('Regulação do Sistema Financeiro', `
    Mercado financeiro e de capitais; CMN, Banco Central e CVM; Distribuição de valores mobiliários;
    Sigilo bancário (LC nº 105/2001); Autonomia do Banco Central;
    Processo sancionador (Lei nº 13.506/2017); Intervenção e liquidação extrajudicial`),
  bndes('Direito Processual Civil', `
    Normas fundamentais, jurisdição e competência; Sujeitos do processo e intervenção de terceiros;
    Atos, prazos e nulidades; Procedimento comum; Tutela provisória; Provas; Sentença e coisa julgada;
    Cumprimento de sentença; Recursos e precedentes; Execução; Procedimentos especiais; Processo coletivo;
    Métodos adequados de solução de conflitos`),
  bndes('Direito Constitucional', `
    Princípios, aplicabilidade e interpretação; Poder constituinte; Controle de constitucionalidade;
    Direitos e garantias fundamentais; Organização do Estado; Poder Executivo; Poder Legislativo e TCU;
    Poder Judiciário; Funções essenciais à justiça; Tributação e orçamento; Ordem econômica`),
  bndes('Direito Administrativo', `
    Princípios e interesse público; Ato administrativo e consensualismo; Lei Anticorrupção e compliance;
    Domínio econômico e concorrência; Agências reguladoras; Organização administrativa;
    Estatuto das Estatais (Lei nº 13.303/2016); Contratos, convênios e consórcios; Serviços e bens públicos;
    Controle da Administração; Improbidade; Legislação específica do BNDES`),
  bndes('Direito Financeiro e Tributário', `
    Receita, despesa e orçamento; Responsabilidade fiscal e endividamento; Fundos e fiscalização;
    Sistema Tributário Nacional; Obrigação e crédito tributário; Contencioso e execução fiscal`),
  bndes('Direito do Trabalho', `
    Princípios e contrato de trabalho; Grupo, sucessão e terceirização; Salário e remuneração;
    Suspensão, interrupção e rescisão; Duração do trabalho e férias; Direito coletivo;
    Justiça do Trabalho e solução de conflitos`),
  bndes('Direito Internacional', `
    Tratados; OMC, Mercosul e União Europeia; Organismos de crédito; Comércio exterior e câmbio;
    Contratos internacionais; Arbitragem e garantias`),
  bndes('Direito Penal', `
    Crimes contra a Administração Pública; Crimes contra o Estado Democrático;
    Crimes contra o sistema financeiro; Crimes ambientais; Lavagem de dinheiro;
    Ilícitos contra o mercado de capitais`),
  bndes('Direito Ambiental', `
    Princípios e competências; Política Nacional do Meio Ambiente; EIA e licenciamento;
    Responsabilidade ambiental; Código Florestal; Unidades de conservação; Recursos hídricos;
    Biodiversidade e clima; Resíduos sólidos e saneamento`),
);

const bndesEconomics = bndesCareer(
  'economia',
  'Economia',
  bndes('Microeconomia', `
    Teoria do consumidor; Teoria da firma e custos; Equilíbrio de trocas e produção; Estruturas de mercado;
    Teoria dos jogos; Incerteza e informação assimétrica; Externalidades; Nova Economia Institucional`),
  bndes('Organização Industrial e Tecnologia', `
    Estrutura, conduta e desempenho; Concentração e barreiras à entrada; Monopólio natural e regulação;
    Antitruste; Inovação schumpeteriana; Sistemas de inovação; Política industrial; Complexidade econômica`),
  bndes('Macroeconomia', `
    Contas nacionais; Moeda e sistema monetário; Balanço de pagamentos; Modelos clássico e keynesiano;
    Escolas de pensamento; Inflação e Curva de Phillips; Expectativas; Consumo e investimento;
    Política monetária e fiscal; Câmbio; Instabilidade financeira e crises; Regulação financeira e Basileia`),
  bndes('Economia Internacional', `
    Teorias do comércio; Proteção e política comercial; Investimento direto e cadeias de valor;
    IS-LM-BP e paridades; Sistema monetário internacional; OMC e dumping; Integração regional;
    Globalização e crises`),
  bndes('Economia do Setor Público', `
    Papel do Estado; Bens públicos e falhas de mercado; Tributação; Déficit e dívida pública;
    Concessões, PPP e regulação`),
  bndes('Economia Brasileira', `
    Pós-guerra e Segundo Vargas; Plano de Metas; Crise dos anos 1960 e PAEG; Milagre e II PND;
    Dívida e inflação nos anos 1980; Reformas dos anos 1990; Plano Real; Regime pós-1999;
    Crises de 2008 e da covid-19; Papel do BNDES`),
  bndes('Desenvolvimento Econômico', `
    Crescimento: Harrod-Domar, Solow e endógeno; Desenvolvimentismo; Cepal e Celso Furtado; Kaldor e Thirlwall;
    Indicadores e desigualdades; Clima, bioeconomia e energia; Desindustrialização e renda média;
    Instituições e bancos de desenvolvimento`),
  bndes('Análise de Projetos e Finanças', `
    Juros e amortização; VPL, TIR e payback; Análise de balanços; Ativos e estrutura a termo; VaR e derivativos;
    Carteiras de Markowitz; EVA; Análise econômica e social de projetos; Project finance`),
  bndes('Métodos Quantitativos', `
    Probabilidade; Estimadores e teoremas limite; Intervalos e testes; Regressão linear;
    Heterocedasticidade e multicolinearidade; Endogeneidade e variáveis instrumentais; Séries temporais;
    Dados em painel e insumo-produto; Equações simultâneas`),
);

const bndesEngineering = bndesCareer(
  'engenharia',
  'Engenharia',
  bndes('Probabilidade e Estatística', `
    Probabilidade; Variáveis aleatórias; Distribuições; Estatística descritiva; Inferência; Correlação;
    Regressão linear simples e múltipla`, '– Engenharia'),
  bndes('Fundamentos Econômicos', `
    Microeconomia; Informação e incerteza; Teoria dos jogos e economia comportamental; Macroeconomia;
    Desenvolvimento e formação econômica do Brasil; Política fiscal e monetária; Inflação`),
  bndes('Matemática Financeira', `
    Juros simples e compostos; Taxas e descontos; Equivalência de capitais; Anuidades e séries;
    Sistemas de amortização`),
  bndes('Contabilidade Geral e de Custos', `
    CPC 00 e CPC 26; Classificação dos custos; Custo, volume e lucro; Absorção, variável e custo-padrão;
    Ordem e processo; Margem de contribuição; Preços de transferência`),
  bndes('Administração e Gestão Estratégica', `
    Estruturas organizacionais; Planejamento estratégico; Administração da produção; Tecnologia de processo;
    Cadeia de suprimentos; Ética e cultura`),
  bndes('Análise Setorial', `
    Estrutura e dinâmica dos setores; Competitividade e cadeia; Concentração e verticalização;
    Infraestrutura, marcos e financiamento; Energia, petróleo e biocombustíveis; Saneamento e mobilidade;
    Agronegócio e mineração; Bens de capital, automotivo, petroquímico e naval`),
  bndes('Sustentabilidade e Mudanças Climáticas', `
    Sustentabilidade e impactos; ODS e Agenda 2030; Licenciamento e Sisnama; Políticas ambientais;
    Aquecimento global e mercados de carbono; Acordo de Paris e política climática;
    Eficiência energética e renováveis`),
  bndes('Análise e Avaliação de Projetos', `
    Mercado, oferta e demanda; Dimensionamento e localização; Receitas, custos e lucros;
    Investimentos e fluxos de caixa; TIR, VPL e payback; Taxas de desconto e risco; Project finance;
    Avaliação social`),
  bndes('Finanças Corporativas', `
    Análise de demonstrações; CAPM e WACC; Valuation; Orçamento e estrutura de capital; Dividendos;
    Fontes de financiamento`),
  bndes('Mercado de Capitais', `
    Mercados eficientes e carteiras; Renda fixa e estrutura a termo; Risco de crédito; Ações; Derivativos;
    Governança corporativa; Sistema financeiro e BNDES`),
  bndes('Inovação e Empreendedorismo', `
    Inovação e desenvolvimento; Tipos de inovação e difusão; Propriedade intelectual; Novos produtos;
    Capital de risco; Políticas de C&T&I e Nova Indústria Brasil; Inovação aberta e startups`),
  bndes('Gestão de Projetos', `
    Ciclo de vida; Integração e escopo; Prazos e custos; Qualidade e equipes;
    Partes interessadas e comunicação; Aquisições e riscos; Metodologias ágeis`),
);

const bndesPsychology = bndesCareer(
  'psicologia',
  'Psicologia Organizacional',
  bndes('Psicologia Organizacional', `
    Papel e ética do psicólogo; Transformações no trabalho; Gestão estratégica e por competências;
    Gestão de desempenho; Desenvolvimento organizacional`),
  bndes('Intervenção em Psicologia do Trabalho', `
    Recrutamento, seleção e desligamento; Desenvolvimento e carreira; Cultura e clima;
    Motivação, atitudes e engajamento`),
  bndes('Trabalho e Saúde Mental', `
    Saúde e adoecimento; Avaliações psicológicas (CFP nº 31/2022); Riscos psicossociais;
    Psicodinâmica do trabalho; Assédio; Diversidade e inclusão; Qualidade de vida e aposentadoria;
    Ergonomia e segurança; Relações interpessoais`),
  bndes('Psicologia Social e do Trabalho', `
    Processo grupal; Comunicação e feedback; Equipes; Negociação e mediação de conflitos`),
  bndes('Liderança', `
    Relações de poder; Formação de líderes; Desenvolvimento de equipes; Liderança e mudança`),
);

const bndesCareers = [
  bndesAdministration,
  bndesCybersecurity,
  bndesDevelopment,
  bndesSupport,
  bndesArchitecture,
  bndesArchives,
  bndesAccounting,
  bndesDataScience,
  bndesCommunication,
  bndesLaw,
  bndesEconomics,
  bndesEngineering,
  bndesPsychology,
];

// Banco Central

const bcb = subjectsOf('BCB');

const bcbBasics: Weighted[] = [
  [3, bcb('Língua Portuguesa', `
    Compreensão e interpretação de textos; Tipos e gêneros textuais; Ortografia oficial; Coesão textual;
    Tempos e modos verbais; Classes de palavras; Coordenação e subordinação; Pontuação;
    Concordância verbal e nominal; Regência e crase; Colocação dos pronomes; Reescrita de frases e parágrafos`)],
  [2, bcb('Lógica e Estatística', `
    Estruturas lógicas e argumentação; Lógica proposicional e tabelas-verdade; População e amostra;
    Histogramas e frequências; Medidas de posição; Medidas de dispersão; Probabilidade condicional;
    Variável aleatória e distribuições`), bcb('Fundamentos de Macroeconomia e Microeconomia', `
    Contas nacionais; Agregados monetários e multiplicador; Contas do sistema monetário; Balanço de pagamentos;
    Estrutura de mercado e custo de oportunidade; Oferta, demanda e equilíbrio do consumidor; Elasticidade`)],
  [1, bcb('Direito Administrativo', `
    Princípios e administração direta e indireta; Poderes administrativos;
    Organização administrativa e serviços públicos; Ato administrativo; Lei nº 8.112/1990;
    Improbidade administrativa; Ética e conduta na administração federal; Conflito de interesses;
    Acesso à informação; LGPD`)],
  [1, bcb('Atualidades', `
    Segurança e transportes; Política e economia; Sociedade, educação e saúde; Cultura, tecnologia e energia;
    Relações internacionais; Desenvolvimento sustentável e ecologia`)],
];

const bcbCareer = (slug: string, post: string, ...specific: Weighted[]) =>
  career(`bcb-${slug}`, `Banco Central – Analista: ${post}`, 'Concurso BCB 2024 (Cebraspe)', ...bcbBasics, ...specific);

const bcbCareers = [
  bcbCareer(
    'tecnologia-da-informacao',
    'Tecnologia da Informação',
    [3, bcb('Engenharia de Software', `
      Arquitetura web: HTTP, gRPC e WebSockets; Cache, DNS e balanceamento de carga; DevOps, DevSecOps e CI/CD;
      Desenvolvimento seguro; Testes, TDD e BDD; Arquiteturas em camadas e microsserviços; Eventos e serverless;
      UX e UI; Programação assíncrona; REST, GraphQL e web services; Padrões GoF e GRASP; Git; Python e Java;
      Transações distribuídas e DLT`), bcb('Infraestrutura de TI', `
      Infraestrutura como código; Docker e Kubernetes; Serviços Windows Server e Active Directory;
      Monitoração e observabilidade; Protocolos de aplicação; Tolerância a falhas; Nuvem IaaS, PaaS e SaaS;
      Virtualização; Windows Server e Linux; LAN, WAN e SDN; Puppet e Ansible`)],
    [2, bcb('Ciência de Dados', `
      Aprendizado de máquina; Deep learning; Processamento de linguagem natural; Big data; Qualidade de dados;
      Tipos de aprendizado; LLM e IA generativa; Redes neurais; MLOps; Governança e ética em IA`)],
    [1, bcb('Segurança da Informação', `
      Identidades, acesso e SSO; Privacidade por padrão; Ataques e vulnerabilidades; Segurança de aplicações web;
      Múltiplos fatores de autenticação; Firewall, IDS, IPS, SIEM e IAM; MITRE ATT&CK, CIS e NIST;
      Incidentes cibernéticos; Criptografia e certificação digital; Segurança em nuvem e contêineres`),
    bcb('Banco de Dados', `
      SGBDs SQL e NoSQL; Modelagem relacional e multidimensional; SQL; Data warehouse, lake e mesh`),
    bcb('Gestão em TI', `
      Kanban; Scrum; Governança de dados; ITIL 4`)],
  ),
  bcbCareer(
    'economia-e-financas',
    'Economia e Finanças',
    [3, bcb('Macroeconomia', `
      Modelos macroeconômicos e crescimento; Escolha intertemporal; Política monetária e metas de inflação;
      Política macroprudencial; Política fiscal e dívida; Juros, câmbio e paridades;
      Curva de Phillips e expectativas; Ciclos reais; Mercado de trabalho`), bcb('Finanças', `
      Instrumentos do mercado financeiro e de capitais; Eficiência de mercado; Teoria de carteiras;
      CAPM e APT; Estrutura a termo das taxas de juros; Renda fixa e duration; Riscos ESG;
      VaR e testes de estresse`)],
    [2, bcb('Microeconomia', `
      Teorias do consumidor e da firma; Concentração e organização industrial; Teoria dos jogos e leilões;
      Falhas de mercado e externalidades; Equilíbrio geral; Bem-estar social; Economia comportamental`),
    bcb('Estatística e Econometria', `
      Distribuições e esperança; Lei dos grandes números; Inferência e amostragem; Regressão simples e múltipla;
      Séries temporais e VAR; Dados em painel; Processos estocásticos`),
    bcb('Contabilidade de Instituições Financeiras (COSIF)', `
      Princípios gerais; Instrumentos financeiros; Arrendamento mercantil; Ativos não financeiros;
      Imobilizado e intangível; Provisões e contingências; Patrimônio líquido; Demonstrações financeiras;
      Conglomerado prudencial; Cooperativas e consórcios; Liquidação extrajudicial; Auditoria independente`)],
  ),
];

const editais: SeedArea[] = [...cvmCareers, ...bndesCareers, ...bcbCareers];

export default editais;
