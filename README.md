# Jogo ou Passo?

App independente que decide, todo dia, se vale jogar ou passar nas Loterias CAIXA, dentro dos limites de gasto do usuário. A aposta é feita só nos canais oficiais da CAIXA.

## Instalar no celular

- **Android (Chrome):** abra https://wsqm1990-collab.github.io/jogo-ou-passo/ e toque em **Instalar app** (ou menu ⋮ → *Adicionar à tela inicial*).
- **iPad/iPhone (Safari):** abra o mesmo endereço, toque em **Compartilhar** → *Adicionar à Tela de Início*.

O app abre sem internet e se atualiza sozinho quando sai uma versão nova. Os dados pessoais (limites, apostas) ficam no próprio aparelho; para levar a outro aparelho, use *Ajustes → Copiar backup*.

## Etapa atual: conexão com a CAIXA

Antes de ligar o app aos dados reais, o robô prova que consegue ler a fonte oficial (bíblia do app, págs. 5 e 14):

- busca o último resultado da Mega-Sena, da Lotofácil e da Quina no serviço de resultados da CAIXA;
- valida modalidade, número do concurso, data e dezenas; uma resposta HTML, vazia ou de outra loteria reprova o teste;
- busca um concurso antigo e confere a Mega-Sena 2500 (05 16 25 32 39 55, em 13/07/2022);
- sonda o arquivo em lote ("Download de Resultados");
- guarda a resposta original com data da coleta e hash SHA-256.

A página publicada mostra o resultado do teste e tem um botão para testar a leitura direto do celular.

## Como funciona

| Parte | Onde fica | O que faz |
| --- | --- | --- |
| Robô de dados | `coleta/coletar.mjs` | Node 20+, sem dependências. Lê, valida e grava JSON. |
| Agendamento | `.github/workflows/dados.yml` | Roda a cada 15 min na janela dos sorteios (19h–23h de Brasília) e a cada 3 h no resto do dia. Também roda a cada mudança e pelo botão *Run workflow*. |
| App | `site/index.html` | O app instalável (PWA): tutorial, decisão do dia, ciência, histórico e ajustes. Funciona sem internet. |
| Página de conexão | `site/conexao.html` | Mostra o último teste do robô e testa a leitura direto do celular. |

### Arquivos gerados (branch `gh-pages`, pasta `dados/`)

- `teste-conexao.json`: prova de integração (horário, HTTP, formato, concurso, dezenas, conferência).
- `estado.json`: último resultado e próximo concurso de cada loteria. Se uma coleta falhar, fica a última versão válida, com a data dela.
- `historico-<loteria>.json`: resultados acumulados, um por concurso.
- `bruto/<loteria>-ultimo.json`: resposta original da CAIXA, para diagnóstico.

## Rodar localmente

```sh
node coleta/coletar.mjs saida
```

## Fontes

- Serviço de resultados: `https://servicebus2.caixa.gov.br/portaldeloterias/api` (endereço não documentado oficialmente; formato e disponibilidade são verificados a cada coleta).
- Regras, preços e calendário: https://loterias.caixa.gov.br/Paginas/regras-sorteios.aspx
