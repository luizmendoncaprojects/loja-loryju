# Loja Loryju — front mock (design)

Data: 2026-12-03

## Intenção e porquê

A Loryju é uma loja de roupas local. Hoje as clientes pedem peças pelo direct do Instagram. A ideia é um site simples onde a cliente vê as peças, monta um carrinho e envia uma solicitação, que abre um chat com a vendedora. A vendedora cadastra as peças num painel próprio. Um admin principal cadastra vendedoras.

Esta fase é **só front, com dados mock**. O banco será Supabase, feito depois pelo dono do projeto. O mock serve para ver e testar o fluxo inteiro antes disso.

## Objetivos

- Loja mobile first: lista de peças, detalhe, carrinho, botão "Solicitar peças".
- "Solicitar peças" cria uma conversa com os itens do carrinho e abre o chat.
- Cliente identificada por um ID único por aparelho/navegador. Mesmo aparelho, mesmos chats.
- Painel da vendedora: cadastrar/editar peça com foto, preço, preço promocional, quantidade; responder chats (caixa compartilhada entre vendedoras).
- Preço promocional exibido como "De ~~R$ X~~ por R$ Y".
- Painel admin: cadastrar vendedoras e ver o link do painel de cada uma.
- Dados persistem no navegador (localStorage) e o fluxo funciona entre abas do mesmo navegador.

## Não-objetivos (nesta fase)

- Supabase, backend, API, autenticação real.
- Chat entre aparelhos diferentes (impossível sem backend).
- Pagamento, frete, checkout.
- Notificações push.

## Anti-objetivos

- Camada de dados acoplada às telas: a troca para Supabase deve mexer só no módulo de dados.
- Layout pensado para desktop e adaptado para celular.

## Restrições

- Next.js 16.5 (App Router), React 19, Tailwind 4 — já no repo. Ler `node_modules/next/dist/docs/` antes de usar APIs do Next (AGENTS.md).
- Sem novas dependências salvo necessidade clara.
- localStorage tem ~5 MB por origem: fotos precisam ser redimensionadas.
- Interface em português (pt-BR), valores em BRL.

## Abordagens consideradas

- **A. Mock persistido no localStorage, com módulo de dados no formato das futuras tabelas** — escolhida pelo dono. Permite testar cadastro, carrinho e chat de verdade (entre abas). Custa mais código que B; dados não saem do navegador.
- **B. JSON fixo, só leitura** — mais rápido, mas nada salva; não testa o fluxo. Descartada.
- (Discutida antes) **Schema Supabase já agora** — descartada pelo dono: Supabase fica para depois.

## Decisões do dono

- Só front mock, abordagem A.
- Identificação da cliente pelo aparelho, sem login.
- Painel da vendedora por URL única de vendedora; admin principal cadastra vendedoras.
- Mobile first.
- **Catálogo único da loja:** peças são da Loryju, não de cada vendedora. Todas as vendedoras editam o catálogo e veem a mesma caixa de chats. A URL `/seller/[id]` só identifica quem está respondendo.

## Decisões minhas (corrigíveis)

- **ID da cliente:** `crypto.randomUUID()` salvo em `localStorage` (`loryju:customerId`), não IP. IP muda (Wi-Fi/4G) e é compartilhado por casas inteiras. Limpar o navegador perde o histórico — aceito.
- **Rotas:** `/` loja, `/produto/[id]`, `/carrinho`, `/chat` (conversa única da cliente), `/seller/[id]` (painel; abas Peças e Chats), `/seller/[id]/produto/[productId]` (editar/novo), `/seller/[id]/chats/[chatId]`, `/admin`. O App Router não aceita segmento parcial tipo `seller-[id]`, por isso `/seller/[id]`.
- **Sem senha no mock:** painel e admin acessíveis pela URL. Na fase Supabase entra login (Supabase Auth). Aviso: no mock, quem tem o link edita.
- **Fotos:** redimensionadas no navegador via `<canvas>` para no máx. 800 px, JPEG ~0.7, salvas como data URL. Até 4 fotos por peça.
- **Preços em centavos (inteiro).** Formatação com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`.
- **Estoque:** carrinho limita quantidade ao estoque; peça com quantidade 0 aparece "Esgotado" e não entra no carrinho. Solicitar não baixa estoque.
- **Confirmar venda (decisão do dono):** no chat, cada mensagem de pedido tem o botão "Confirmar venda" para a vendedora. Confirmar baixa a quantidade de cada item do estoque, de uma vez, e marca o pedido como confirmado ("Venda confirmada por <nome>"), visível também para a cliente. Minha decisão: se algum item não tiver estoque suficiente, a confirmação é bloqueada e mostra quais itens faltam. A vendedora ajusta o estoque ou combina com a cliente. Não há confirmação parcial nem cancelamento nesta fase.
- **Sincronia entre abas:** evento `storage` do navegador + `useSyncExternalStore`.
- **Funções do módulo de dados são `async`**, para manter a assinatura na troca por Supabase.
- **Seed:** na primeira visita, 1 vendedora e ~6 peças de exemplo (fotos placeholder).
- **Carrinho:** salvo em localStorage; esvaziado após "Solicitar peças".
- **Uma conversa por cliente:** um novo pedido entra na conversa existente como mensagem da cliente com o retrato dos itens e total.
- **Peça inativa:** some da loja; `/produto/[id]` mostra "Peça indisponível"; chats antigos mostram o retrato do pedido. Carrinho remove itens inativos/inexistentes ao carregar.
- **Vendedoras:** sem exclusão; admin edita nome e ativa/desativa. Painel de vendedora inativa mostra "Acesso desativado".
- **Mensagem de vendedora** registra `sellerId`, e o chat mostra o nome de quem respondeu.
- **Sem contador de não lidas:** listas de chats ordenadas pela última mensagem.
- **`/admin` sem link na loja.** Vendedora seed tem id fixo `loryju`.

## Modelo de dados (espelha as futuras tabelas)

```
Seller       { id, name, active, createdAt }
Product      { id, name, description, photos: string[], priceCents, promoPriceCents?, quantity, active, createdAt }
Conversation { id, customerId, createdAt, lastMessageAt }   // uma por cliente
Message      { id, conversationId, from: 'customer' | 'seller', sellerId?, text, items?: { productId, name, unitPriceCents, qty }[], confirmedAt?, confirmedBySellerId?, createdAt }
Cart (local) { items: { productId, qty }[] }
```

`Message.items` guarda um retrato dos itens no momento do pedido (nome e preço podem mudar depois). `unitPriceCents` é o preço efetivo (promocional se houver).

## Telas

Loja (`/`):
```
[Loryju]                    [carrinho 2]
┌─────────┐ ┌─────────┐
│  foto   │ │  foto   │
│ Vestido │ │ Blusa   │
│ ~~R$89~~│ │ R$ 49   │
│ R$ 69   │ │         │
└─────────┘ └─────────┘
```
Carrinho: lista com +/−, total, botão fixo no rodapé "Solicitar peças".
Chat: bolhas de mensagem; primeira mensagem automática com a lista de itens e total.
Painel vendedora: abas Peças | Chats; botão "+ Nova peça"; formulário com fotos, nome, descrição, preço, preço promocional (opcional, deve ser menor que o preço), quantidade, ativo.
Admin: lista de vendedoras com link copiável do painel; formulário "Nova vendedora" (nome).

## Fica para quem constrói

- Componentes, estilo visual e paleta (mobile first, limpo).
- Estrutura interna de pastas além de `lib/` para o módulo de dados.
- Validações de formulário além das citadas.
- Testes: pelo menos testes do módulo de dados (carrinho, limites de estoque, criação de conversa, confirmar venda com e sem estoque).

## Adendo (2026-12-03): filtros e visual

- Peça ganhou `category` (lista fixa em `lib/logic.ts`) e `sizes` (PP, P, M, G, GG, Único).
- Cliente escolhe o tamanho ao adicionar; carrinho e pedido guardam o tamanho. Estoque continua por peça (soma dos tamanhos) — shortcut anotado no código.
- Loja: busca (sem acento), chips de categoria, folha "Filtros" com tamanho, ordenação (novidades, menor/maior preço) e "só promoções". Filtros ficam na URL.
- Visual refeito com shadcn/ui (Radix) + Tailwind 4: branco com verde floresta, títulos em Fraunces, texto em Inter.
- Pedido exige nome e WhatsApp (BR, com DDD). Ficam na conversa (`customerName`, `customerPhone`, atualizados a cada pedido) e no aparelho (`contact`) para preencher o próximo pedido. Painel mostra o nome e um botão que abre o WhatsApp da cliente.

## Adendo (2026-12-05): Supabase e login único

Substitui as partes de mock, `/seller/[id]` e `/admin`.

- Dados no Supabase (projeto `loryju`): `supabase/migrations/`, testes em `supabase/tests/regras.sql`. Sacola e contato continuam no aparelho.
- Cliente: login anônimo no primeiro pedido; vê só o próprio chat. Pedido (`request_items`) e venda (`confirm_sale`) são conferidos no banco. Chat e estoque em tempo real. Fotos no Storage.
- Painel em `/selleradmin`, um único usuário (`supabase/criar-vendedor.sql`). Primeiro acesso obriga senha forte; o banco bloqueia dados de equipe até a troca.
- Não há mais cadastro de vendedoras nem uso da chave `service_role`.
- Esqueceu a senha: redefinir pelo SQL Editor do Supabase.

## Adendo (2026-12-05): pedido pelo WhatsApp

Substitui o chat da cliente. A sacola abre `wa.me` com peças, tamanho, valor, total e nome; número da loja em `NEXT_PUBLIC_WHATSAPP`. Não há login anônimo nem registro do pedido. Pendente: destino da aba Chats e do controle de vendas no painel.

## Adendo (2026-12-05): vendas

Resolve a pendência acima. A aba Chats saiu: dentro da peça, o botão "Vendido" marca tamanho e quantidade (`register_sale` baixa o estoque) e pode desfazer (`cancel_sale`). Números do mês saem da tabela `sales`. As tabelas de chat continuam no banco, sem uso.
