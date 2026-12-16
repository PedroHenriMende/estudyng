const main = (body, imports = 'java.util.*') => `import ${imports};

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in).useLocale(Locale.ROOT);
${body.split('\n').map(line => '        ' + line).join('\n')}
    }
}
`;
const wrap = (method, body) => main(body).trimEnd().replace(/}\s*$/, method.split('\n').map(line => '    ' + line).join('\n') + '\n}\n');
const format = "System.out.printf(Locale.ROOT, \"%.2f%n\", ";
const procedural = [
 ['Situação acadêmica','Coordenação escolar','Leia nome em uma linha, duas notas entre 0 e 10 e frequência entre 0 e 100. Com frequência inferior a 75, reprove. Com média ≥ 7, aprove. Com média ≥ 5, indique recuperação. Use métodos separados para média, validação e resultado. Imprima somente APROVADO, RECUPERACAO, REPROVADO ou INVALIDO.',wrap(`static double media(double a, double b) { return (a + b) / 2; }
static boolean valido(double a, double b, double f) {
    return a >= 0 && a <= 10 && b >= 0 && b <= 10 && f >= 0 && f <= 100;
}
static String situacao(double m, double f) {
    if (f < 75 || m < 5) return "REPROVADO";
    return m >= 7 ? "APROVADO" : "RECUPERACAO";
}`,`in.nextLine();
double a = in.nextDouble(), b = in.nextDouble(), f = in.nextDouble();
// Valide antes de classificar a situação.
System.out.println(valido(a,b,f) ? situacao(media(a,b),f) : "INVALIDO");`),[['Ana\n8 6 75','APROVADO'],['Bia\n5 5 99','RECUPERACAO'],['Leo\n10 10 74','REPROVADO'],['Ivo\n11 0 90','INVALIDO']],['media:double double double','valido:boolean double double double','situacao:String double double']],
 ['Validação de datas','Calendário de matrículas','Leia dia, mês e ano positivo. Aplique a regra gregoriana de anos bissextos. Imprima trimestre e dia do ano, separados por espaço, ou INVALIDA. Calcule os dias de cada mês.',main(`int d = in.nextInt(), m = in.nextInt(), y = in.nextInt();
boolean leap = y % 4 == 0 && (y % 100 != 0 || y % 400 == 0);
int[] dias = {31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};
if (y < 1 || m < 1 || m > 12 || d < 1 || d > dias[m-1]) {
    System.out.println("INVALIDA");
    return;
}
// Some somente os meses completos anteriores.
for (int i = 0; i < m - 1; i++) d += dias[i];
System.out.println((1 + (m-1)/3) + " " + d);`),[['29 2 2024','1 60'],['29 2 1900','INVALIDA'],['31 12 2000','4 366']]],
 ['Calculadora interativa','Terminal de operações','Exiba o menu em uma linha exatamente como no exemplo. Leia opções 1 soma, 2 subtração, 3 multiplicação, 4 divisão, 5 potência e 6 resto, cada uma com dois números reais. A opção 0 encerra. Imprima cada resultado com duas casas, ou ERRO em divisão/resto por zero e em opção desconhecida. Use métodos separados para as seis operações.',wrap(`static double soma(double a,double b) { return a+b; }
static double sub(double a,double b) { return a-b; }
static double mul(double a,double b) { return a*b; }
static double div(double a,double b) { return a/b; }
static double pot(double a,double b) { return Math.pow(a,b); }
static double resto(double a,double b) { return a%b; }`,`System.out.println("1 Soma | 2 Subtracao | 3 Multiplicacao | 4 Divisao | 5 Potencia | 6 Resto | 0 Sair");
while (in.hasNextInt()) {
    int op = in.nextInt();
    if (op == 0) break;
    if (op < 1 || op > 6) { System.out.println("ERRO"); continue; }
    double a = in.nextDouble(), b = in.nextDouble();
    if ((op == 4 || op == 6) && b == 0) { System.out.println("ERRO"); continue; }
    double r = switch(op) {
        case 1 -> soma(a,b); case 2 -> sub(a,b); case 3 -> mul(a,b);
        case 4 -> div(a,b); case 5 -> pot(a,b); default -> resto(a,b);
    };
    ${format}r);
}`),[['1 2 3\n4 4 0\n0','5.00\nERRO'],['5 3 2\n6 7 3\n0','9.00\n1.00'],['2 3 7\n3 2 8\n4 9 2\n0','-4.00\n16.00\n4.50']].map(([i,o])=>[i,'1 Soma | 2 Subtracao | 3 Multiplicacao | 4 Divisao | 5 Potencia | 6 Resto | 0 Sair\n'+o]),['soma','sub','mul','div','pot','resto'].map(n=>n+':double double double')],
 ['Estatísticas numéricas','Leituras de sensores','Leia inteiros até zero, que não entra nas estatísticas. Imprima soma, média com duas casas, maior, menor, positivos, negativos, pares, ímpares e múltiplos de três, nessa ordem. Sem amostras, imprima VAZIO.',main(`long soma = 0;
int n = 0, maior = Integer.MIN_VALUE, menor = Integer.MAX_VALUE;
int positivos = 0, pares = 0, multiplos = 0;
for (int x = in.nextInt(); x != 0; x = in.nextInt()) {
    n++; soma += x;
    maior = Math.max(maior,x); menor = Math.min(menor,x);
    if (x > 0) positivos++;
    if (x % 2 == 0) pares++;
    if (x % 3 == 0) multiplos++;
}
if (n == 0) System.out.println("VAZIO");
else System.out.printf(Locale.ROOT,"%d %.2f %d %d %d %d %d %d %d%n",
    soma,(double)soma/n,maior,menor,positivos,n-positivos,pares,n-pares,multiplos);`),[['1 -2 3 0','2 0.67 3 -2 2 1 1 2 1'],['0','VAZIO'],['-6 -3 -2 0','-11 -3.67 -2 -6 0 3 2 1 2']]],
 ['Bilheteria por idade','Eventos comunitários','Leia idade inteira e valor cheio positivo em centavos. Menores de 12 e pessoas a partir de 60 pagam metade, arredondada para baixo. Para idade negativa, imprima INVALIDA.',main(`int idade = in.nextInt(), preco = in.nextInt();
if (idade < 0) System.out.println("INVALIDA");
else System.out.println(idade < 12 || idade >= 60 ? preco/2 : preco);`),[['12 1501','1501'],['60 1501','750'],['-1 1500','INVALIDA']]],
 ['Consumo de água','Concessionária municipal','Leia o consumo inteiro em litros. Os primeiros 100 custam 2 centavos por litro, os 100 seguintes custam 3 e os restantes custam 5. Imprima o total em centavos ou INVALIDO se o consumo for negativo.',main(`int litros = in.nextInt();
if (litros < 0) { System.out.println("INVALIDO"); return; }
long total = 2L*Math.min(litros,100)
    + 3L*Math.max(0,Math.min(litros-100,100))
    + 5L*Math.max(0,litros-200);
System.out.println(total);`),[['210','550'],['100','200'],['170','410']]],
 ['Contagem de caixas','Central de expedição','Leia uma quantidade não negativa e uma capacidade positiva. Imprima o número mínimo de caixas e os espaços vazios da última caixa. Para zero produtos, imprima 0 0.',main(`long n = in.nextInt(), capacidade = in.nextInt();
long caixas = (n + capacidade - 1) / capacidade;
System.out.println(caixas + " " + (caixas*capacidade-n));`),[['15 4','4 1'],['0 4','0 0'],['12 4','3 0']]],
 ['Número primo','Classificação numérica','Leia um inteiro. Imprima PRIMO ou COMPOSTO, usando COMPOSTO também para números inferiores a 2. Teste divisores só até a raiz quadrada.',main(`int n = in.nextInt();
boolean primo = n >= 2;
for (int d = 2; primo && d <= n/d; d++) {
    if (n % d == 0) primo = false;
}
System.out.println(primo ? "PRIMO" : "COMPOSTO");`),[['49','COMPOSTO'],['2','PRIMO'],['97','PRIMO']]],
 ['Tabuada por intervalo','Material de reforço','Leia base, início e fim, com início ≤ fim. Imprima os produtos em ordem, separados por um espaço.',main(`int base = in.nextInt(), inicio = in.nextInt(), fim = in.nextInt();
StringJoiner saida = new StringJoiner(" ");
for (long i = inicio; i <= fim; i++) saida.add(Long.toString(base*i));
System.out.println(saida);`),[['7 2 4','14 21 28'],['4 -1 1','-4 0 4'],['3 5 5','15']]],
 ['Saldo acumulado','Controle de caixa','Leia o saldo inicial e a quantidade de movimentações, seguidos dos valores inteiros de cada movimento. Imprima o saldo final e o menor saldo observado, incluindo o inicial.',main(`long saldo = in.nextInt(), menor = saldo;
int n = in.nextInt();
while (n-- > 0) {
    saldo += in.nextInt();
    menor = Math.min(menor,saldo);
}
System.out.println(saldo + " " + menor);`),[['10 3 -20 5 8','3 -10'],['99 0','99 99'],['8 2 9 3','20 8']]],
 ['Analisador de textos','Revisão editorial','Leia uma linha ASCII. Na primeira linha, imprima: tamanho, letras, vogais, consoantes, dígitos, espaços, palavras, maior palavra (a primeira em caso de empate, ou -) e SIM/NAO para palíndromo alfanumérico sem distinção de caixa. Palavras são tokens separados por espaços. Na segunda linha, imprima frequências em ordem ASCII no formato código:quantidade; conte inclusive espaços.',main(`String s = in.nextLine();
int letras = 0, vogais = 0, digitos = 0, espacos = 0;
StringBuilder limpa = new StringBuilder();
Map<Character,Integer> frequencias = new TreeMap<>();
for (char c : s.toCharArray()) {
    frequencias.merge(c,1,Integer::sum);
    char low = Character.toLowerCase(c);
    if (Character.isLetter(c)) {
        letras++;
        if ("aeiou".indexOf(low) >= 0) vogais++;
    }
    if (Character.isDigit(c)) digitos++;
    if (c == ' ') espacos++;
    if (Character.isLetterOrDigit(c)) limpa.append(low);
}
String[] palavras = s.isBlank() ? new String[0] : s.trim().split(" +");
String maior = "";
for (String p : palavras) if (p.length() > maior.length()) maior = p;
boolean pal = limpa.toString().contentEquals(limpa.reverse());
System.out.printf("%d %d %d %d %d %d %d %s %s%n",s.length(),letras,vogais,
    letras-vogais,digitos,espacos,palavras.length,maior.isEmpty()?"-":maior,pal?"SIM":"NAO");
StringJoiner linha = new StringJoiner(" ");
frequencias.forEach((c,n) -> linha.add((int)c + ":" + n));
System.out.println(linha);`),[['A1 a','4 2 2 0 1 1 2 A1 SIM\n32:1 49:1 65:1 97:1'],['Oi','2 2 2 0 0 0 1 Oi NAO\n79:1 105:1'],['\n','0 0 0 0 0 0 0 - SIM']]],
 ['Ranking de competições','Prova de atletismo','Leia n ≥ 1 seguido de n pares nome-sem-espaço tempo. Use vetores paralelos e ordenação manual estável. Imprima os nomes em ordem crescente de tempo, a média, a mediana e o desvio padrão populacional com duas casas, e por fim os nomes do mais rápido e do mais lento na ordem do ranking.',main(`int n = in.nextInt();
String[] nomes = new String[n];
double[] tempos = new double[n];
double soma = 0;
for (int i = 0; i < n; i++) {
    nomes[i] = in.next(); tempos[i] = in.nextDouble(); soma += tempos[i];
}
for (int i = 1; i < n; i++) {
    String nome = nomes[i]; double tempo = tempos[i]; int j = i;
    while (j > 0 && tempos[j-1] > tempo) {
        tempos[j] = tempos[j-1]; nomes[j] = nomes[j-1]; j--;
    }
    tempos[j] = tempo; nomes[j] = nome;
}
double media = soma/n, var = 0;
for (double tempo : tempos) var += Math.pow(tempo-media,2);
double mediana = (tempos[(n-1)/2] + tempos[n/2])/2;
System.out.println(String.join(" ",nomes));
System.out.printf(Locale.ROOT,"%.2f %.2f %.2f%n",media,mediana,Math.sqrt(var/n));
System.out.println(nomes[0] + " " + nomes[n-1]);`),[['3 Ana 9 Bia 7 Leo 8','Bia Leo Ana\n8.00 8.00 0.82\nBia Ana'],['2 B 10 A 10','B A\n10.00 10.00 0.00\nB A'],['1 Caio 5','Caio\n5.00 5.00 0.00\nCaio Caio']]],
 ['Pares com soma desejada','Conferência de lançamentos','Leia n, n inteiros e o alvo. Imprima todos os pares de índices zero-based i j, um por linha, com i < j e soma igual ao alvo. Mantenha a ordem crescente de i e j. Sem pares, imprima NENHUM.',main(`int[] a = new int[in.nextInt()];
for (int i = 0; i < a.length; i++) a[i] = in.nextInt();
int alvo = in.nextInt();
boolean achou = false;
for (int i = 0; i < a.length; i++) {
    for (int j = i+1; j < a.length; j++) {
        if ((long)a[i]+a[j] == alvo) { System.out.println(i+" "+j); achou = true; }
    }
}
if (!achou) System.out.println("NENHUM");`),[['4 2 3 2 3 5','0 1\n0 3\n1 2\n2 3'],['2 1 2 4','NENHUM'],['3 0 0 0 0','0 1\n0 2\n1 2']]],
 ['Lista de compras','Compras domésticas','Leia os comandos A nome quantidade preço-centavos, M nome quantidade preço-centavos, R nome, P nome e T até F. Cadastre nomes únicos em ArrayList. A/M/R imprimem OK ou ERRO. P imprime o subtotal ou AUSENTE, T imprime o total em centavos. Quantidade e preço não podem ser negativos.',main(`record Item(String nome,int qtd,int preco) {
    long subtotal() { return (long)qtd*preco; }
}
ArrayList<Item> itens = new ArrayList<>();
for (String op = in.next(); !op.equals("F"); op = in.next()) {
    if (op.equals("T")) {
        long total = 0;
        for (Item item : itens) total += item.subtotal();
        System.out.println(total); continue;
    }
    String nome = in.next();
    int idx = -1;
    for (int i = 0; i < itens.size(); i++) if (itens.get(i).nome().equals(nome)) {
        idx = i; break;
    }
    if (op.equals("P")) System.out.println(idx < 0 ? "AUSENTE" : itens.get(idx).subtotal());
    else if (op.equals("R")) {
        if (idx >= 0) itens.remove(idx);
        System.out.println(idx < 0 ? "ERRO" : "OK");
    } else {
        int qtd = in.nextInt(), preco = in.nextInt();
        boolean valido = qtd >= 0 && preco >= 0 && (op.equals("A") ? idx < 0 : idx >= 0);
        if (valido) {
            Item item = new Item(nome,qtd,preco);
            if (idx < 0) itens.add(item); else itens.set(idx,item);
        }
        System.out.println(valido ? "OK" : "ERRO");
    }
}`),[['A leite 2 600 P leite M leite 1 600 T F','OK\n1200\nOK\n600'],['R pao T F','ERRO\n0'],['A a 1 100 A a 2 100 R a P a F','OK\nERRO\nOK\nAUSENTE']]],
 ['Reservas de cinema','Bilheteria de cinema','Leia linhas e colunas positivas. Use matriz de assentos inicialmente livres. Leia R linha coluna para reservar, C para cancelar (ambos zero-based), P para imprimir percentual com duas casas e B n para buscar a primeira sequência de n livres na mesma linha. R/C imprimem OK ou ERRO, B imprime início ou NENHUM. F encerra.',main(`int l = in.nextInt(), c = in.nextInt(), ocupados = 0;
boolean[][] sala = new boolean[l][c];
for (String op = in.next(); !op.equals("F"); op = in.next()) {
    if (op.equals("P")) { ${format}100.0*ocupados/(l*c)); continue; }
    if (op.equals("B")) {
        int n = in.nextInt();
        String lugar = "NENHUM";
        busca: for (int i = 0; i < l; i++) {
            int livres = 0;
            for (int j = 0; j < c; j++) {
                livres = sala[i][j] ? 0 : livres+1;
                if (livres == n) { lugar = i+" "+(j-n+1); break busca; }
            }
        }
        System.out.println(lugar); continue;
    }
    int i = in.nextInt(), j = in.nextInt();
    boolean reserva = op.equals("R");
    if (i < 0 || i >= l || j < 0 || j >= c || sala[i][j] == reserva) {
        System.out.println("ERRO"); continue;
    }
    sala[i][j] = reserva; ocupados += reserva ? 1 : -1;
    System.out.println("OK");
}`),[['2 3 R 0 1 P B 2 F','OK\n16.67\n1 0'],['1 1 R 0 0 C 0 0 B 1 F','OK\nOK\n0 0'],['1 2 R -1 0 B 3 F','ERRO\nNENHUM']]],
 ['Caça-palavras','Jogo de vocabulário','Leia linhas, colunas, uma palavra por linha da grade e a palavra-alvo. Busque nas oito direções. Imprima linha e coluna iniciais e finais (zero-based), ou NENHUM. Priorize a primeira posição inicial em ordem de leitura e, em empate, o menor par final.',main(`int l = in.nextInt(), c = in.nextInt();
char[][] matriz = new char[l][];
for (int i = 0; i < l; i++) matriz[i] = in.next().toCharArray();
String alvo = in.next();
for (int i = 0; i < l; i++) for (int j = 0; j < c; j++) {
    for (int di = -1; di <= 1; di++) for (int dj = -1; dj <= 1; dj++) {
        if (di == 0 && dj == 0) continue;
        int f = alvo.length()-1, x = i+f*di, y = j+f*dj;
        if (x < 0 || x >= l || y < 0 || y >= c) continue;
        int k = 0;
        while (k <= f && matriz[i+k*di][j+k*dj] == alvo.charAt(k)) k++;
        if (k > f) { System.out.printf("%d %d %d %d%n",i,j,x,y); return; }
    }
}
System.out.println("NENHUM");`),[['3 3 ABC DEF GHI AEI','0 0 2 2'],['2 3 ABC DEF FED','1 2 1 0'],['2 2 AB CD ACZ','NENHUM']]],
 ['Normalização de nomes','Cadastro de atendimento','Leia uma linha com um nome ASCII e espaços extras. Imprima as iniciais em maiúsculas separadas por pontos, sem ponto final. Para linha vazia ou só espaços, imprima VAZIO.',main(`String nome = in.nextLine().trim();
if (nome.isEmpty()) { System.out.println("VAZIO"); return; }
StringJoiner iniciais = new StringJoiner(".");
for (String p : nome.split(" +")) iniciais.add(""+Character.toUpperCase(p.charAt(0)));
System.out.println(iniciais);`),[['  ana maria  costa ','A.M.C'],['   ','VAZIO'],['jOSe','J']]],
 ['Busca no catálogo','Almoxarifado','Leia n, n códigos inteiros ordenados sem repetição e um alvo. Escreva um método static int buscar(int[] codigos, int alvo) que faça busca binária. Imprima o índice zero-based ou -1.',wrap(`static int buscar(int[] codigos, int alvo) {
    int inicio = 0, fim = codigos.length-1;
    while (inicio <= fim) {
        int meio = inicio + (fim-inicio)/2;
        if (codigos[meio] == alvo) return meio;
        if (codigos[meio] < alvo) inicio = meio+1; else fim = meio-1;
    }
    return -1;
}`,`int[] codigos = new int[in.nextInt()];
for (int i = 0; i < codigos.length; i++) codigos[i] = in.nextInt();
System.out.println(buscar(codigos,in.nextInt()));`),[['5 1 2 4 8 16 8','3'],['0 5','-1'],['2 7 8 7','0']],['buscar:int int[] int']],
 ['Soma das diagonais','Conferência de tabela quadrada','Leia n, seguido de uma matriz quadrada n × n com inteiros em ordem de linha. Imprima as somas da diagonal principal e da secundária. O centro, quando existir, participa das duas.',main(`int n = in.nextInt();
int[][] matriz = new int[n][n];
for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) matriz[i][j] = in.nextInt();
long principal = 0, secundaria = 0;
for (int i = 0; i < n; i++) { principal += matriz[i][i]; secundaria += matriz[i][n-1-i]; }
System.out.println(principal + " " + secundaria);`),[['2 1 2 3 9','10 5'],['1 -8','-8 -8'],['3 1 0 7 0 3 0 1 0 5','9 11']]],
 ['Importação tolerante','Migração de cadastros','Leia tokens até FIM. Some apenas inteiros válidos e conte os tokens inválidos usando Integer.parseInt, try e catch. Imprima soma e total inválido em uma linha. Use finally para incrementar o total de registros visitados e imprima esse total na segunda linha.',main(`long soma = 0;
int invalidos = 0, lidos = 0;
while (in.hasNext()) {
    String token = in.next();
    if (token.equals("FIM")) break;
    try { soma += Integer.parseInt(token); }
    catch (NumberFormatException erro) { invalidos++; }
    finally { lidos++; }
}
System.out.println(soma + " " + invalidos);
System.out.println(lidos);`),[['1 NaN 3 FIM','4 1\n3'],['FIM','0 0\n0'],['2147483648 -5 2.5 FIM','-5 2\n3']]]
];

const typeRef = (type) => ({int:'int.class',double:'double.class',boolean:'boolean.class',String:'String.class','int[]':'int[].class'}[type] ?? type+'.class');
const checkMain = (methods=[]) => methods.map(spec => {
    const [name, signature] = spec.split(':');
    const [ret,...args] = signature.split(' ');
    return `metodo(Main.class,"${name}",${typeRef(ret)}, java.lang.reflect.Modifier.STATIC${args.map(arg=>', '+typeRef(arg)).join('')});`;
}).join('\n');
const structural = (code) => `public class JavaLabCheck {
    static void exigir(boolean ok, String motivo) {
        if (!ok) throw new AssertionError(motivo);
    }
    static void campo(Class<?> classe, String nome, Class<?> tipo) throws Exception {
        var campo = classe.getDeclaredField(nome);
        exigir(campo.getType() == tipo && java.lang.reflect.Modifier.isPrivate(campo.getModifiers())
            && !java.lang.reflect.Modifier.isStatic(campo.getModifiers()), classe.getSimpleName()+"."+nome+" deve ser privado, de instância e do tipo "+tipo.getSimpleName());
    }
    static void metodo(Class<?> classe, String nome, Class<?> tipo, int mods, Class<?>... args) throws Exception {
        var m = classe.getDeclaredMethod(nome,args);
        int estatica = java.lang.reflect.Modifier.STATIC;
        exigir(m.getReturnType() == tipo && (m.getModifiers() & mods) == mods
            && (m.getModifiers() & estatica) == (mods & estatica),
            "Confira o retorno ou o modificador de "+nome);
    }
    public static void main(String[] args) throws Exception {
        ${code}
        System.out.println("OK");
    }
}
`;

const level = ['Iniciante','Intermediário','Avançado','Nível de prova'];
const makeCase = (name,input,expected) => ({name,input,expected});
const challenges = procedural.map(([title,context,prompt,ref,cases,methods], index) => {
    const group = index < 10 ? 0 : 1;
    return {
        id: 'ex-'+(index+1), title, context, prompt, group, module: 1, difficulty: level[index < 4 || (index>=10 && index<16) ? 2 : index%3], minutes: index < 4 || (index>=10 && index<16) ? 30 : 15,
        concepts: group === 0 ? ['Condições','Laços','Métodos'] : ['Strings','Vetores','Métodos'],
        criteria: ['Respeitar as regras e o formato de saída do enunciado', ...(methods ? ['Declarar os métodos static com os nomes, parâmetros e retornos pedidos'] : []), 'Tratar os limites descritos no enunciado'],
        hints: ['Separe os dados de entrada, as regras e o formato da resposta.', 'Resolva o exemplo à mão e procure um valor de fronteira que altere o resultado.', methods ? 'Declare os métodos fora de main. Exemplo de assinatura: static int calcular(int valor).' : 'Use Scanner para os dados. Com valores reais, use Locale.ROOT para padronizar o separador decimal.'],
        solution: { 'Main.java': ref }, files: ['Main.java'], cases: cases.map(([input,expected],i)=>makeCase(i===0?'Exemplo do enunciado':'Cenário de validação '+i,input,expected)),
        harness: methods ? structural(checkMain(methods)) : undefined
    };
});

const modelRows = [
 ['Controle de estoque','Produto','estoque','repor',0,'adicionar','almoxarifado'],
 ['Créditos da biblioteca','CartaoLeitor','creditos','consumir',0,'retirar','biblioteca'],
 ['Pontuação escolar','Boletim','pontos','registrar',0,'adicionar','escola'],
 ['Leitos disponíveis','Ala','leitos','ocupar',0,'retirar','hospital'],
 ['Horas de trabalho','RegistroPonto','minutos','registrar',0,'adicionar','departamento pessoal'],
 ['Combustível na reserva','Veiculo','litros','abastecer',0,'adicionar','frota de veículos'],
 ['Reservas em restaurante','Sala','lugares','reservar',0,'retirar','restaurante'],
 ['Caixas no supermercado','Loja','caixas','abrir',0,'adicionar','supermercado'],
 ['Cadastro de inscrição','Inscricao','vagas','matricular',0,'retirar','secretaria escolar'],
 ['Carteira de pontos','Carteira','pontos','ganhar',0,'adicionar','programa de fidelidade'],
 ['Banco de horas','BancoHoras','horas','compensar',0,'retirar','equipe de projetos'],
 ['Saldo de ingressos','Bilheteria','ingressos','vender',0,'retirar','teatro municipal'],
 ['Produção diária','Producao','unidades','produzir',0,'adicionar','linha de montagem'],
 ['Capacidade de arquivo','Arquivo','espaco','alocar',0,'retirar','arquivo municipal'],
 ['Carga de bateria','Bateria','carga','recarregar',100,'adicionar','oficina de eletrônica']
];
const getter = (s) => 'get'+s[0].toUpperCase()+s.slice(1);
const exampleMain = (code) => `public class Main {
    public static void main(String[] args) {
${code.split('\n').map(line=>'        '+line).join('\n')}
    }
}
`;
const box = (name, fields, methods) => ({name,fields,methods});
const api = (clazz,method,type,...params) => `metodo(${clazz}.class,"${method}",${typeRef(type)},java.lang.reflect.Modifier.PUBLIC${params.map(p=>','+typeRef(p)).join('')});`;
const field = (clazz,name,type) => `campo(${clazz}.class,"${name}",${typeRef(type)});`;
const constructor = (clazz,...params) => `${clazz}.class.getConstructor(${params.map(typeRef).join(',')});`;
const classEx = ({title,context,prompt,solution,harness,hidden,diagram,group,concepts,index,example,logic}) => ({
    id:'ex-'+(challenges.length+1), title, context, prompt, group, module:group===4?3:2, difficulty:level[group===2?index<6?0:index<12?1:2:index<4&&title!=='Sistema de contas bancárias'?1:index<9&&title!=='Sistema de contas bancárias'?2:3], minutes:group===2?20:35,
    concepts, criteria:['Respeitar os tipos, construtores, assinaturas e visibilidades do enunciado', 'Manter as invariantes e preservar o estado em operações rejeitadas','Demonstrar o comportamento em Main.java'],
    hints:['Sublinhe os substantivos para identificar as classes e os verbos para descobrir os métodos.',logic,'Mantenha a validação antes de alterar o estado e use this.campo para atribuir parâmetros homônimos no construtor.'],
    solution, files:Object.keys(solution).sort((a,b)=>a==='Main.java'?-1:b==='Main.java'?1:a.localeCompare(b)),
    cases:[makeCase('Demonstração em Main','',example)], harness:structural(harness), hiddenHarness:structural(hidden||harness), diagram
});

modelRows.forEach(([title,clazz,attribute,method,limit,operation,context],index)=>{
    const add = operation==='adicionar';
    const get = getter(attribute);
    const high = limit || 1000000;
    const results = add ? [12,19] : [8,1];
    const solution = {
        'Main.java':exampleMain(`var item = new ${clazz}("A",10);
System.out.println(item.${method}(2));
System.out.println(item.${get}());`),
        [clazz+'.java']:`public class ${clazz} {
    private final String codigo;
    private int ${attribute};

    public ${clazz}() { this("SEM-CODIGO",0); }
    public ${clazz}(String codigo, int inicial) {
        if (inicial < 0 || inicial > ${high}) throw new IllegalArgumentException("Valor inicial");
        this.codigo = codigo;
        this.${attribute} = inicial;
    }
    public String getCodigo() { return codigo; }
    public int ${get}() { return ${attribute}; }
    public boolean ${method}(int valor) {
        // Valide antes de modificar o atributo.
        if (valor <= 0 || valor > ${add?`${high}-${attribute}`:attribute}) return false;
        ${attribute} ${add?'+=':'-='} valor;
        return true;
    }
}
`
    };
    const signature = [field(clazz,'codigo','String'),field(clazz,attribute,'int'),constructor(clazz),constructor(clazz,'String','int'),api(clazz,'getCodigo','String'),api(clazz,get,'int'),api(clazz,method,'boolean','int')].join('\n');
    const harness = `${signature}
        exigir(java.lang.reflect.Modifier.isFinal(${clazz}.class.getDeclaredField("codigo").getModifiers()),"O campo codigo deve ser final");
        var obj = new ${clazz}("X",10);
        exigir(obj.getCodigo().equals("X"),"O construtor deve preservar o código");
        exigir(obj.${method}(2) && obj.${get}()==${results[0]},"A operação deve atualizar o estado");
        exigir(!obj.${method}(0) && obj.${get}()==${results[0]},"Zero deve ser rejeitado");`;
    const hidden = `var obj = new ${clazz}("Z",10);
        exigir(new ${clazz}().${get}()==0 && new ${clazz}().getCodigo().equals("SEM-CODIGO"),"Valores padrão");
        exigir(obj.${method}(9) && obj.${get}()==${results[1]},"Teste com outro valor");
        exigir(!obj.${method}(-1) && !obj.${method}(1000001) && obj.${get}()==${results[1]},"Preservar estado em valores inválidos");
        try { new ${clazz}("Z",${high+1}); throw new AssertionError("Valide o construtor"); } catch (IllegalArgumentException esperado) {}`;
    challenges.push(classEx({title,context,group:2,index,concepts:['Encapsulamento','Construtores'],
        prompt:`Modele ${clazz} para ${context}. Declare atributos privados String codigo (imutável) e int ${attribute}. Implemente construtores públicos () e (String codigo, int inicial). O padrão usa "SEM-CODIGO" e 0. Um estado inicial fora de 0 a ${high} provoca IllegalArgumentException. Exponha getCodigo() e ${get}(). ${method}(int valor) retorna boolean e deve ${operation} a quantidade do estado. Rejeite valor ≤ 0 ou resultado fora do intervalo, preservando o estado. Em Main, instancie com "A", 10, aplique 2 e imprima o retorno e o estado em linhas separadas.`,
        solution,harness,hidden,example:'true\n'+results[0],logic:`Transforme em expressão o limite para ${operation} sem ultrapassar o estado permitido.`}));
});

const bankSolution = {
'Cliente.java':`import java.time.LocalDate;

public class Cliente {
    private String nome;
    private String documento;
    private LocalDate dataNascimento;

    public Cliente(String nome, String documento, LocalDate dataNascimento) {
        this.nome = nome;
        this.documento = documento;
        this.dataNascimento = dataNascimento;
    }
    public String getNome() { return nome; }
    public String getDocumento() { return documento; }
    public LocalDate getDataNascimento() { return dataNascimento; }
    public void setNome(String nome) { this.nome = nome; }
    public void setDocumento(String documento) { this.documento = documento; }
    public void setDataNascimento(LocalDate dataNascimento) { this.dataNascimento = dataNascimento; }
}`,
'Conta.java':`public class Conta {
    private final String numero;
    private long saldo;
    private final long limite;
    private final Cliente titular;

    public Conta(String numero, long saldo, long limite, Cliente titular) {
        if (saldo < 0 || limite < 0 || titular == null) throw new IllegalArgumentException();
        this.numero = numero;
        this.saldo = saldo;
        this.limite = limite;
        this.titular = titular;
    }
    public String getNumero() { return numero; }
    public long getSaldo() { return saldo; }
    public long getLimite() { return limite; }
    public Cliente getTitular() { return titular; }

    public boolean depositar(long valor) {
        if (valor <= 0 || saldo > Long.MAX_VALUE - valor) return false;
        saldo += valor;
        return true;
    }
    public boolean sacar(long valor) {
        if (valor <= 0 || saldo < valor - limite) return false;
        saldo -= valor;
        return true;
    }
    public boolean transferir(Conta destino, long valor) {
        // A transferência deve ser atômica. Valide os dois lados antes de alterar.
        if (destino == null || destino == this || valor <= 0 || saldo < valor - limite
                || destino.saldo > Long.MAX_VALUE - valor) return false;
        saldo -= valor;
        destino.saldo += valor;
        return true;
    }
    public String dados() { return numero + " " + titular.getNome() + " " + saldo; }
}`,
'Main.java':`import java.time.LocalDate;
import java.util.ArrayList;

`+exampleMain(`var contas = new ArrayList<Conta>();
String[] nomes = {"Ana","Bia","Caio"};
for (int i = 0; i < nomes.length; i++) {
    var cliente = new Cliente(nomes[i],"DOC"+(i+1),LocalDate.of(2000,1,1));
    contas.add(new Conta("C"+(i+1),1000,500,cliente));
}
for (Conta conta : contas) System.out.println(conta.dados());
contas.get(0).depositar(200);
contas.get(1).sacar(300);
contas.get(0).transferir(contas.get(2),400);
for (Conta conta : contas) System.out.println(conta.dados());`)};
const bankDiagram = {boxes:[
    box('Cliente',['- nome: String','- documento: String','- dataNascimento: LocalDate'],['+ Cliente(nome: String, documento: String, dataNascimento: LocalDate)','+ getNome(): String','+ getDocumento(): String','+ getDataNascimento(): LocalDate','+ setNome(nome: String): void','+ setDocumento(documento: String): void','+ setDataNascimento(data: LocalDate): void']),
    box('Conta',['- numero: String','- saldo: long','- limite: long','- titular: Cliente'],['+ Conta(numero: String, saldo: long, limite: long, titular: Cliente)','+ getNumero(): String','+ getSaldo(): long','+ getLimite(): long','+ getTitular(): Cliente','+ depositar(valor: long): boolean','+ sacar(valor: long): boolean','+ transferir(destino: Conta, valor: long): boolean','+ dados(): String'])], relation:'associação', from:'Conta', to:'Cliente', left:'0..*',right:'1'};
const bankHarness = `
${['nome','documento'].map(n=>field('Cliente',n,'String')).join('\n')}
${field('Cliente','dataNascimento','java.time.LocalDate')}
${field('Conta','numero','String')}
${field('Conta','saldo','long')}
${field('Conta','limite','long')}
${field('Conta','titular','Cliente')}
${constructor('Cliente','String','String','java.time.LocalDate')}
${constructor('Conta','String','long','long','Cliente')}
${[['Cliente','getNome','String'],['Cliente','getDocumento','String'],['Cliente','getDataNascimento','java.time.LocalDate'],['Cliente','setNome','void','String'],['Cliente','setDocumento','void','String'],['Cliente','setDataNascimento','void','java.time.LocalDate'],['Conta','getNumero','String'],['Conta','getSaldo','long'],['Conta','getLimite','long'],['Conta','getTitular','Cliente'],['Conta','depositar','boolean','long'],['Conta','sacar','boolean','long'],['Conta','transferir','boolean','Conta','long'],['Conta','dados','String']].map(row=>api(...row)).join('\n')}
var data = java.time.LocalDate.of(2000,1,1);
var cliente = new Cliente("A","X",data);
cliente.setNome("Ana");
cliente.setDocumento("Y");
cliente.setDataNascimento(data.plusDays(1));
exigir(cliente.getNome().equals("Ana") && cliente.getDocumento().equals("Y") && cliente.getDataNascimento().equals(data.plusDays(1)),"Acessores do cliente");
var a = new Conta("1",1000,500,cliente);
var b = new Conta("2",100,0,cliente);
exigir(a.getTitular()==cliente && a.getLimite()==500 && a.getNumero().equals("1"),"Associação e construtor");
exigir(a.depositar(100) && a.getSaldo()==1100,"Depósito válido");
exigir(a.sacar(1200) && a.getSaldo()==-100,"Saque com limite");
exigir(a.transferir(b,200) && a.getSaldo()==-300 && b.getSaldo()==300,"Transferência válida");`;
const bankHidden = `var c = new Cliente("A","X",java.time.LocalDate.of(2000,1,1));
var a = new Conta("1",1000,500,c);
var b = new Conta("2",100,0,c);
exigir(!a.depositar(-100) && !a.depositar(0) && a.getSaldo()==1000,"Rejeite depósitos não positivos");
exigir(!a.sacar(1501) && !a.sacar(-1) && a.getSaldo()==1000,"Rejeite saques inválidos");
exigir(!a.transferir(b,1501) && !a.transferir(b,0) && !a.transferir(null,1) && !a.transferir(a,1),"Rejeite transferências inválidas");
exigir(a.getSaldo()==1000 && b.getSaldo()==100,"Preservação dos saldos");
exigir(a.transferir(b,1500) && a.getSaldo()==-500 && b.getSaldo()==1600,"Fronteira exata do limite");
var cheio = new Conta("3",Long.MAX_VALUE,0,c);
exigir(!cheio.depositar(1),"Rejeite estouro de long no depósito");
exigir(!b.transferir(cheio,1) && b.getSaldo()==1600 && cheio.getSaldo()==Long.MAX_VALUE,"Preserve ambos os saldos caso a conta destino não possa receber");
try { new Conta("4",-1,0,c); throw new AssertionError("Saldo inicial negativo"); } catch (IllegalArgumentException esperado) {}
try { new Conta("4",0,-1,c); throw new AssertionError("Limite negativo"); } catch (IllegalArgumentException esperado) {}
try { new Conta("4",0,0,null); throw new AssertionError("Titular obrigatório"); } catch (IllegalArgumentException esperado) {}`;
challenges.push(classEx({title:'Sistema de contas bancárias',context:'Agência bancária',group:3,index:9,concepts:['Associação','Encapsulamento','ArrayList','UML'],
prompt:'Implemente as classes Cliente e Conta conforme o UML. Use valores monetários long em centavos. Rejeite saldo inicial ou limite negativos e titular nulo no construtor com IllegalArgumentException. Permita saque até saldo + limite. Rejeite valores não positivos, estouro de long, destino nulo e transferência para si. Operações inválidas retornam false e preservam os saldos. dados() retorna número, nome do titular e saldo separados por espaço. Em Main, cadastre Ana, Bia e Caio com contas C1, C2 e C3, saldo 1000 e limite 500, guarde em ArrayList e liste. Deposite 200 em C1, saque 300 de C2, transfira 400 de C1 a C3 e liste novamente.',
solution:bankSolution, harness:bankHarness, hidden:bankHidden, diagram:bankDiagram, example:'C1 Ana 1000\nC2 Bia 1000\nC3 Caio 1000\nC1 Ana 800\nC2 Bia 700\nC3 Caio 1400',logic:'Calcule se a origem pode pagar e se o destino pode receber. Só depois altere os dois saldos.'}));

const relationRows = [
 ['Empréstimo de exemplares','Emprestimo','Livro','livro','isbn','dias','prazo','Biblioteca'],
 ['Pedido de restaurante','Pedido','ItemMenu','item','nome','centavos','total','Restaurante'],
 ['Reserva de quarto','Reserva','Quarto','quarto','numero','diaria','valor','Hotel'],
 ['Chamado de manutenção','Chamado','Equipamento','equipamento','patrimonio','horas','duracao','Oficina'],
 ['Matrícula em curso','Matricula','Curso','curso','codigo','carga','horas','Escola'],
 ['Atendimento clínico','Consulta','Paciente','paciente','documento','sessao','numeroSessao','Hospital'],
 ['Rota da frota','Viagem','Motorista','motorista','registro','km','distancia','Transporte'],
 ['Linha de venda','LinhaVenda','ProdutoVenda','produto','codigo','quantidade','unidades','Supermercado'],
 ['Movimento de almoxarifado','Movimento','Material','material','etiqueta','pacotes','volume','Estoque']
];
relationRows.forEach(([title,owner,part,member,label,value,method,context],index)=>{
    const read = getter(member), readLabel=getter(label);
    const solution = {
        'Main.java':exampleMain(`var parte = new ${part}("A7");
var registro = new ${owner}(parte,12);
System.out.println(registro.identificacao());
System.out.println(registro.${method}());`),
        [part+'.java']:`public class ${part} {
    private final String ${label};
    public ${part}(String ${label}) { this.${label} = ${label}; }
    public String ${readLabel}() { return ${label}; }
}
`,
        [owner+'.java']:`public class ${owner} {
    private final ${part} ${member};
    private final int ${value};

    public ${owner}(${part} ${member}, int ${value}) {
        if (${member} == null || ${value} < 0) throw new IllegalArgumentException();
        this.${member} = ${member};
        this.${value} = ${value};
    }
    public ${part} ${read}() { return ${member}; }
    public int ${method}() { return ${value}; }
    // Consulte o objeto associado em vez de duplicar seu dado.
    public String identificacao() { return ${member}.${readLabel}(); }
}
`
    };
    const diagram={boxes:[box(owner,[`- ${member}: ${part}`,`- ${value}: int`],[`+ ${owner}(${member}: ${part}, ${value}: int)`,`+ ${read}(): ${part}`,`+ ${method}(): int`,'+ identificacao(): String']),box(part,[`- ${label}: String`],[`+ ${part}(${label}: String)`,`+ ${readLabel}(): String`])],relation:'associação',from:owner,to:part,left:'0..*',right:'1'};
    const harness=[field(part,label,'String'),field(owner,member,part),field(owner,value,'int'),constructor(part,'String'),constructor(owner,part,'int'),api(part,readLabel,'String'),api(owner,read,part),api(owner,method,'int'),api(owner,'identificacao','String'),
    `var parte = new ${part}("Z2");
    var obj = new ${owner}(parte,17);
    exigir(obj.${read}() == parte && obj.identificacao().equals("Z2") && obj.${method}() == 17,"Leia os dados a partir do objeto real associado");`].join('\n');
    const hidden=`var parte = new ${part}("OUTRO");
    exigir(new ${owner}(parte,0).identificacao().equals("OUTRO"),"Conferir dados diferentes");
    try { new ${owner}(parte,-1); throw new AssertionError("Quantidade negativa"); } catch (IllegalArgumentException esperado) {}
    try { new ${owner}(null,0); throw new AssertionError("Associação obrigatória"); } catch (IllegalArgumentException esperado) {}`;
    challenges.push(classEx({title,context,group:3,index,concepts:['Associação','UML','Construtores'],diagram,solution,harness,hidden,example:'A7\n12',
        prompt:`Implemente ${owner} e ${part} de acordo com o diagrama. ${owner} tem exatamente um objeto ${part}; um objeto ${part} pode aparecer em diversos registros. Retenha a mesma referência. O construtor de ${owner} lança IllegalArgumentException se o objeto associado for nulo ou ${value} for negativo. identificacao() consulta ${readLabel}() no objeto associado. ${method}() retorna ${value}. Em Main, crie a parte "A7" e o registro com valor 12. Imprima identificação e valor em linhas separadas.`,
        logic:`O atributo ${member} tem o tipo ${part}. Use o método público do objeto associado para consultar seu identificador.`}));
});

const inheritanceRows = [
 ['Remuneração de funcionários','Funcionario','Gerente','Analista','remuneracao',800,300,'Departamento pessoal'],
 ['Orçamento de veículos','Veiculo','Caminhao','Motocicleta','custo',450,120,'Frota'],
 ['Cobrança de hospedagem','Hospedagem','Suite','QuartoPadrao','diaria',250,100,'Hotel'],
 ['Custo de entrega','Entrega','EntregaExpressa','EntregaLocal','custo',200,40,'Logística'],
 ['Mensalidades da academia','Plano','PlanoCompleto','PlanoBasico','mensalidade',120,60,'Academia'],
 ['Ingresso com serviços','Ingresso','IngressoCamarote','IngressoPlateia','preco',500,90,'Teatro'],
 ['Tarifas bancárias','Tarifa','TarifaEmpresarial','TarifaPessoal','mensalidade',75,20,'Banco'],
 ['Produção de alimentos','Preparo','PreparoForno','PreparoFrio','minutos',25,8,'Restaurante'],
 ['Cálculo do seguro','Seguro','SeguroEmpresa','SeguroResidencial','premio',320,110,'Seguradora'],
 ['Cobrança de estacionamento','Estacionamento','VagaCoberta','VagaExterna','valor',7,3,'Estacionamento'],
 ['Reembolso em viagens','Despesa','DespesaAerea','DespesaTerrestre','reembolso',160,55,'Gestão de viagens'],
 ['Custo de matrículas','Matricula','MatriculaTecnica','MatriculaLivre','taxa',95,35,'Secretaria escolar'],
 ['Entrega de energia','Contrato','ContratoIndustrial','ContratoDomestico','fatura',200,65,'Energia'],
 ['Atendimento hospitalar','Atendimento','AtendimentoUrgente','AtendimentoRotina','custo',180,45,'Hospital'],
 ['Resgate de produtos','Beneficio','BeneficioPremium','BeneficioComum','pontos',400,140,'Supermercado']
];
inheritanceRows.forEach(([title,base,one,two,method,b1,b2,context],index)=>{
    const calculation = (value, bonus)=>index%3===0?value+bonus:index%3===1?value*bonus:Math.max(value,bonus);
    const expression = (value, bonus)=>index%3===0?`${value}+${bonus}`:index%3===1?`${value}*${bonus}`:`Math.max(${value},${bonus})`;
    const rule = (bonus)=>index%3===0?`base + ${bonus}`:index%3===1?`base × ${bonus}`:`o maior entre base e ${bonus}`;
    const subclass=(clazz,bonus)=>`public final class ${clazz} extends ${base} {
    public ${clazz}(String codigo, int base) { super(codigo,base); }

    @Override
    public int ${method}() { return ${expression('base',bonus)}; }
}
`;
    const solution={
        'Main.java':`import java.util.ArrayList;

`+exampleMain(`ArrayList<${base}> registros = new ArrayList<>();
registros.add(new ${one}("A",100));
registros.add(new ${two}("B",200));
// A chamada é decidida pelo objeto concreto.
for (${base} registro : registros) {
    System.out.println(registro.getCodigo()+" "+registro.${method}());
}`),
        [base+'.java']:`public abstract class ${base} {
    private final String codigo;
    protected final int base;

    protected ${base}(String codigo, int base) {
        if (base < 0) throw new IllegalArgumentException("Base negativa");
        this.codigo = codigo;
        this.base = base;
    }
    public final String getCodigo() { return codigo; }
    public abstract int ${method}();
}
`,
        [one+'.java']:subclass(one,b1),[two+'.java']:subclass(two,b2)
    };
    const diagram={boxes:[box(one,[],[`+ ${one}(codigo: String, base: int)`,`+ ${method}(): int`]),box(base,['- codigo: String {final}','# base: int {final}'],[`# ${base}(codigo: String, base: int)`,'+ getCodigo(): String {final}',`+ ${method}(): int {abstrato}`]),box(two,[],[`+ ${two}(codigo: String, base: int)`,`+ ${method}(): int`])],relation:'herança',from:one,to:base,other:two};
    const harness=`
    ${field(base,'codigo','String')}
    exigir(java.lang.reflect.Modifier.isFinal(${base}.class.getDeclaredField("codigo").getModifiers()),"codigo: String private final");
    var campoBase = ${base}.class.getDeclaredField("base");
    exigir(campoBase.getType()==int.class && java.lang.reflect.Modifier.isProtected(campoBase.getModifiers()) && java.lang.reflect.Modifier.isFinal(campoBase.getModifiers()),"base: int protected final");
    exigir(java.lang.reflect.Modifier.isProtected(${base}.class.getDeclaredConstructor(String.class,int.class).getModifiers()),"Construtor da classe base deve ser protected");
    exigir(java.lang.reflect.Modifier.isAbstract(${base}.class.getModifiers()),"A superclasse deve ser abstrata");
    metodo(${base}.class,"${method}",int.class,java.lang.reflect.Modifier.PUBLIC | java.lang.reflect.Modifier.ABSTRACT);
    metodo(${base}.class,"getCodigo",String.class,java.lang.reflect.Modifier.PUBLIC | java.lang.reflect.Modifier.FINAL);
    exigir(${one}.class.getSuperclass()==${base}.class && ${two}.class.getSuperclass()==${base}.class,"As classes concretas devem estender ${base}");
    exigir(java.lang.reflect.Modifier.isFinal(${one}.class.getModifiers()) && java.lang.reflect.Modifier.isFinal(${two}.class.getModifiers()),"As classes concretas devem ser final");
    ${constructor(one,'String','int')} ${constructor(two,'String','int')}
    ${api(one,method,'int')} ${api(two,method,'int')}
    ${base} a = new ${one}("X",42), b = new ${two}("Y",91);
    exigir(a.getCodigo().equals("X") && b.getCodigo().equals("Y"),"Use o construtor da superclasse");
    exigir(a.${method}()==${calculation(42,b1)} && b.${method}()==${calculation(91,b2)},"Verifique o cálculo polimórfico");`;
    const hidden=`
    ${base} a = new ${one}("A",0), b = new ${two}("B",1000);
    exigir(a.${method}()==${calculation(0,b1)} && b.${method}()==${calculation(1000,b2)},"Valide as fórmulas para outras bases");
    try { new ${two}("X",-1); throw new AssertionError("Base negativa"); } catch (IllegalArgumentException esperado) {}`;
    challenges.push(classEx({title,context,group:4,index,concepts:['Herança','Sobrescrita','Polimorfismo','Classes abstratas'],
        prompt:`Modele ${base} abstrata com String codigo private final e int base protected final. Seu construtor protected (String codigo, int base) rejeita base negativa com IllegalArgumentException. Crie getCodigo() público e final e int ${method}() público e abstrato. ${one} e ${two} são classes finais, com construtores públicos equivalentes que delegam via super. Sobrescreva ${method}() com @Override: ${one} usa ${rule(b1)} e ${two} usa ${rule(b2)}. Em Main, insira ${one}("A",100) e ${two}("B",200) em ArrayList<${base}>, percorra e imprima código e resultado separados por espaço.`,
        solution,harness,hidden,diagram:index<5?diagram:undefined,example:`A ${calculation(100,b1)}\nB ${calculation(200,b2)}`,logic:'A classe abstrata inicializa o estado comum. Cada subclasse fornece sua própria implementação do método.'}));
});

export const catalog = challenges;
export const byId = new Map(catalog.map(exercise=>[exercise.id,exercise]));
export const publicCatalog = catalog.map(({solution,harness,hiddenHarness,cases,...summary})=>({
    ...summary, example: {input:cases[0].input, expected:cases[0].expected},
    tests:[...cases.slice(0,1).map(c=>c.name),...(harness?['Estrutura e comportamento']:[])],
    hidden:cases.length-1+Number(Boolean(hiddenHarness))
}));
