# Deploy no IIS (Windows Server)

Este projeto pode ser publicado no IIS de duas formas:

1. Como site dedicado, por exemplo `https://servidor/mapdb/`
2. Como aplicacao dentro de um site IIS ja existente, por exemplo `https://servidor/intranet/mapdb/`

As duas opcoes funcionam sem dependencia de portal, login centralizado ou banco interno da aplicacao.

## Arquitetura recomendada

- Frontend React/Vite servido pelo IIS como arquivos estaticos
- Backend Node.js rodando como processo local no servidor, escutando em `127.0.0.1:3001`
- IIS fazendo reverse proxy de `/mapdb/api/*` para `http://127.0.0.1:3001/api/*`
- Conexoes salvas localmente em `backend/data/connections.json`

Isso evita expor a porta do Node externamente e elimina CORS porque navegador e API ficam no mesmo host/origem.

## Pre-requisitos no servidor

- Node.js LTS instalado
- IIS com os modulos:
  - URL Rewrite
  - Application Request Routing (ARR)
- Permissao de leitura/escrita para a pasta do projeto publicada
- Se houver Oracle:
  - Oracle Instant Client instalado no servidor
  - Ajustar o caminho em [backend/src/config/oracleDatabase.ts](backend/src/config/oracleDatabase.ts)

## 1. Build do projeto

No servidor ou em uma maquina de build:

```powershell
$env:VITE_APP_BASE_PATH = "/mapdb/"
npm install
npm run build
```

Se quiser publicar na raiz de um site dedicado, use:

```powershell
$env:VITE_APP_BASE_PATH = "/"
npm install
npm run build
```

O build do frontend sera gerado em `frontend/dist`.
O build do backend sera gerado em `backend/dist`.

## 2. Publicar o frontend no IIS

Copie o conteudo de `frontend/dist` para uma pasta do servidor, por exemplo:

```text
C:\inetpub\wwwroot\mapdb
```

O arquivo `web.config` ja segue junto no build do frontend e faz duas coisas:

- fallback de SPA para `index.html`
- proxy de `/api/*` para o backend Node local

## 3. Criar a aplicacao no IIS

No IIS Manager:

1. Abra o site IIS onde a aplicacao sera publicada
2. Clique em `Add Application`
3. Alias: `mapdb`
4. Physical path: a pasta onde voce copiou `frontend/dist`
5. Use um application pool sem .NET gerenciado, ou o pool padrao do site se ja for compativel

Resultado esperado:

```text
https://servidor/mapdb/
```

## 4. Rodar o backend Node.js

Entre na pasta publicada do backend e configure as variaveis necessarias.

Exemplo de publicacao:

```text
C:\apps\mapdb\backend
```

Copie para essa pasta:

- `backend/dist`
- `backend/package.json`
- `backend/data`
- `backend/node_modules` ou rode `npm install --omit=dev`

Exemplo de `.env` do backend:

```dotenv
PORT=3001
```

Se usar Oracle, garanta que o `libDir` do Instant Client esta correto no codigo ou adapte para variavel de ambiente antes de publicar.

Para iniciar manualmente:

```powershell
node .\dist\index.js
```

Para producao, rode o backend como servico Windows. Opcoes praticas:

- NSSM
- PM2 com startup no Windows
- WinSW

Exemplo com NSSM:

```powershell
nssm install MapDB-Backend
```

Parametros:

- Path: caminho do `node.exe`
- Startup directory: pasta `backend`
- Arguments: `dist/index.js`

## 5. Habilitar ARR Proxy

No IIS Manager:

1. Clique no servidor raiz
2. Abra `Application Request Routing Cache`
3. Clique em `Server Proxy Settings`
4. Marque `Enable proxy`
5. Aplique

Sem isso o reverse proxy do `web.config` nao funciona.

## 6. Teste de validacao

Teste na ordem:

1. `http://127.0.0.1:3001/api/connections`
2. `https://servidor/mapdb/`
3. No navegador, abra DevTools e confirme que as chamadas vao para `/mapdb/api/...`

## Estrutura sugerida no servidor

```text
C:\inetpub\wwwroot\mapdb             -> frontend estatico no IIS
C:\apps\mapdb\backend                 -> processo Node.js
```

## Observacoes importantes

- O frontend agora calcula a API automaticamente a partir da subrota publicada. Se a app estiver em `/mapdb/`, a API sera chamada em `/mapdb/api`.
- Se voce preferir apontar para outra API, defina `VITE_API_BASE_PATH` no momento do build.
- O backend grava/consome `backend/data/connections.json`; verifique permissao de escrita para a conta do servico.
- A aplicacao nao depende de login do portal nem de banco proprio para cadastro de usuarios.
- O Oracle esta com caminho fixo em codigo hoje. Em Windows Server isso costuma ser o primeiro ponto de falha se o Instant Client nao estiver exatamente nesse diretorio.

## Exemplo de build com API explicita

```powershell
$env:VITE_APP_BASE_PATH = "/mapdb/"
$env:VITE_API_BASE_PATH = "/mapdb/api"
npm run build
```

## Alternativa menos recomendada

Rodar frontend e backend ambos atras de iisnode. Funciona, mas aumenta o acoplamento com IIS e costuma ser mais trabalhoso de manter do que:

- IIS para estatico e proxy
- Node puro como servico

Essa combinacao costuma ser a mais estavel em Windows Server.