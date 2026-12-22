<img src="public/mark.svg" width="48" alt="">

# SchemaFlow

[**Abrir o editor**](https://cesar-duque.github.io/schemaflow/) · [Testes e publicação](https://github.com/Cesar-Duque/schemaflow/actions)

Desenhe um banco de dados no navegador e baixe o SQL para PostgreSQL. Comece com uma loja de exemplo com cinco tabelas e quatro relações ou abra o menu **E-commerce** para iniciar outro diagrama.

## Experimente em um minuto

1. Clique em **Nova tabela** e dê o nome `reviews`. Mantenha a chave primária `id`.
2. Adicione uma coluna `product_id` do tipo `uuid` e salve a tabela.
3. Arraste o ponto da coluna até `products.id` ou use o botão **+** em **Relações**.
4. Abra **Exportar SQL** para conferir a nova chave estrangeira. Copie o script ou baixe o arquivo.

Arraste o título para mover uma tabela. Use os três pontos para mudar colunas e cores. Clique em uma linha para editar o vínculo. Desfaça e refaça alterações pela barra superior.

## Seus dados

O navegador mantém o último diagrama em armazenamento local. Use **Baixar JSON** no menu do diagrama para guardar outras versões ou transferir o projeto. **Importar JSON** aceita arquivos do SchemaFlow de até 3 MB. Limpar os dados do site pode apagar o trabalho local.

O editor gera um script de criação para um banco vazio. Revise o SQL antes de executá-lo. O aplicativo não se conecta ao seu banco. As referências são adicionadas depois de criar as tabelas para permitir ciclos.

## Escopo

- Até 80 tabelas e 80 colunas por tabela. Identificadores de até 63 caracteres com letras ASCII, dígitos e sublinhado, sem dígito inicial.
- Uma chave primária simples por tabela. Referências apontam para chaves primárias de tipo idêntico. Suporte a campos obrigatórios e únicos.
- A versão atual não gera migrações incrementais ou chaves compostas.

## Desenvolvimento

React, TypeScript, React Flow, Zod e Vite. Use Node.js 24 e npm.

```sh
npm ci
npm run dev
```

Abra a rota `/schemaflow/` no endereço indicado pelo Vite. Rode `npm test` para validar o modelo e `npm run build` para gerar `dist/`. O [workflow](.github/workflows/pages.yml) também testa a interface no Chrome e executa o SQL em um PostgreSQL 16 descartável antes da publicação no GitHub Pages.

[Licença MIT](LICENSE)
