# Armazenamento PostgreSQL

Esta implementação local cobre os dados presentes no objeto da loja. Ainda não substitui todos os recursos administrativos solicitados.

## Estrutura

As migrações em `migrations/` criam `zz_categories`, `zz_products`, `zz_vip_plans`, `zz_events`, `zz_orders`, `zz_images`, `zz_store_state` e `zz_store_snapshots`. A tabela `zz_schema_migrations` registra as migrações aplicadas.

A segunda migração adiciona `zz_customers`, `zz_coupons`, `zz_deliveries`, `zz_vip_subscriptions` e `zz_vip_renewals`. Clientes e estados de entrega podem ser derivados dos pedidos existentes, sem inventar datas de cadastro ou tentativas. Esses registros derivados são reconstruídos a partir dos pedidos.

Produtos têm vínculo com categorias conhecidas. Eventos têm vínculo com produtos conhecidos. Os registros mantêm seus campos originais e a ordem de exibição. Campos adicionais da loja são preservados em `zz_store_state`.

Alterações existentes que usam o armazenamento da loja gravam uma revisão transacional. Revisões antigas são mantidas em `zz_store_snapshots`. Imagens enviadas são armazenadas em `zz_images`.

## Preparação

O servidor usa `DATABASE_URL` quando configurada. No Render, o servidor exige essa variável. No ambiente local sem banco, continua disponível o arquivo de desenvolvimento. Na primeira inicialização com banco vazio, o servidor importa `data/store.seed.json` e as imagens referenciadas. Se o banco já tiver dados, ele os mantém.

Antes de trocar a versão em produção, obtenha uma cópia atual e completa dos dados e das imagens de produção. O arquivo `data/store.seed.json` é apenas o catálogo inicial e não contém o histórico de compras. Não o utilize como substituto do backup de produção.

Com a conexão disponível no ambiente do processo, os comandos são

```text
node store-db.js migrate
node store-db.js import copia-atual.json pasta-das-imagens
node store-db.js verify copia-atual.json pasta-das-imagens
node store-db.js export backup-novo.json
node store-db.js export-revision backup-revisao.json 0
```

O importador recusa um banco que já tenha uma loja. O arquivo exportado contém dados da loja e imagens. Para recuperar uma revisão, exporte-a e importe o arquivo em um banco vazio. O número da revisão precisa existir.

A verificação compara todos os dados e os bytes das imagens com a origem. Faça a cópia final com as alterações da loja pausadas e confira a verificação antes de trocar a versão em produção. O script não publica o site.

## Limitações

Não foram migrados dados reais de produção. Ainda são necessárias validação no Neon, conferência dos dados de origem e testes das integrações em ambiente separado antes da publicação.

As coleções opcionais aceitas são `customers`, `coupons`, `deliveries`, `vipSubscriptions` e `vipRenewals`. Cada registro precisa de um `id`. Vínculos opcionais usam `customerId`, `orderId`, `planId` e `subscriptionId`. Os fluxos específicos de gerenciamento ainda precisam ser implementados no painel. Também faltam histórico administrativo detalhado e cópias externas agendadas. O histórico de revisões da loja não identifica o administrador responsável.

O mecanismo de revisão evita sobrescritas concorrentes da loja. Ele não comprova processamento único de pagamentos ou entregas. Essas garantias ainda precisam de validação específica.
