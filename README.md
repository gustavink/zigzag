# ZigZag

Loja digital servida pelo `server.js`, com login Discord, checkout Pix Mercado Pago, painel administrativo e ranking de apoiadores.

O repositório inclui data/store.seed.json com o catálogo inicial, sem pedidos. Para iniciar uma cópia nova, copie esse arquivo para data/store.json antes de executar o servidor. Preserve o arquivo existente se já houver dados locais.

## Iniciar localmente

1. Instale Node.js 18 ou superior.
2. Copie `.env.example` para `.env`.
3. Configure `ADMIN_USERNAME`, `ADMIN_PASSWORD` e as credenciais necessárias.
4. Execute `node server.js` nesta pasta.
5. Abra `http://127.0.0.1:8000` e o painel em `http://127.0.0.1:8000/admin`.

Não sirva esta versão com `python -m http.server`: login, APIs, upload e gravação do catálogo dependem do `server.js`.

## Discord

- Configure OAuth2 no Discord Developer Portal e preencha `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` e `DISCORD_REDIRECT_URI`.
- Para conceder cargos do Discord, configure `DISCORD_GUILD_ID` e `DISCORD_BOT_TOKEN`. O bot precisa de permissão para gerenciar cargos e ficar acima dos cargos de recompensa.
- Para avisos de novos pedidos, configure `DISCORD_ORDER_WEBHOOK_URL`.

## Pix automático e entrega na cidade

- Para testar localmente sem cobrar de verdade, use `MP_MODE=test` e uma credencial de teste Mercado Pago (`TEST-...`). Para cobranças reais em desenvolvimento, configure explicitamente `MP_MODE=production` e `MP_ALLOW_LIVE_PAYMENTS_IN_DEVELOPMENT=true`. Isso usa dinheiro real; sem essa autorização, credenciais de produção só funcionam com `NODE_ENV=production`. Sem uma credencial compatível com o modo configurado, o checkout fica bloqueado.
- Os pagamentos são consultados pelo servidor Mercado Pago. O pedido só é aprovado quando o status, a referência, a moeda BRL, o método Pix e o valor recebido correspondem ao pedido armazenado.
- Configure `MP_WEBHOOK_SECRET` e `MP_WEBHOOK_URL` para receber notificações assinadas em `/api/webhooks/mercadopago`. O checkout também consulta o status do pagamento enquanto o comprador aguarda.
- `CITY_DELIVERY_URL` pode ficar vazio enquanto a integração da cidade não estiver pronta. O pagamento Pix ainda pode ser criado e confirmado, mas o pedido ficará marcado como `not_configured` e precisará ser entregue manualmente; a loja informa isso ao comprador. Quando a ponte estiver pronta, configure `CITY_DELIVERY_URL` e, se exigido pela API, `CITY_DELIVERY_TOKEN`. Após a confirmação, a loja envia um POST JSON com `orderId`, `cityUserId` e `items` (`productId`, `name`, `quantity`), incluindo `Idempotency-Key`.
- A ponte deve responder HTTP 2xx somente depois de aceitar a entrega e deve respeitar a chave de idempotência para impedir duplicatas. Falhas são tentadas novamente automaticamente; o painel mostra o estado da entrega.

O projeto não conhece o protocolo específico do recurso/script de inventário FiveM da cidade. A integração `CITY_DELIVERY_URL` precisa apontar para uma ponte que implemente o contrato descrito acima. Nunca coloque tokens no frontend ou publique o `.env`.

No painel administrativo, informe o preço original do produto e inclua uma porcentagem na etiqueta, como `30%` ou `-30%`. A loja calcula o preço com desconto no catálogo, carrinho e checkout; o servidor recalcula o mesmo valor antes de criar o Pix.

## Painel e dados

O painel gerencia produtos, categorias, planos VIP, banners e acompanha pagamentos e entregas. Os dados ficam em `data/store.json`; imagens enviadas ficam em `assets/uploads/`.

O ranking público soma os pedidos pagos no mês corrente usando o fuso de São Paulo. A taxa de processamento é controlada por `PAYMENT_PROCESSING_FEE_PERCENT`.
