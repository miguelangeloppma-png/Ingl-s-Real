# Continuidade do projeto em outra conversa do ChatGPT

## Como começar

1. Baixe o ZIP e envie-o na nova conversa.
2. Cole o prompt abaixo.
3. Peça primeiro uma auditoria do pacote e só depois autorize alterações.
4. Sempre peça um novo ZIP completo após cada versão importante.

## Prompt pronto para copiar

```text
Quero continuar o desenvolvimento do app Inglês Real usando o arquivo ZIP anexado como fonte oficial do projeto.

Antes de alterar qualquer arquivo:
1. extraia e leia todo o projeto relevante;
2. confirme a arquitetura, as telas e as funcionalidades existentes;
3. valide os 30 volumes e as 3.000 palavras, preservando a ordem e os IDs;
4. execute o build atual para estabelecer uma base funcional;
5. informe exatamente o que será alterado.

Regras obrigatórias:
- preserve todas as 3.000 palavras e os dados existentes;
- preserve o progresso salvo no localStorage e a compatibilidade dos backups;
- não substitua o app por uma demonstração ou por dados fictícios;
- mantenha a experiência responsiva para celular e computador;
- mantenha o método de 10 palavras novas por dia;
- mantenha as explicações pedagógicas, frases próprias, revisão por voz, biblioteca e progresso;
- não publique nem substitua a versão pública sem minha autorização;
- após implementar, valide o build e entregue um novo ZIP completo.

Melhoria de velocidade do áudio já implementada:
O controle global inicia em “Natural” e cada toque circula em Natural → 0,25× → 0,50× → 0,75× → Natural. A escolha é persistida localmente e vale para palavra, exemplo, frase própria, cenário e para as falas em inglês da revisão guiada. Os prompts em português da revisão guiada permanecem em velocidade natural.

Não comece recriando o projeto. Trabalhe sobre os arquivos anexados.
```

## Decisões do Inglês Real que devem ser preservadas

- aluno: Miguel;
- nível inicial: iniciante;
- variante: inglês americano cotidiano;
- ordem oficial: lista de 3.000 palavras;
- ritmo: 10 palavras novas por dia;
- preparação escrita à noite;
- revisão por voz no deslocamento seguinte;
- três contextos de exemplo: casa/rotina, trabalho e vida social;
- explicação da lógica da frase, não apenas tradução;
- revisões espaçadas em 1, 3, 7, 14 e 30 dias;
- funcionamento em celular e computador;
- progresso local com exportação e importação de backup.

## Cuidados técnicos

- não mude a chave `ingles-real-progress-v1` sem criar migração dos dados;
- não renumere palavras;
- não apague `.openai/hosting.json` ao continuar no ChatGPT Sites;
- não inclua `node_modules` em novos ZIPs;
- a voz é gerada pelo navegador; diferenças de voz entre Android, Windows e outros aparelhos são esperadas;
- após mudanças em dados, valide 3.000 IDs únicos no intervalo 1–3000;
- após mudanças de código, execute `npm run build`.

