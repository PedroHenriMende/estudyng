/** @type {{terms: RegExp, title: string, text: string, questions: [string, string[], number, string][]}[]} */
export const generalLibrary = [
    {
        terms: /fuso[s]? hor[aá]rio[s]?|longitude|rota[cç][aã]o da terra/i,
        title: 'Fusos horários',
        text: 'A Terra completa uma rotação em cerca de 24 horas. Na divisão teórica, 360° ÷ 24 dá 15° por hora. Os fusos oficiais seguem acordos e podem acompanhar fronteiras políticas.',
        questions: [
            ['Na divisão teórica, quantos graus de longitude correspondem a uma hora?', ['10°', '15°', '24°'], 1, 'Divida os 360° da volta completa pelas 24 horas do dia.'],
            ['Se em Brasília são 15h e em Rio Branco o relógio está duas horas atrasado, que horas são em Rio Branco?', ['13h', '15h', '17h'], 0, 'Subtraia duas horas do horário de Brasília.']
        ]
    },
    {
        terms: /simple past|past simple|passado simples|verbos irregulares em ingl[eê]s/i,
        title: 'Simple past',
        text: 'O simple past descreve ações concluídas no passado. I studied é um exemplo com verbo regular. I went usa o passado irregular de go. Em perguntas com did, o verbo principal volta à forma base.',
        questions: [
            ['Qual frase descreve uma ação no passado?', ['I study every day.', 'I will study tomorrow.', 'I studied yesterday.'], 2, 'Studied é a forma regular de study no passado.'],
            ['Complete a pergunta: Did she ___ to class?', ['go', 'went', 'goes'], 0, 'Depois de did, use o verbo principal na forma base.']
        ]
    },
    {
        terms: /fra[cç][aãõ]|fra[cç][oõ]es|denominador/i,
        title: 'Frações',
        text: 'O denominador indica em quantas partes iguais o inteiro foi dividido. O numerador indica quantas partes foram tomadas. Para somar 1/2 e 1/4, escreva 1/2 como 2/4. A soma fica 3/4.',
        questions: [
            ['Quanto é 1/2 + 1/4?', ['2/6', '3/4', '1/6'], 1, 'Use o denominador comum 4 antes de somar.'],
            ['Qual fração é equivalente a 2/3?', ['3/4', '4/9', '4/6'], 2, 'Multiplique numerador e denominador pelo mesmo número, neste caso 2.']
        ]
    },
    {
        terms: /interpreta[cç][aã]o de texto|infer[eê]ncia|ideia principal/i,
        title: 'Interpretação de texto',
        text: 'Uma informação explícita está escrita no texto. Uma inferência é uma conclusão apoiada por pistas. Em “Lia sacudiu o guarda-chuva antes de entrar”, o gesto é explícito. Que o guarda-chuva estava molhado é uma inferência plausível.',
        questions: [
            ['Em “Caio chegou com o uniforme encharcado”, qual fato é explícito?', ['Caio esqueceu o guarda-chuva', 'O uniforme estava encharcado', 'Estava chovendo'], 1, 'O estado do uniforme é dito diretamente. A causa não aparece.'],
            ['O que torna uma inferência válida?', ['Ser a opinião do leitor', 'Ser uma frase do título', 'Apoiar-se em pistas do texto'], 2, 'Uma inferência deve poder ser justificada pelo que o texto apresenta.']
        ]
    },
    {
        terms: /fun[cç][aã]o quadr[aá]tica|segundo grau|par[aá]bola/i,
        title: 'Função quadrática',
        text: 'Uma função quadrática tem a forma f(x) = ax² + bx + c, com a diferente de zero. Seu gráfico é uma parábola. As raízes são os valores de x para os quais f(x) = 0. Em f(x) = x² − 4, elas são −2 e 2.',
        questions: [
            ['Quais são as raízes de x² − 9 = 0?', ['−3 e 3', 'Somente 3', '−9 e 9'], 0, 'Tanto 3² quanto (−3)² valem 9.'],
            ['Se o coeficiente a é negativo, qual é a concavidade da parábola?', ['Para cima', 'Para baixo', 'Para a direita'], 1, 'O sinal negativo do termo quadrático faz o gráfico abrir para baixo.']
        ]
    },
    {
        terms: /revolu[cç][aã]o industrial|industrializa[cç][aã]o/i,
        title: 'Revolução Industrial',
        text: 'A primeira Revolução Industrial começou na Grã-Bretanha no século XVIII. A mecanização da indústria têxtil, o carvão e a máquina a vapor ampliaram a produção. O trabalho fabril e o crescimento das cidades também mudaram as relações sociais.',
        questions: [
            ['Onde começou a primeira Revolução Industrial?', ['Na França', 'Na Grã-Bretanha', 'Nos Estados Unidos'], 1, 'A mecanização industrial se expandiu primeiro na Grã-Bretanha.'],
            ['Qual transformação social acompanhou a industrialização?', ['O crescimento das cidades', 'O fim imediato do trabalho infantil', 'A extinção do trabalho assalariado'], 0, 'A concentração de fábricas e empregos atraiu trabalhadores para as cidades.']
        ]
    },
    {
        terms: /fotoss[ií]ntese|clorofila/i,
        title: 'Fotossíntese',
        text: 'Na fotossíntese, plantas usam energia luminosa para produzir açúcares a partir de água e gás carbônico. O oxigênio é liberado durante o processo. A clorofila ajuda a captar a luz.',
        questions: [
            ['Qual é a fonte de energia da fotossíntese?', ['A luz', 'O oxigênio', 'O açúcar já produzido'], 0, 'A luz fornece a energia usada para formar açúcares.'],
            ['Qual gás é consumido na produção de açúcares?', ['Oxigênio', 'Nitrogênio', 'Gás carbônico'], 2, 'O carbono do gás carbônico é incorporado às moléculas orgânicas.']
        ]
    },
    {
        terms: /gen[eé]tica|mendel|alelos/i,
        title: 'Herança genética',
        text: 'Alelos são versões de um gene. Na primeira lei de Mendel, os dois alelos de um indivíduo se separam na formação dos gametas. Em um cruzamento Aa × Aa com dominância completa, os genótipos esperados são AA, Aa, Aa e aa.',
        questions: [
            ['Em Aa × Aa, qual é a probabilidade de um descendente aa?', ['25%', '50%', '75%'], 0, 'Apenas uma das quatro combinações possíveis reúne dois alelos a.'],
            ['Quais gametas um indivíduo Aa pode produzir para esse gene?', ['Somente A', 'A ou a', 'Sempre Aa'], 1, 'Os alelos se separam, então cada gameta recebe um deles.']
        ]
    },
    {
        terms: /derivad|taxa de varia[cç][aã]o|regra da pot[eê]ncia/i,
        title: 'Derivadas',
        text: 'A derivada mede a taxa de variação instantânea de uma função. Geometricamente, ela representa a inclinação da reta tangente. Pela regra da potência, a derivada de x³ é 3x². Em x = 2, a inclinação vale 12.',
        questions: [
            ['Qual é a derivada de f(x) = x⁴ − 2x?', ['4x³ − 2', 'x³ − 2', '4x³ − 2x'], 0, 'Aplique a regra da potência a x⁴ e derive −2x como −2.'],
            ['Qual é a inclinação da tangente a f(x) = x² em x = 3?', ['3', '6', '9'], 1, 'A derivada é 2x. Substituindo x por 3, obtemos 6.']
        ]
    },
    {
        terms: /estat[ií]stic|mediana|m[eé]dia aritm[eé]tica/i,
        title: 'Estatística descritiva',
        text: 'A média aritmética é a soma dos valores dividida pela quantidade de observações. A mediana é o valor central após ordenar os dados. Em 2, 3 e 20, a média é 25/3 e a mediana é 3. Um valor extremo afeta mais a média.',
        questions: [
            ['Qual é a mediana de 8, 2, 4, 6?', ['4', '5', '6'], 1, 'Após ordenar, os valores centrais são 4 e 6. A média deles é 5.'],
            ['Qual medida costuma mudar mais com um valor extremo?', ['Mediana', 'Número de observações', 'Média aritmética'], 2, 'A média incorpora todo o valor extremo à soma.']
        ]
    }
];
