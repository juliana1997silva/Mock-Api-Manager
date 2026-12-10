# Mock API Manager

MVP local com Next.js (frontend), Node.js + Express (backend) e persistência em arquivos JSON. Não utiliza banco de dados.

## Requisitos
- Node.js 20 ou superior
- npm 10 ou superior

## Executar
Na raiz do projeto:

```bash
npm install
npm run dev
```

Acesse http://localhost:3000. Backend: http://localhost:4000.

## Como testar um mock
Depois de cadastrar um endpoint, por exemplo `GET /api/v1/clientes`, use:

```bash
curl http://localhost:4000/mock/api/v1/clientes
curl -H 'X-Mock-Scenario: error' http://localhost:4000/mock/api/v1/clientes
curl -H 'X-Mock-Scenario: timeout' http://localhost:4000/mock/api/v1/clientes
```

O cenário `timeout` aguarda o tempo configurado e então retorna HTTP 504. Para testar o timeout do cliente HTTP, configure um tempo superior ao timeout do cliente.

## Armazenamento
Os dados ficam em `data/endpoints/<id>/` e `data/logs/requests.jsonl`. Faça backup da pasta `data` para preservar seus mocks.

## Rede local
Por padrão, o backend e o frontend escutam somente em `127.0.0.1`. Para permitir que outros dispositivos da rede consumam os mocks, inicie o backend com `HOST=0.0.0.0` e libere a porta 4000 no firewall. Use o IP local da máquina em vez de `localhost`. O frontend permanece local por padrão.

## Observações do MVP
- A interface inclui cadastro, listagem, edição, exclusão e edição dos bodies JSON de sucesso e erro.
- O timeout é uma simulação por atraso com retorno 504, e não uma conexão que nunca responde.
- Rotas com parâmetros simples como `/clientes/:id` são reconhecidas; os parâmetros ainda não são interpolados no body.
- O servidor é destinado a desenvolvimento local. Não exponha a API administrativa em redes não confiáveis sem autenticação e controles de segurança.

## Testar pela interface
1. Abra o gerenciador em http://localhost:3000.
2. Selecione um endpoint cadastrado e clique em **Editar**.
3. Na seção **Testar endpoint**, selecione `success`, `error` ou `timeout` e clique em **Testar endpoint**.
4. A interface mostra status HTTP, duração e corpo retornado. Para métodos POST, PUT e PATCH, também é possível informar um body JSON de requisição.

Para rotas com parâmetros como `/clientes/:id`, o testador substitui automaticamente cada parâmetro por `1` durante o teste.

## Documentação automática (OpenAPI)
- Interface de documentação: http://localhost:3000/docs
- Especificação OpenAPI JSON: http://localhost:4000/admin/openapi.json

A especificação é gerada em tempo real lendo os arquivos `config.json` e os responses de cada endpoint. Criar, editar, ativar/desativar ou excluir um mock atualiza a documentação automaticamente. Endpoints inativos aparecem como deprecated na documentação.

O header `X-Mock-Scenario` aceita `success`, `error` ou `timeout`. O cenário omitido utiliza o cenário padrão configurado no endpoint.
