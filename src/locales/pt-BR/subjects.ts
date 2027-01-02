/**
 * The subjects of the default catalog, one per discipline, each holding the topics of every area that examines it.
 * A name must be defined only once: topics belong to the subject. Topics are split at `;`.
 */
import type { SeedSubject } from './seed';

const subject = (name: string, shortName: string, topics: string): SeedSubject => ({
  name,
  shortName,
  topics: topics.split(';').map((topic) => topic.trim()),
});

export const portuguese = subject('Língua Portuguesa', 'Português', `
  Compreensão e interpretação de textos; Tipologia e gêneros textuais; Coesão e coerência;
  Concordância verbal e nominal; Regência e crase; Pontuação; Organização estrutural dos textos;
  Modos de organização discursiva; Tipos textuais; Textos literários e não literários;
  Estrutura e tipologia da frase; Norma culta; Pontuação e sinais gráficos; Organização sintática das frases;
  Tipos de discurso; Registros e funções da linguagem; Estrutura e formação de palavras; Classes de palavras;
  Semântica, polissemia e ambiguidade; Dicionários e vocabulário; Ortografia e acentuação gráfica;
  Ortografia oficial; Significação das palavras; Coordenação e subordinação; Tempos e modos verbais;
  Colocação dos pronomes; Reescrita de frases e parágrafos`);

export const reasoning = subject('Raciocínio Lógico-Matemático', 'RLM', `
  Proposições, conectivos e tabelas-verdade; Equivalências e negações lógicas; Lógica de argumentação;
  Razão, proporção e porcentagem; Análise combinatória e probabilidade;
  Proposições, conectivos, equivalências e quantificadores; Conjuntos e diagramas; Números, porcentagem e juros;
  Proporcionalidade direta e inversa; Unidades de medida; Relações entre pessoas, objetos e eventos;
  Gráficos e tabelas; Problemas aritméticos, geométricos e matriciais; Contagem e probabilidade;
  Geometria básica e plano cartesiano; Média, moda, mediana e desvio padrão; Estruturas lógicas e argumentação`);

export const constitutional = subject('Direito Constitucional', 'Constitucional', `
  Princípios fundamentais; Direitos e garantias fundamentais; Organização do Estado;
  Poder Legislativo e processo legislativo; Poder Judiciário e funções essenciais à Justiça;
  Controle de constitucionalidade; Constitucional: princípios e aplicabilidade das normas;
  Constitucional: organização do Estado e Administração Pública; Constitucional: poderes e processo legislativo;
  Constitucional: funções essenciais à justiça e ordem econômica; Princípios, aplicabilidade e interpretação;
  Poder constituinte; Poder Executivo; Poder Legislativo e TCU; Poder Judiciário; Tributação e orçamento;
  Ordem econômica`);

export const administrative = subject('Direito Administrativo', 'Administrativo', `
  Princípios da Administração Pública; Atos Administrativos; Licitações e Contratos (Lei nº 14.133/2021);
  Agentes Públicos; Improbidade Administrativa (Lei nº 8.429/1992); Controle da Administração Pública;
  Administrativo: poderes e princípios; Responsabilidade civil do Estado; Serviços públicos (Lei nº 13.460/2018);
  Processo administrativo (Lei nº 9.784/1999); Ética pública e conflito de interesses; Acesso à informação e LGPD;
  LINDB (arts. 20 a 30); Poderes da Administração Pública; Serviços públicos e delegação;
  Organização administrativa e terceiro setor; Bens públicos; Improbidade e Lei Anticorrupção;
  Convenções contra a corrupção; Abuso de autoridade; Atuação no domínio econômico e LINDB; Lei Anticorrupção;
  Sistema de registro de preços; Acesso à informação e dados abertos; LGPD; Princípios e interesse público;
  Ato administrativo e consensualismo; Lei Anticorrupção e compliance; Domínio econômico e concorrência;
  Agências reguladoras; Estatuto das Estatais (Lei nº 13.303/2016); Contratos, convênios e consórcios;
  Serviços e bens públicos; Legislação específica do BNDES; Princípios e administração direta e indireta;
  Poderes administrativos; Organização administrativa e serviços públicos; Ética e conduta na administração federal`);

export const civil = subject('Direito Civil', 'Civil', `
  LINDB e parte geral; Fatos e negócios jurídicos; Prescrição e decadência; Obrigações e contratos;
  Responsabilidade civil; Direito das coisas, família e sucessões; Pessoas e bens; Obrigações; Inadimplemento;
  Posse, propriedade e garantias reais; Casamento e regime de bens; Contratos; Direito digital, LGPD e Marco Civil;
  Ativos virtuais e contratação digital`);

export const criminal = subject('Direito Penal', 'Penal', `
  Aplicação da lei penal; Teoria do crime; Concurso de pessoas e de crimes; Penas e extinção da punibilidade;
  Crimes contra a pessoa e o patrimônio; Crimes contra a Administração Pública; Crimes contra o Estado Democrático;
  Crimes contra o sistema financeiro; Crimes ambientais; Lavagem de dinheiro; Ilícitos contra o mercado de capitais`);

export const civilProcedure = subject('Direito Processual Civil', 'Proc. Civil', `
  Normas fundamentais, jurisdição e competência; Sujeitos do processo e intervenção de terceiros;
  Tutela provisória; Procedimento comum e provas; Sentença e coisa julgada; Recursos e cumprimento de sentença;
  Atos, prazos e nulidades; Provas; Cumprimento de sentença; Recursos e precedentes; Execução;
  Procedimentos especiais; Processo coletivo; Métodos adequados de solução de conflitos`);

export const tax = subject('Direito Tributário', 'Tributário', `
  Sistema Tributário Nacional; Competência tributária, princípios e imunidades; Obrigação e fato gerador;
  Crédito tributário e lançamento; Suspensão, extinção e exclusão do crédito; Responsabilidade tributária`);

export const accounting = subject('Contabilidade Geral e Avançada', 'Contabilidade', `
  Estrutura conceitual (CPC 00); Balanço patrimonial e demonstração do resultado; Demonstração dos fluxos de caixa;
  Ativo imobilizado, intangível e redução ao valor recuperável; Instrumentos financeiros;
  Consolidação e equivalência patrimonial; Lei nº 6.404/1976 e convergência ao IFRS;
  IASB e Comitê de Pronunciamentos Contábeis (CPC); Pronunciamentos, orientações e interpretações do CPC;
  Normas contábeis da CVM para fundos de investimento; Lei nº 6.404/1976: demonstrações financeiras;
  Lucro, reservas e dividendos; CPC 01, 03 e 04; CPC 05, 06 e 07; CPC 15, 18 e 19; CPC 20 a 24; CPC 25 a 29;
  CPC 31, 32 e 36; CPC 39, 40 e 48; CPC 41, 44 e 45; CPC 46 e 47`);

export const auditing = subject('Auditoria', 'Auditoria', `
  Normas brasileiras de auditoria (NBC TA); Planejamento, materialidade e risco; Controle interno;
  Evidências e procedimentos de auditoria; Amostragem; Relatório do auditor independente;
  Normas profissionais do CFC e pronunciamentos do IBRACON; Normas da CVM sobre auditoria independente;
  Técnicas de auditoria; Controle interno da entidade auditada; Planejamento e programa de auditoria;
  Circularização e procedimentos alternativos; Fraude e erro; Evidência de auditoria; Papéis de trabalho;
  Revisão analítica e principais assuntos de auditoria; Asseguração razoável e limitada; Opinião nos relatórios;
  Independência e controle de qualidade; Organismos internacionais (IAASB e IESBA); Controles internos;
  Testes e evidências; Asseguração e revisão intermediária; Compliance em instituições financeiras`);

export const budgeting = subject('Administração Financeira e Orçamentária (AFO)', 'AFO', `
  Princípios orçamentários; PPA, LDO e LOA; Receita pública; Despesa pública e restos a pagar; Créditos adicionais;
  Lei de Responsabilidade Fiscal (LC nº 101/2000); Orçamento público e princípios; Orçamento-programa;
  Ciclo e processo orçamentário; Dívida ativa; Despesas de exercícios anteriores; Suprimento de fundos;
  Execução e descentralização de créditos; Sistema de planejamento e orçamento (Lei nº 10.180/2001);
  Orçamento público: abordagens, técnicas e princípios; Orçamento na Constituição e na LRF;
  PPA, LDO, LOA e anexos fiscais; Programação e execução orçamentária; Classificação da receita e da despesa (MTO);
  Dívida ativa, restos a pagar e suprimento de fundos; Lei nº 4.320/1964; Dívida pública e endividamento; SIAFI;
  Retenções tributárias (IR, ISS e INSS); SPED, eSocial, EFD-Reinf e DCTFWeb`);

export const softwareEngineering = subject('Engenharia de Software', 'Eng. Software', `
  Processos e metodologias ágeis; Engenharia de requisitos; Arquitetura e padrões de projeto;
  Testes e qualidade de software; DevOps, integração e entrega contínuas; Análise de pontos de função;
  Scrum, XP e Kanban; Prototipação e usabilidade; UML; Gerência de configuração; Qualidade e métricas de software;
  Testes e automação; CMMI e MPS.BR; Arquiteturas hexagonal, multicamadas e SOA; Microsserviços, SOAP e REST;
  DDD, Clean Architecture e TDD; Serverless e nuvem; Lógica e complexidade de algoritmos;
  Estruturas de dados, ordenação e busca; Paradigmas de programação; Java, PHP, Javascript e Python;
  SQL, HTML, CSS, XML e JSON; Arquitetura web: HTTP, gRPC e WebSockets; Cache, DNS e balanceamento de carga;
  DevOps, DevSecOps e CI/CD; Desenvolvimento seguro; Testes, TDD e BDD; Arquiteturas em camadas e microsserviços;
  Eventos e serverless; UX e UI; Programação assíncrona; REST, GraphQL e web services; Padrões GoF e GRASP; Git;
  Python e Java; Transações distribuídas e DLT; Fundamentos de linguagens de programação; Orientação a objetos;
  Desenvolvimento seguro e OWASP; Refatoração e débito técnico; Padrões de projeto e de arquitetura;
  Integração e APIs REST; Arquitetura em nuvem; Requisitos, integração e testes;
  Análise e projeto orientado a objetos; Métodos ágeis; Design thinking e MVP; UX e prototipagem`);

export const databases = subject('Banco de Dados', 'BD', `
  Modelagem entidade-relacionamento; Modelo relacional e normalização; Linguagem SQL; Transações e concorrência;
  Data warehouse e modelagem dimensional; SQL Server, Oracle, MySQL e PostgreSQL;
  Instalação, configuração e administração; Backup e recuperação; Ajuste de desempenho; Bancos NoSQL;
  SQL e programação para banco de dados; Tolerância a falhas e continuidade; Auditoria de banco de dados;
  Modelo relacional, álgebra e formas normais; SQL ANSI; PL/SQL e T-SQL; Modelagem dimensional;
  Data lake e engenharia de dados; SGBD: conceitos; Big Data e engenharia de dados;
  Alta disponibilidade, tuning e auditoria; SGBDs SQL e NoSQL; Modelagem relacional e multidimensional;
  Data warehouse, lake e mesh`);

export const security = subject('Segurança da Informação', 'Segurança', `
  Confidencialidade, integridade e disponibilidade; ABNT NBR ISO/IEC 27001 e 27002;
  Criptografia e certificação digital; Gestão de riscos e de incidentes;
  Lei Geral de Proteção de Dados (Lei nº 13.709/2018); Hardening, firewall, IDS, IPS e EDR;
  Disponibilidade, integridade, confidencialidade e autenticidade; SGSI e ISO/IEC 27001;
  ISO/IEC 27002 e CIS Controls; Ataques e vulnerabilidades; Blue Team e Red Team; MITRE ATT&CK e NIST CSF;
  Gestão de riscos (ISO/IEC 27005); SIEM, IAM, antivírus e antispam; Certificação e assinatura digital, ICP-Brasil;
  Criptografia e hash; VPN; Controle de acesso e segurança em nuvem; Vulnerabilidades, ameaças e ataques;
  Ataques passivos e ativos; Etapas do ataque; Ataques a protocolos de comunicação;
  Man-in-the-middle, sniffing e spoofing; Código malicioso; Engenharia social e phishing; Ferramentas de hacking;
  Defesa em profundidade; OWASP e DevSecOps; Atributos de segurança da informação; TLS, IPsec e DNSSEC;
  Segurança de endpoint; Hardening de Linux e Windows (CIS); SIEM, IAM e SOAR; MFA e SSO;
  SAML, OAuth, OpenID, LDAP e RADIUS; RBAC e ABAC; Python, Bash e Git; Nuvem e contêineres; Ameaças e ataques;
  Defesa em profundidade e endpoint; Criptografia, certificados e MFA; CIS Controls v8;
  NIST Cybersecurity Framework 2.0; FIRST CSIRT Services Framework; MITRE ATT&CK; CVE; NVD; CVSS 4.0; CWE;
  ISO/IEC 27001 e 27002; ISO 22301 e 22313; ISO/IEC 27035 e 29100; Instruções Normativas do GSI/PR;
  Marco Civil da Internet; Resolução CMN nº 4.893/2021; Identidades, acesso e SSO; Privacidade por padrão;
  Segurança de aplicações web; Múltiplos fatores de autenticação; Firewall, IDS, IPS, SIEM e IAM;
  MITRE ATT&CK, CIS e NIST; Incidentes cibernéticos; Segurança em nuvem e contêineres`);

export const governance = subject('Governança de TIC e Contratações (Lei nº 14.133/2021 e IN SGD/ME nº 94/2022)', 'Governança de TIC', `
  COBIT 2019; ITIL 4; Gerenciamento de projetos (PMBOK); Planejamento da contratação de TIC (IN SGD/ME nº 94/2022);
  Gestão e fiscalização de contratos (Lei nº 14.133/2021); Plano Diretor de TIC; Governança digital e de TIC;
  Gerenciamento de projetos e produtos; Gestão de riscos de TIC; LGPD; Abordagens cascata e ágil;
  Planejamento estratégico e tático de TIC; Planejamento estratégico e governança de TI;
  Valor, portfólio e projetos; ITIL; Segurança, riscos e continuidade; Contratos de TI na administração pública;
  Scrum e Kanban; Governança de dados`);

export const programming = subject('Programação', '', `
  Python: sintaxe, estruturas e orientação a objetos; Pandas e NumPy; Matplotlib e Seaborn;
  TensorFlow, Keras, PyTorch, Scikit-learn e XGBoost; NLTK, gensim e spaCy; Dask e PySpark; SQL e PL-SQL;
  Javascript, HTML, Scala e Java; Modelagem relacional e normalização;
  Data warehouse, modelagem multidimensional e OLAP; Data mining, ETL e data lakes; JSON e XML;
  Transações, concorrência e otimização de consultas; Índices e algoritmos de busca;
  SQL Server, MySQL e PostgreSQL; Python; Bibliotecas Python; SQL; Testes e Git;
  Jupyter, linha de comando e ambientes; Power BI`);

export const computing = subject('Arquitetura de Computadores e Sistemas Operacionais', '', `
  Organização de computadores; Paralelismo e interrupções; Processos e threads;
  Escalonamento, sincronização e deadlocks; Gerenciamento de memória; Entrada, saída e sistemas de arquivos;
  Modelos OSI e TCP/IP; SSL, HTTPS, FTPS e SFTP; Redes P2P, WAN, LAN e WLAN;
  Organização de computadores e aritmética binária; Sistemas operacionais; Redes e protocolos;
  Computação distribuída; Lógica; Algoritmos e estruturas de dados; Teoria dos grafos; Funções e estruturas;
  Gerenciamento de processos; Entrada e saída`);

export const networks = subject('Redes de Computadores', '', `
  Modelos OSI e TCP/IP; Endereçamento IPv4 e IPv6, sub-redes e NAT; VLANs e roteamento;
  Redes de acesso: switches, ARP e Spanning Tree; IEEE 802.1x e RADIUS; Redes Wi-Fi (IEEE 802.11);
  MPLS, RIP, BGP, SD-WAN e SDN; Ataques de rede e proteção; VoIP: SIP, H.323 e codecs; Ethernet, TCP, UDP e DNS;
  TCP/IP, endereçamento e roteamento; Serviços de rede; VLAN, MPLS e SD-WAN`);

export const infrastructure = subject('Infraestrutura de TI e Computação em Nuvem', '', `
  Windows Server e Active Directory; PowerShell; DNS, DHCP, Radius e Kerberos; SMB, NTFS e CIFS;
  Linux (Red Hat e Ubuntu); Apache e NGINX; LDAP e NFS; Docker e Kubernetes; Shell script e Python;
  HTTP, SSL, proxy e balanceamento de carga; Armazenamento DAS, NAS e em objetos; Backup e RAID;
  Monitoramento: SNMP, Zabbix e Grafana; Elasticidade, autoatendimento e pay-per-use;
  Nuvem pública, privada e híbrida; IaaS, PaaS e SaaS; Infraestrutura como código (Ansible); Serverless;
  E-mail na nuvem: SPF, DKIM e DMARC; Office 365; OAuth, SAML e MFA; SAN, NAS e DAS;
  SATA, SAS, Fibre Channel e iSCSI; HDD e SSD; Backup e restauração; Windows Server, Active Directory e Office 365;
  Red Hat Linux, LDAP e NFS; VMware e Hyper-V; Servidores de aplicação; API Manager e Apache Kafka;
  Clusterização e balanceamento; Docker, Kubernetes e OpenShift; Infraestrutura como código e Ansible;
  DevOps, Jenkins e Git; SonarQube, OWASP ZAP e Dependency-Track; PowerShell, Bash e Python; IA para automação;
  Operação de TI; Zabbix, Prometheus, ElasticSearch e Grafana; AIOps; Serviços Windows Server e Active Directory;
  Monitoração e observabilidade; Protocolos de aplicação; Tolerância a falhas; Nuvem IaaS, PaaS e SaaS;
  Virtualização; Windows Server e Linux; LAN, WAN e SDN; Puppet e Ansible`);

export const dataAnalysis = subject('Análise e Visualização de Dados', '', `
  Conceitos, atributos, métricas e transformação de dados; Análise de dados, agrupamentos e projeções;
  Analytics, aprendizado de máquina e inteligência artificial; Processamento de linguagem natural;
  Governança de dados; Ciência de dados e ciclo de vida do processo; Big Data e sua arquitetura;
  Computação em nuvem para Big Data; Tipos e produtos de dados e governança; CRISP-DM, KPIs e causa raiz;
  Lógica proposicional e argumentação; Coleta e preparação de dados; Estatística descritiva;
  Correlação e causalidade; Inferência, amostragem e probabilidade; Visualização de dados e storytelling; LGPD;
  Tipos de gráficos; Design de visualizações; Dashboards; Storytelling com dados; Reportes executivos`);

export const dataEngineering = subject('Engenharia e Governança de Dados', '', `
  Tipos e formatos de dados; Bases de dados e tidy data; Warehouse, lake e vector stores; SGBD SQL e NoSQL;
  Modelos de dados; Ingestão batch e stream; Big Data: Spark e Hadoop; Metadados e linhagem;
  Coleta, APIs e web scraping; Problemas de qualidade; Limpeza e vieses; Normalização e encoding;
  Feature engineering; Divisão de dados; Governança de dados (DMBOK); Qualidade e integridade;
  Privacidade e proteção de dados`);

export const machineLearning = subject('Aprendizado de Máquina e Inteligência Artificial', '', `
  Classificação, regressão e agrupamento; Redução de dimensionalidade e recomendação;
  Visão computacional e deep learning; Aprendizado por reforço e semissupervisionado; KDD e séries temporais;
  Avaliação de modelos, overfitting e regularização; Hiperparâmetros, validação cruzada e seleção de atributos;
  Ensemble; Tratamento de dados e desbalanceamento; Inferência bayesiana em aprendizado de máquina;
  Ingestão de dados; Processamento batch, em tempo real e MapReduce; PLN e grandes modelos de linguagem;
  Qualidade e governança de dados; Nuvem, containers e versionamento; Big Data e data lake;
  Ética, privacidade e LGPD; Regtech e suptech; Power BI e visualização; Aprendizado de máquina; Deep learning;
  Processamento de linguagem natural; Big data; Qualidade de dados; Tipos de aprendizado; LLM e IA generativa;
  Redes neurais; MLOps; Governança e ética em IA; Pipeline de treinamento; Otimização de hiperparâmetros;
  Métricas de avaliação; Regularização; Dados desbalanceados; Validação cruzada; Interpretabilidade;
  Implantação e MLOps; Monitoramento e drift; Clusterização; Classificação; Regressão; Ensembles;
  Sistemas de recomendação; Séries temporais; Painel, GLM e GARCH; Modelos causais; Aprendizado por reforço;
  Visão computacional; Quantificação de incertezas; Pré-processamento de texto; Representação e embeddings;
  Modelagem de tópicos; Modelos de linguagem; Tarefas básicas de NLP; RAG, chatbots e agentes;
  Machine learning e redes neurais; PLN e visão computacional; IA generativa e LLMs; Ética em IA;
  Blockchain e consenso; Contratos inteligentes e Solidity; Governança de IA e ciclo de vida;
  Riscos e vulnerabilidades de IA; Ética, transparência e justiça; Responsabilização e compliance; Ciclo de vida;
  CRISP-DM e TDSP; Métodos ágeis e design thinking; Papéis no projeto`);

export const statistics = subject('Estatística', '', `
  Análise exploratória e distribuição de frequências; Medidas de posição, dispersão e associação;
  Probabilidade e teorema de Bayes; Variáveis aleatórias; Distribuições discretas e contínuas;
  Teorema central do limite e lei dos grandes números; Amostragem; Estimação pontual e por intervalo;
  Testes de hipóteses; Regressão linear simples e múltipla; ANOVA e análise multivariada;
  Dados categorizados e qui-quadrado; Séries temporais e ARIMA; Álgebra linear: vetores e matrizes;
  Autovalores e decomposição matricial; Estimação e intervalos de confiança;
  Regressão linear, logística, Lasso e Ridge; Análise multivariada; Inferência bayesiana e MCMC;
  Estatística descritiva; Teoremas fundamentais; Distribuições amostrais; Inferência e teste A/B; Correlação;
  Inferência bayesiana; Distribuições; Inferência; Estimadores e teoremas limite; Intervalos e testes;
  Regressão linear; Heterocedasticidade e multicolinearidade; Endogeneidade e variáveis instrumentais;
  Séries temporais; Dados em painel e insumo-produto; Equações simultâneas; Distribuições e esperança;
  Inferência e amostragem; Regressão simples e múltipla; Séries temporais e VAR; Processos estocásticos;
  População e amostra; Histogramas e frequências; Medidas de posição; Medidas de dispersão;
  Probabilidade condicional; Variável aleatória e distribuições`);

export const mathematics = subject('Matemática', '', `
  Cálculo: limites, derivadas e integrais; Álgebra linear; Autovalores e decomposição matricial; Otimização`);

export const financialMathematics = subject('Matemática Financeira', '', `
  Juros simples; Juros compostos; Taxas de juros; Desconto simples e composto; Equivalência de capitais;
  Séries de pagamentos; Juros, equivalência e descontos; Anuidades, amortização e séries de pagamentos;
  Estatística descritiva; Correlação e números índice; Probabilidade e variáveis aleatórias;
  Estimação e testes de hipóteses; Regressão linear simples; Juros, taxas e descontos;
  Equivalência, anuidades e amortização; Medidas de posição e dispersão; Correlação;
  Variáveis aleatórias e distribuições; Amostragem; Juros simples e compostos; Taxas e descontos;
  Anuidades e séries; Sistemas de amortização`);

export const english = subject('Língua Inglesa', '', `
  Interpretação de textos; Vocabulário; Falsos cognatos; Tempos verbais; Verbos modais; Voz passiva;
  Compreensão de texto; Itens gramaticais relevantes; Referenciação e sequenciação; Semântica`);

export const currentAffairs = subject('Atualidades', '', `
  Política nacional; Economia; Relações internacionais; Meio ambiente e sustentabilidade; Ciência e tecnologia;
  Saúde; Segurança e transportes; Política e economia; Sociedade, educação e saúde; Cultura, tecnologia e energia;
  Desenvolvimento sustentável e ecologia`);

export const publicPolicy = subject('Políticas Públicas e Desenvolvimento', '', `
  Planejamento governamental, finanças e gestão pública; Papel das instituições;
  Ciclo orçamentário e controles interno e externo; Ciclo da política pública; Monitoramento e avaliação;
  Programas sociais, incentivos e subsídios; Compras públicas e adensamento produtivo;
  Políticas fiscal e monetária verdes`);

export const diversity = subject('Diversidade e Inclusão', '', `
  Estado e combate à pobreza; BNDES e redução de desigualdades; Direitos humanos e ODS;
  Interseccionalidade e discriminação; IDIVERSA B3; Inclusão de grupos vulnerabilizados;
  Desigualdades urbanas e regionais`);

export const developmentBanks = subject('Bancos de Desenvolvimento', '', `
  História política e econômica do Brasil; BNDES nos planos econômicos e a questão regional;
  Novo PAC, Nova Indústria Brasil e Transformação Ecológica; Bancos de fomento; Atuação direta e indireta;
  Projetos de infraestrutura; Financiamento à exportação; Micro, pequenas e médias empresas;
  Mercado de capitais e indústria; FINAME, BNDESPAR e BNDES; Lei nº 4.595/1964; Lei nº 5.662/1971;
  Taxa de Longo Prazo (Lei nº 13.483/2017); Fundo Clima e adaptação; Patrimônio histórico;
  Urbanismo: Periferias, Finem e PMAT; Blended finance`);

export const sustainability = subject('Sustentabilidade e Mudanças Climáticas', '', `
  ISSB e CBPS: estrutura e funcionamento; Relatório de sustentabilidade; Materialidade financeira e de impacto;
  IFRS S1; IFRS S2; Resolução CVM nº 193/2023; Relato integrado (Resolução CVM nº 14/2020);
  Política Nacional de Meio Ambiente e licenciamento; Unidades de conservação (SNUC); Código Florestal;
  Mudanças climáticas, riscos físicos e de transição; Política Nacional sobre Mudança do Clima e NDC;
  Emissões de gases de efeito estufa; Economia circular, bioeconomia e biodiversidade; ODS e Agenda 2030;
  PRSAC e Resoluções CMN nº 4.557/2017 e nº 4.945/2021; Finanças sustentáveis e ASG;
  CBPS e relatório de sustentabilidade; Materialidade e informação material; Relato integrado; Abordagem ASG;
  Responsabilidade social corporativa; Ética, integridade e compliance; Governança corporativa;
  Gestão ambiental e climática; ODS; Negócios de impacto e transição energética; Sustentabilidade e impactos;
  Licenciamento e Sisnama; Políticas ambientais; Aquecimento global e mercados de carbono;
  Acordo de Paris e política climática; Eficiência energética e renováveis; Conceito de sustentabilidade;
  Gestão ambiental; Indicadores; Jornalismo socioambiental; Consumo consciente`);

export const securities = subject('Mercado de Capitais', '', `
  Sistema Financeiro Nacional; Mercado financeiro e de capitais; Regulação e autorregulação;
  Lei de Liberdade Econômica (Lei nº 13.874/2019); Análise de impacto regulatório (Decreto nº 10.411/2020);
  CVM: natureza, competências e organização; Carteiras, analistas, assessores e consultores;
  Entidades administradoras de mercados organizados e crowdfunding; Mercados de bolsa e de balcão;
  Intermediários, custodiantes, escrituradores e depositários; Companhias abertas e registro de emissor;
  Fundos de investimento; Securitização (Lei nº 14.430/2022); Auditores independentes e agências de rating;
  Valores mobiliários e distribuição; Leis nº 6.385/1976 e nº 6.404/1976; Ofertas públicas de distribuição;
  Emissores estrangeiros e BDR; Governança corporativa e conflitos de agência; Divulgação ASG, TCFD e ISSB;
  Ofertas públicas de aquisição de ações (OPA); Espécies de valores mobiliários;
  Fundos de investimento: cotas, encargos e categorias; Securitização: CRI e CRA;
  Prevenção à lavagem de dinheiro e suitability; Negociação em bolsa e balcão;
  Depósito, custódia, compensação e liquidação; Autorregulação e investidor não residente;
  Risco, retorno, CAPM e APT; Derivativos e empréstimo de valores mobiliários; Índices de valores mobiliários;
  Sandbox regulatório, criptoativos e blockchain; Legislação do mercado de valores mobiliários;
  Mercados eficientes e carteiras; Renda fixa e estrutura a termo; Risco de crédito; Ações; Derivativos;
  Governança corporativa; Sistema financeiro e BNDES`);

export const financialSystem = subject('Sistema Financeiro Nacional', '', `
  Estrutura e órgãos reguladores; Mercado bancário; Títulos públicos e taxas de juros;
  Mercados de ações, futuro e câmbio; Mercado financeiro e de capitais; CMN, Banco Central e CVM;
  Distribuição de valores mobiliários; Sigilo bancário (LC nº 105/2001); Autonomia do Banco Central;
  Processo sancionador (Lei nº 13.506/2017); Intervenção e liquidação extrajudicial`);

export const economics = subject('Economia', '', `
  Conceitos fundamentais; Oferta e demanda; Elasticidades; Estruturas de mercado; Contas nacionais;
  Política fiscal; Agregados e sistema monetário; Economia aberta e políticas econômicas; Ciclos e crescimento;
  Teorias do consumidor, da produção e dos custos; Estruturas de mercado e bem-estar;
  Conjuntura internacional e comércio exterior; Economia brasileira; Microeconomia; Informação e incerteza;
  Teoria dos jogos e economia comportamental; Macroeconomia; Desenvolvimento e formação econômica do Brasil;
  Política fiscal e monetária; Inflação; Agregados monetários e multiplicador; Contas do sistema monetário;
  Balanço de pagamentos; Estrutura de mercado e custo de oportunidade; Oferta, demanda e equilíbrio do consumidor;
  Elasticidade`);

export const microeconomics = subject('Microeconomia', '', `
  Teoria do consumidor e demanda; Escolha intertemporal e sob incerteza; Teoria da firma, produção e custos;
  Estruturas de mercado e falhas de mercado; Equilíbrio geral e bem-estar; Economia comportamental e da regulação;
  Teoria do consumidor; Teoria da firma e custos; Equilíbrio de trocas e produção; Estruturas de mercado;
  Teoria dos jogos; Incerteza e informação assimétrica; Externalidades; Nova Economia Institucional;
  Estrutura, conduta e desempenho; Concentração e barreiras à entrada; Monopólio natural e regulação; Antitruste;
  Inovação schumpeteriana; Sistemas de inovação; Política industrial; Complexidade econômica;
  Teorias do consumidor e da firma; Concentração e organização industrial; Teoria dos jogos e leilões;
  Falhas de mercado e externalidades; Equilíbrio geral; Bem-estar social; Economia comportamental`);

export const macroeconomics = subject('Macroeconomia', '', `
  Sistema monetário e multiplicador; Balanço de pagamentos e contas nacionais; Modelos keynesiano e IS-LM;
  Política monetária e fiscal; Oferta e demanda agregadas e Curva de Phillips; Economia aberta e IS-LM-BP;
  Ciclos e crescimento econômico; Contas nacionais; Moeda e sistema monetário; Balanço de pagamentos;
  Modelos clássico e keynesiano; Escolas de pensamento; Inflação e Curva de Phillips; Expectativas;
  Consumo e investimento; Câmbio; Instabilidade financeira e crises; Regulação financeira e Basileia;
  Modelos macroeconômicos e crescimento; Escolha intertemporal; Política monetária e metas de inflação;
  Política macroprudencial; Política fiscal e dívida; Juros, câmbio e paridades; Curva de Phillips e expectativas;
  Ciclos reais; Mercado de trabalho`);

export const brazilianEconomy = subject('Economia Brasileira', '', `
  Economia brasileira; Pós-guerra e Segundo Vargas; Plano de Metas; Crise dos anos 1960 e PAEG; Milagre e II PND;
  Dívida e inflação nos anos 1980; Reformas dos anos 1990; Plano Real; Regime pós-1999;
  Crises de 2008 e da covid-19; Papel do BNDES`);

export const internationalEconomics = subject('Economia Internacional', '', `
  Teorias do comércio; Proteção e política comercial; Investimento direto e cadeias de valor; IS-LM-BP e paridades;
  Sistema monetário internacional; OMC e dumping; Integração regional; Globalização e crises`);

export const publicEconomics = subject('Economia do Setor Público', '', `
  Papel do Estado; Bens públicos e falhas de mercado; Tributação; Déficit e dívida pública;
  Concessões, PPP e regulação`);

export const development = subject('Desenvolvimento Econômico', '', `
  Crescimento: Harrod-Domar, Solow e endógeno; Desenvolvimentismo; Cepal e Celso Furtado; Kaldor e Thirlwall;
  Indicadores e desigualdades; Clima, bioeconomia e energia; Desindustrialização e renda média;
  Instituições e bancos de desenvolvimento`);

export const finance = subject('Finanças', '', `
  Análise de balanços e indicadores; Custo e estrutura de capital; Avaliação de empresas, EVA e MVA;
  Política de dividendos; Eficiência de mercado e finanças comportamentais; Teoria de carteiras, CAPM e APT;
  Estrutura a termo, renda fixa e duration; Derivativos e precificação de opções; Gestão de riscos e VaR;
  Finanças sustentáveis; Microestrutura de mercados e investimentos alternativos;
  Instrumentos do mercado financeiro e de capitais; Estrutura a termo das taxas de juros; Riscos ESG;
  VaR e testes de estresse; Projeção de resultados e fluxo de caixa; TIR, VPL e payback; WACC e CAPM;
  Estrutura de capital; Captação de longo prazo; Avaliação de empresas; EVA e MVA; Análise de demonstrações;
  Valuation; Orçamento e estrutura de capital; Dividendos; Fontes de financiamento; Matemática financeira;
  Mercados e curvas de juros; Medidas de desempenho e risco; Otimização de carteiras; Simulação de Monte Carlo;
  Derivativos e Black-Scholes; Convergência ao IFRS; Contabilidade gerencial e de custos; Análise por indicadores;
  Risco, retorno e CAPM; Opções reais; Captação e fundos de investimento; Project finance; Gestão de riscos;
  Finanças sustentáveis e blended finance`);

export const projectAnalysis = subject('Análise de Projetos e Demonstrações', '', `
  Juros e amortização; VPL, TIR e payback; Análise de balanços; Ativos e estrutura a termo; VaR e derivativos;
  Carteiras de Markowitz; EVA; Análise econômica e social de projetos; Project finance; Mercado, oferta e demanda;
  Dimensionamento e localização; Receitas, custos e lucros; Investimentos e fluxos de caixa;
  Taxas de desconto e risco; Avaliação social; Ajustes e padronização; Análise horizontal, vertical e por índices;
  Liquidez, solvência e rentabilidade; Capital de giro; Fluxo de caixa e alavancagem; EBITDA; Risco de crédito`);

export const publicAccounting = subject('Contabilidade do Setor Público', '', `
  NBC TSP Estrutura Conceitual; Patrimônio público e RCPG; Demonstrações contábeis do setor público;
  Plano de contas e escrituração; Dívida pública e restos a pagar (LRF); Receita e despesa pública;
  Créditos adicionais e execução orçamentária; Suprimento de fundos e despesas de exercícios anteriores;
  Despesa com pessoal; Relatórios fiscais (MDF): RREO e RGF; MCASP; PCASP; Custos no setor público (NBC TSP 34);
  Demonstrações contábeis; Plano de contas; Lei de Responsabilidade Fiscal; Receita, despesa e créditos`);

export const costAccounting = subject('Contabilidade de Custos e Gerencial', '', `
  Classificação dos custos; Custo, volume e lucro; Absorção, variável e custo-padrão; Ordem e processo;
  Margem de contribuição; Responsabilidade e preços de transferência; Orçamento empresarial;
  Planejamento estratégico; CPC 00 e CPC 26`);

export const bankAccounting = subject('Contabilidade de Instituições Financeiras (COSIF)', '', `
  Sistema Financeiro Nacional; COSIF: princípios e instrumentos financeiros; Arrendamento e ativos;
  Provisões e patrimônio líquido; Resolução CMN nº 4.966/2021; Índices de Basileia e limites operacionais;
  Princípios gerais; Instrumentos financeiros; Arrendamento mercantil; Ativos não financeiros;
  Imobilizado e intangível; Provisões e contingências; Patrimônio líquido; Demonstrações financeiras;
  Conglomerado prudencial; Cooperativas e consórcios; Liquidação extrajudicial; Auditoria independente`);

export const taxAccounting = subject('Contabilidade Tributária', '', `
  Tributos: conceitos; IRPJ: lucro real, presumido e arbitrado; LALUR e ECF; CSLL; Incentivos fiscais;
  Tributos diferidos e provisões; PIS, Cofins e IOF`);

export const governmentAuditing = subject('Auditoria Governamental', '', `
  Conceitos e tipos de auditoria governamental; NBASP e ISSAI; Planejamento; Risco e materialidade;
  Matriz de planejamento; Evidências e achados; Auditoria interna e governamental;
  Conformidade, operacional e demonstrações contábeis; Instrumentos de fiscalização; Plano de auditoria e escopo;
  Materialidade, risco e relevância; Controle interno; Matriz de planejamento e programas; Testes e amostragem;
  Técnicas e procedimentos; Relatórios e opinião do auditor; Monitoramento e controle de qualidade;
  Tomada e prestação de contas (IN TCU 84/2020); Controle interno: estrutura e componentes;
  Controles internos, riscos e governança (IN MP/CGU 1/2016); Auditoria interna na gestão de riscos;
  Modelo de três linhas`);

export const publicAdministration = subject('Administração Pública', '', `
  Modelos patrimonialista, burocrático e gerencial; Reformas administrativas; Governança; Gestão por resultados;
  Políticas públicas; Accountability e transparência; Planejamento e gestão estratégica;
  Indicadores de desempenho e BSC; Gestão de pessoas no serviço público;
  Gestão estratégica de pessoas, cultura e clima; Diversidade e inclusão; Gestão por competências;
  Recrutamento, seleção e provimento; Remuneração, cargos e benefícios; Treinamento e desenvolvimento;
  Gestão do desempenho e de carreira; Saúde ocupacional e qualidade de vida; People analytics;
  Gestão de projetos e PMBOK; Gestão de processos e BPM; Estado e governo; Princípios da Administração Pública;
  Atos, poderes e processos administrativos; Contratos e licitações; PPP e concessões; Arranjos institucionais;
  Gestão pública e privada; Lei de Responsabilidade Fiscal; Accountability e controle social`);

export const management = subject('Administração Geral e Estratégica', '', `
  Evolução do pensamento administrativo; Estruturas organizacionais; Papéis do administrador; Processos e decisão;
  Controle e poder; Empreendedorismo; Gerenciamento de projetos; Sistemas de informação; Inovação e sua gestão;
  Administração estratégica; Ambientes externo e interno; Competências essenciais e visão baseada em recursos;
  Alianças e liderança estratégica; Cadeia de valor; Implementação da estratégia; BSC e KPIs;
  Planejamento estratégico; Administração da produção; Tecnologia de processo; Cadeia de suprimentos;
  Ética e cultura`);

export const people = subject('Gestão de Pessoas', '', `
  Evolução da gestão de pessoas; Gestão por competências; Recrutamento e seleção; Treinamento e desenvolvimento;
  Avaliação de desempenho; Remuneração; Gestão por competências e desempenho;
  Desenvolvimento e educação corporativa; Motivação e liderança; Assédio e comunicação não violenta;
  Gestão da mudança e do conhecimento; Conflitos e negociação; Cultura, clima e qualidade de vida;
  Diversidade e inclusão`);

export const marketing = subject('Marketing', '', `
  Conceitos e processos; Mercados consumidores e organizacionais; Serviços e marketing institucional;
  Gestão de produtos; Distribuição, preços e comunicação; Fundamentos; Marketing promocional e digital; SEO;
  Integração on e offline; Patrocínio e influência; Comportamento do consumidor`);

export const logistics = subject('Produção e Logística', '', `
  Sistemas de produção; Arranjos físicos e fluxo; Tecnologia de processo; Estoques e armazenagem; Transportes;
  Cadeia de suprimentos; Gestão da qualidade`);

export const projects = subject('Gestão de Projetos', '', `
  Conceitos e ciclo de vida do projeto; Planejamento e gerenciamento; Grupos de processo e áreas de conhecimento;
  PMI e PMBOK; Competências do gerente de projetos; Ferramentas e técnicas; Gestão do tempo e reuniões;
  Tomada de decisão e acompanhamento; Indicadores de desempenho; Gerenciamento por processos; Ciclo de vida;
  Integração e escopo; Prazos e custos; Qualidade e equipes; Partes interessadas e comunicação;
  Aquisições e riscos; Metodologias ágeis`);

export const sectors = subject('Análise Setorial', '', `
  Estrutura e dinâmica dos setores; Competitividade e cadeia; Concentração e verticalização;
  Infraestrutura, marcos e financiamento; Energia, petróleo e biocombustíveis; Saneamento e mobilidade;
  Agronegócio e mineração; Bens de capital, automotivo, petroquímico e naval`);

export const innovation = subject('Inovação e Empreendedorismo', '', `
  Inovação e desenvolvimento; Tipos de inovação e difusão; Propriedade intelectual; Novos produtos;
  Capital de risco; Políticas de C&T&I e Nova Indústria Brasil; Inovação aberta e startups`);

export const businessLaw = subject('Direito Empresarial', '', `
  Sociedades mercantis e anônimas; Títulos de crédito; Contratos mercantis e bancários; Arrendamento mercantil;
  Garantias reais e pessoais; Empresa e empresário; Sociedades; Sociedade por ações e governança;
  Reorganizações societárias; Títulos de crédito e debêntures; Fundos de investimento;
  Recuperação judicial e extrajudicial; Falência; Desconsideração da personalidade jurídica`);

export const financialLaw = subject('Direito Financeiro e Tributário', '', `
  Receita, despesa e orçamento; Responsabilidade fiscal e endividamento; Fundos e fiscalização;
  Sistema Tributário Nacional; Obrigação e crédito tributário; Contencioso e execução fiscal`);

export const laborLaw = subject('Direito do Trabalho', '', `
  Princípios e contrato de trabalho; Grupo, sucessão e terceirização; Salário e remuneração;
  Suspensão, interrupção e rescisão; Duração do trabalho e férias; Direito coletivo;
  Justiça do Trabalho e solução de conflitos`);

export const internationalLaw = subject('Direito Internacional', '', `
  Tratados; OMC, Mercosul e União Europeia; Organismos de crédito; Comércio exterior e câmbio;
  Contratos internacionais; Arbitragem e garantias`);

export const environmentalLaw = subject('Direito Ambiental', '', `
  Princípios e competências; Política Nacional do Meio Ambiente; EIA e licenciamento; Responsabilidade ambiental;
  Código Florestal; Unidades de conservação; Recursos hídricos; Biodiversidade e clima;
  Resíduos sólidos e saneamento`);

export const construction = subject('Gerenciamento de Obras', '', `
  Planilhas, cronogramas e orçamentos; Especificações para contratação; Fiscalização de obras;
  Gestão de projetos e processos construtivos; Riscos e qualidade; Viabilidade e controle financeiro`);

export const architecture = subject('Projeto de Arquitetura e Urbanismo', '', `
  Programa funcional e dimensionamento; Materiais e processos sustentáveis; Representação de projetos;
  Instalações prediais; Compatibilização de projetos; Excel; AutoCAD; SketchUp, CAD e BIM; ABNT NBR 14.653;
  Coleta de dados de mercado`);

export const urbanDevelopment = subject('Desenvolvimento e Legislação Urbana', '', `
  Transporte e mobilidade urbana; Revitalização urbana; Infraestrutura e bacias hidrográficas;
  Saneamento básico e resíduos; Soluções baseadas na natureza; Segurança pública;
  Parcelamento do solo e Estatuto da Cidade; Estatuto da Metrópole e regularização fundiária;
  Plano Diretor e viabilidade urbana; Incorporação e função social da propriedade;
  Operações urbanas, concessões e PPP; Grandes projetos e áreas centrais; Leis de licitações e das estatais;
  Licenciamento ambiental; Patrimônio histórico e cultural; Política urbana e habitação;
  Saúde e segurança do trabalho; Infraestrutura e políticas nacionais; ONU-Habitat e ODS`);

export const accessibility = subject('Acessibilidade e Ergonomia', '', `
  Conceitos e aplicações; Desenho universal; ABNT NBR 9050; NR-17; Conforto térmico, acústico e luminoso;
  Mobiliário e postos de trabalho; Análise ergonômica e ergonomia cognitiva`);

export const archives = subject('Arquivologia', '', `
  Conceitos e princípios; Classificação dos documentos; Gestão de documentos; Protocolo; Tipos de arquivamento;
  Tabela de temporalidade; Origem, função e princípios; Documento arquivístico e três idades;
  Gênero, espécie e tipo documental; Autenticidade e integridade; Documento digital e metadados;
  Acesso, preservação e conservação; Classificação e avaliação; Segurança e sigilo; Transferência e recolhimento;
  Destinação final; Conceitos e atividades; Arranjo; Instrumentos de descrição; NOBRADE e normas internacionais`);

export const archiveTechnology = subject('Tecnologia Arquivística', '', `
  Microfilmagem; Digitalização; SIGAD e gerenciamento eletrônico; Certificação e assinaturas digitais;
  Repositórios digitais confiáveis; Preservação digital`);

export const archiveLaw = subject('Legislação Arquivística', '', `
  Lei nº 8.159/1991 e Decreto nº 4.073/2002; Microfilmagem (Lei nº 5.433/1968); Acesso à informação e LGPD;
  Documentos digitalizados (Decreto nº 10.278/2020); Assinaturas eletrônicas; ICP-Brasil; Segurança da informação;
  Resoluções do CONARQ; e-ARQ Brasil e InterPARES`);

export const communication = subject('Comunicação Pública e Organizacional', '', `
  Teorias da comunicação; Canais e novos meios; Opinião pública; Sociedade em rede e plataformização;
  Capitalismo de vigilância; Finalidade e instrumentos; Transparência e cidadania; Lei de Acesso à Informação;
  LGPD; Ética; Redes sociais no governo; Imagem e reputação; Posicionamento e marca; Relacionamento com públicos;
  Gestão de crise; Auditoria de imagem; Gestão estratégica; Comunicação interna e endomarketing;
  Eventos e cerimonial; Cultura e fluxos; Memória institucional; Fundamentos; Comunicação integrada;
  Comunicação dirigida; Culturas organizacionais; Instrumentos; Planejamento estratégico, tático e operacional;
  Diagnóstico, objetivos e metas; Plano de comunicação integrada; Avaliação e mensuração`);

export const journalism = subject('Jornalismo e Assessoria de Imprensa', '', `
  Produção da notícia; Entrevista e reportagem; Checagem de dados; Linguagem jornalística; Noticiabilidade;
  Jornalismo multimeios; Fake news; Legislação e ética; Conceito e produtos; Meios de divulgação;
  Relacionamento com a imprensa; Veículos e agências; Usabilidade e infografia`);

export const advertising = subject('Publicidade e Pesquisa de Mercado', '', `
  Teorias e técnicas; Criação e direção de arte; Redação publicitária; Publicidade digital; Agências;
  Planejamento de mídia e briefing; Mensuração de campanhas; Tipos, técnicas e métodos; Amostragem;
  Coleta e análise de dados; Públicos e opinião pública; Pesquisa qualitativa e quantitativa`);

export const media = subject('Editoração e Mídias Digitais', '', `
  Produção do livro; Partes do livro e normalização; Projeto gráfico; Copidesque e revisão; Editoração eletrônica;
  Produção gráfica e formatos digitais; Curadoria e gestão de conteúdo; Calendário editorial;
  Engajamento e métricas; Narrativas digitais; Webdesign, UI e UX; Marketing de conteúdo e influenciadores;
  Produção audiovisual`);

export const orgPsychology = subject('Psicologia Organizacional e do Trabalho', '', `
  Papel e ética do psicólogo; Transformações no trabalho; Gestão estratégica e por competências;
  Gestão de desempenho; Desenvolvimento organizacional; Recrutamento, seleção e desligamento;
  Desenvolvimento e carreira; Cultura e clima; Motivação, atitudes e engajamento; Processo grupal;
  Comunicação e feedback; Equipes; Negociação e mediação de conflitos; Relações de poder; Formação de líderes;
  Desenvolvimento de equipes; Liderança e mudança`);

export const mentalHealth = subject('Saúde Mental e Trabalho', '', `
  Saúde e adoecimento; Avaliações psicológicas (CFP nº 31/2022); Riscos psicossociais; Psicodinâmica do trabalho;
  Assédio; Diversidade e inclusão; Qualidade de vida e aposentadoria; Ergonomia e segurança; Relações interpessoais`);

export const criminalProcedure = subject('Direito Processual Penal', 'Proc. Penal', `
  Inquérito policial;
  Ação penal;
  Competência;
  Provas;
  Prisões, medidas cautelares e liberdade provisória;
  Procedimentos, nulidades e recursos`);

export const legislativeProcess = subject('Regimento Interno e Processo Legislativo', 'Regimento', `
  Órgãos da Casa Legislativa e suas competências;
  Comissões permanentes e temporárias;
  Proposições e sua tramitação;
  Discussão, votação e quóruns;
  Espécies normativas e veto;
  Orçamento no Congresso Nacional`);

export const taxLegislation = subject('Legislação Tributária', 'Leg. Tributária', `
  Imposto sobre a Renda (IRPF e IRPJ);
  IPI e legislação aduaneira;
  PIS/Pasep e Cofins;
  ICMS e Lei Complementar nº 87/1996;
  Simples Nacional (LC nº 123/2006);
  Reforma tributária: IBS e CBS`);
