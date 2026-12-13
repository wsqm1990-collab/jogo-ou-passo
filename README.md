# Jogo ou Passo?

App independente que decide, todo dia, se vale jogar ou passar nas Loterias CAIXA (Lotofácil, Quina e Mega-Sena), dentro dos limites de gasto do usuário. A aposta é feita só nos canais oficiais da CAIXA. O app não tem ligação com a CAIXA.

## Instalar no celular

- **Android:** abra no celular https://github.com/wsqm1990-collab/jogo-ou-passo/releases/latest/download/JogoOuPasso.apk e abra o arquivo baixado. Na primeira vez, o Android pede para permitir instalações pelo Chrome. O APK só abre o site do app, então ele se atualiza sozinho; não é preciso baixar de novo.
- **iPad/iPhone (Safari):** abra https://wsqm1990-collab.github.io/jogo-ou-passo/, toque em **Compartilhar** → *Adicionar à Tela de Início*.

O app abre sem internet depois da primeira vez e se atualiza sozinho quando sai uma versão nova. Os dados pessoais (limites, apostas) ficam no próprio aparelho; para levar a outro aparelho, use *Ajustes → Copiar backup*.

## De onde vêm os resultados

A CAIXA recusa consultas automáticas vindas dos servidores do GitHub, então o robô lê fontes abertas que copiam os resultados oficiais e confere uma com a outra:

| Fonte | Uso |
| --- | --- |
| [ValorFinal](https://valorfinal.com.br) (licença CC BY 4.0) | histórico completo |
| [loterias.json](https://github.com/eitchtee/loterias.json) | segunda conferência do histórico |
| [API Loterias CAIXA](https://github.com/guto-alves/loterias-api) | último resultado, premiação por faixa e próximo concurso |
| CAIXA (oficial) | o robô tenta a cada coleta; hoje ela bloqueia |

Um concurso só conta como **conferido** quando duas fontes trazem exatamente as mesmas dezenas. Se as fontes discordam, o concurso fica de fora e a divergência é registrada. A fonte primária é sempre a CAIXA.

Se o robô atrasar, o próprio app busca o último resultado direto na API aberta e avisa que aquele dado ainda tem uma fonte só. Se a fonte do próximo concurso parar, o robô (e o próprio app) calcula o próximo concurso pelo calendário da CAIXA a partir do último resultado; só o prêmio estimado fica "a divulgar".

## Calendário

- Segunda a sexta: sorteios às 21h, apostas até 20h do mesmo dia.
- Domingo: sorteios às 11h, apostas até 22h de sábado. Sábado não tem sorteio.
- Lotofácil e Quina: domingo a sexta. Mega-Sena: domingo, terça e quinta.

O próximo concurso de cada loteria vem sempre dos resultados publicados. Feriados e concursos especiais (Natal, 31/12, Mega da Virada) ficam em `coleta/calendario.json`, que dá para corrigir direto no GitHub; o robô leva a mudança para o app na coleta seguinte.

## Como funciona

| Parte | Onde fica | O que faz |
| --- | --- | --- |
| Robô de dados | `coleta/coletar.mjs` | Node 20+, sem dependências. Lê as fontes, confere, valida e grava JSON. |
| Calendário especial | `coleta/calendario.json` | Datas e horários fora da regra (feriados, Mega da Virada). |
| Agendamento | `.github/workflows/dados.yml` | A cada 20 min depois dos sorteios (21h–23h40 de seg a sex; 11h–13h40 aos domingos) e a cada 3 h no resto do tempo. Também roda a cada mudança e pelo botão *Run workflow*. |
| Código do app | `app/` | `engine.js` (cálculos, calendário e decisão), `app.html` (telas), `sw.template.js` (funcionar sem internet), `test.js` (testes: `node app/test.js`) e `build.py` (monta `site/index.html` e `site/sw.js`: `python3 app/build.py`). |
| Mais opções e bolões | `app/engine.js` | Para cada dia de jogo, lista apostas simples, apostas com mais números e cotas de bolão que cabem no limite, com as chances exatas (combinações). As regras do Bolão CAIXA de 2026 (cotas por quantidade de números, cota mínima, até 10 apostas, tarifa de 35% no app) ficam em `BOLAO`. Os testes conferem as chances com a tabela oficial da CAIXA e com simulação de 200 mil sorteios. |
| App | `site/index.html` | O app instalável (PWA): tutorial, decisão do dia, ciência, histórico e ajustes. Tem modo demonstração em *Ajustes*. |
| App Android | `android/` e `.github/workflows/android.yml` | Janela nativa que abre o site (WebView). A cada mudança em `android/`, o GitHub monta o APK, abre num Android de teste e publica em *Releases*. A chave que assina o APK fica num rascunho de release (`chave-do-app`), visível só para quem administra o repositório: não apague, senão o APK novo não instala por cima do antigo. Registro e telas do teste: ramo `android-registro`. |

### Arquivos gerados (branch `gh-pages`, pasta `dados/`)

- `estado.json`: último resultado, premiação, próximo concurso, resumo do histórico, situação das fontes e o calendário especial.
- `historico-<loteria>.json`: todos os concursos, cada um com `[concurso, data, dezenas, fontes que concordam]`. Só muda quando sai concurso novo.
- `rateio-<loteria>.json`: premiação por faixa dos concursos recentes (`[acertos, ganhadores, valor em centavos]`), usada para conferir as apostas.
- `teste-fontes.json`: como cada fonte respondeu na última coleta.

## Rodar localmente

```sh
node coleta/coletar.mjs saida
```

Regras, preços e calendário oficiais: https://loterias.caixa.gov.br/Paginas/regras-sorteios.aspx
