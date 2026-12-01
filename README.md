# Pesquisa de encerramento · CCLi

Etapa formal do pedido de cancelamento. O aluno registra o encerramento, recebe um protocolo e responde uma pesquisa curta. A gestão acompanha tudo num painel com filtros, classificação e exportação para planilha.

- `/` formulário do aluno (5 etapas, cerca de 2 minutos) e comprovante com protocolo
- `/gestao/` painel da gestão, protegido por chave
- `netlify/functions/enviar.mts` recebe o formulário (público, com limite de envios por IP)
- `netlify/functions/api.mts` respostas, classificação da gestão e planilhas, tudo no Netlify Blobs (store `encerramento`)
- `public/logic.js` motivos, classificação do motivo provável, leitura das planilhas e cálculo de risco

Variável no Netlify (escopo Functions): `GESTAO_CHAVE`, a chave de acesso ao painel.

## Como o painel lê os dados

- Planilha de Gestão Geral (aba Alunos) e planilha de Frequência (abas Jan26, Fev26...) são enviadas pelo próprio painel e ficam guardadas para toda a equipe.
- A resposta é ligada ao aluno pelo nome (exato, primeiro + último nome, ou nomes parciais). Dá para vincular manualmente no detalhe da resposta.
- Risco no fechamento do mês anterior à saída: crítico (média 2m <40% ou último mês <30%), alto (média 2m 40–50% ou último mês <50%), moderado (média 2m 50–60% ou aluno novo <60%).
- Motivo provável: para quem declara tempo ou financeiro, a contraprova ("se isso estivesse resolvido, você continuaria?"), os fatores secundários e as notas indicam se há um motivo encoberto.

## Teste local

`npm install && npm run local` sobe o site em http://localhost:8899 com um Blobs em memória (chave `teste123`).
