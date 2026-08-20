# Inglês Real — código-fonte completo

Este pacote contém o código-fonte recuperado da versão publicada do app **Inglês Real**, criada para Miguel. Ele foi preparado para continuar o desenvolvimento em outra conversa do ChatGPT ou em um ambiente local.

## O que está incluído

- interface completa e responsiva em React/TypeScript;
- estilos em `app/globals.css`;
- lógica de estudo de 10 palavras por lote;
- explicações pedagógicas e exercícios de frase própria;
- revisão guiada por voz e cenário contextual;
- calendário de revisões de 1, 3, 7, 14 e 30 dias;
- biblioteca pesquisável;
- progresso salvo no aparelho, com exportação e importação de backup;
- 30 arquivos JSON com 100 registros cada, totalizando 3.000 palavras;
- arquivos de configuração, build, testes e publicação do projeto.

## Áudio

O app não depende de arquivos MP3 ou WAV. A pronúncia e a revisão por voz são geradas pelo navegador com a API `SpeechSynthesis` (`SpeechSynthesisUtterance`), usando as vozes disponíveis no celular ou computador. Por isso, toda a lógica de áudio está em `app/page.tsx` e já faz parte deste pacote.

## Requisitos

- Node.js 22.13 ou superior;
- npm;
- Linux ou WSL recomendado para usar os scripts originais de build do projeto.

## Rodar no computador

Abra um terminal dentro da pasta do projeto e execute:

```bash
npm ci
npm run dev
```

Depois, abra o endereço mostrado pelo terminal. Normalmente será `http://localhost:5173`.

## Gerar a versão de produção

```bash
npm run build
```

O build validado é gerado em `dist/`.

## Estrutura principal

```text
app/
  page.tsx             Interface, estado, estudo, revisão, voz e progresso
  globals.css          Todos os estilos e responsividade
  layout.tsx           Metadados e estrutura geral da página
public/
  data/
    manifest.json      Índice dos 30 volumes
    volume-01.json     Palavras 1–100
    ...
    volume-30.json     Palavras 2901–3000
scripts/               Instalação, build e validação
tests/                 Teste do HTML renderizado
.openai/hosting.json   Identidade/configuração do projeto no ChatGPT Sites
package.json           Dependências e comandos
```

## Onde alterar cada parte

- interface e funcionalidades: `app/page.tsx`;
- cores, tamanhos e adaptação ao celular: `app/globals.css`;
- nome e descrição exibidos pelo navegador: `app/layout.tsx`;
- palavras, traduções, pronúncias e exemplos: `public/data/volume-XX.json`;
- dependências e comandos: `package.json`.

## Progresso do usuário

O progresso é salvo no `localStorage` do navegador com a chave `ingles-real-progress-v1`. Ele não está dentro deste ZIP porque é um dado criado no aparelho de cada usuário. Para transferi-lo, use no app:

1. **Progresso → Exportar backup** no aparelho atual;
2. **Progresso → Importar backup** no novo aparelho.

## Publicar

O projeto foi estruturado para ChatGPT Sites/Cloudflare. Em outra conversa do ChatGPT, envie este ZIP e peça para o agente abrir o projeto existente ou criar uma cópia publicável. Se preferir outra hospedagem, o código pode ser adaptado, mas os arquivos de build atuais devem ser preservados até a nova publicação funcionar.

## Validação feita antes deste pacote

- build de produção concluído com sucesso;
- 30 volumes encontrados;
- 3.000 palavras encontradas;
- IDs únicos de 1 a 3.000, sem lacunas ou duplicações.

## Controle de velocidade do áudio

Implementado nesta versão. Há um controle global no topo do app que circula a cada toque em `Natural → 0,25× → 0,50× → 0,75× → Natural`. A velocidade escolhida é salva no aparelho e é aplicada à pronúncia de palavras, exemplos, frases próprias, cenários e às falas em inglês da revisão guiada. Os prompts em português da revisão guiada permanecem em velocidade natural para não prejudicar a condução da sessão.

