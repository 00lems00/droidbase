# DroidBase

Tracker interativo para **Star Wars Droid Tycoon** com mapa top-down da base (1º e 2º andar), acompanhamento de renascimentos, índice de coleção/fusão e sincronização na nuvem gratuita via **Cloudflare Workers + KV**.

> **Acesse online:** [droidbase.lems.workers.dev](https://droidbase.lems.workers.dev/)

---

## Funcionalidades

- **Visão Top-Down da Base (1º e 2º Andar):** mapa interativo com todas as estações, bancadas e chips (Astromecânicos, Batalha, Trabalhadores, Saguão e Fusão), com arrastar e soltar, proteção automática de droids necessários para o próximo renascimento e indicador de duplicados e upgrades.
- **Rota de Renascimentos:** acompanhamento completo das rotas (1 a 6), requisitos por nível, progresso e lista de droids faltantes.
- **Index & Fusão:** catálogo completo de droids por raridade, tier e nível, com visualização de receitas de fusão e filtro para caça rápida.
- **Sincronização na Nuvem (Opcional):** sistema de login com usuário e senha usando **Cloudflare Workers KV** para salvar e sincronizar seu progresso entre PC e celular.
- **Backup Local:** exportação e importação direta em arquivo `.json`, além de suporte bilíngue (**PT-BR / EN**).

---

## Estrutura do Repositório

```text
droidbase/
├── wrangler.toml          # Configuração do Cloudflare Worker e binding KV
├── src/
│   └── worker.js          # API de autenticação e sincronização (Workers + KV)
└── public/
    ├── index.html         # Aplicação principal (DroidBase)
    └── uploads/           # Plantas da base (1º e 2º andar) e assets
```

## Créditos

- Desenvolvido por **Leon Menezes** em parceria com **Stitch** (interface, mapa interativo e integração Cloudflare Workers).
