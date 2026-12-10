
'use client';

import { useEffect, useState } from 'react';
import { Spec } from '../../types/docs';
import { API } from '../../lib/api';

export default function DocsPage() {
  const [spec, setSpec] = useState<Spec | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${API}/admin/openapi.json`)
      .then(async response => {
        if (!response.ok) {
          throw new Error('Não foi possível carregar a documentação.');
        }

        setSpec(await response.json());
      })
      .catch(e => setError(e.message));
  }, []);

  const entries = spec
    ? Object.entries(spec.paths).flatMap(([path, methods]) =>
        Object.entries(methods).map(([method, operation]) => ({
          path,
          method,
          operation,
        }))
      )
    : [];

  return (
    <main className="pageContent docsPage">

      <header className="mainHeader docsPageHeader">
        <div>
          <span className="pageEyebrow">REFERÊNCIA DA API</span>
          <h1>Documentação</h1>
          <p>Consulte os endpoints, parâmetros e respostas disponíveis na sua Mock API.</p>
        </div>

        <a
          className="primary"
          href={`${API}/admin/openapi.json`}
          target="_blank"
          rel="noreferrer"
        >
          <span>↓</span> Baixar OpenAPI JSON
        </a>
      </header>

      {error && (
        <div className="notice">
          {error} Verifique se o backend está em execução.
        </div>
      )}

      {!spec && !error && (
        <div className="panel docsLoading">
          Carregando documentação...
        </div>
      )}

      {spec && (
        <>
          <section className="docsOverview">
            <div className="docsOverviewInfo">
              <div className="docsIcon">⌘</div>
              <div>
                <h2>{spec.info.title || 'Mock API Manager'}</h2>
                <p>{spec.info.description || 'Referência dos endpoints simulados cadastrados.'}</p>
              </div>
            </div>

            <div className="docsOverviewStats">
              <div>
                <strong>{entries.length}</strong>
                <span>Operações</span>
              </div>
              <div>
                <strong>{spec.info.version}</strong>
                <span>Versão OpenAPI</span>
              </div>
            </div>

            <div className="docsBaseUrl">
              <span>BASE URL</span>
              <code>{spec.servers?.[0]?.url || 'http://localhost:4000/mock'}</code>
            </div>
          </section>

          <div className="docsSectionTitle">
            <div>
              <h2>Endpoints disponíveis</h2>
              <p>Lista de operações documentadas automaticamente.</p>
            </div>
            <span>{entries.length} operações</span>
          </div>

          {entries.length === 0 ? (
            <div className="panel docsEmpty">
              <h3>Nenhum endpoint encontrado</h3>
              <p>Crie um endpoint para gerar sua documentação automaticamente.</p>
            </div>
          ) : (
            <div className="docsList">
              {entries.map(({ path, method, operation }) => (
                <article
                  className="panel docsOperation"
                  key={`${method}-${path}`}
                >
                  <div className="docsOperationHead">
                    <span className={`docsMethod ${method.toLowerCase()}`}>
                      {method.toUpperCase()}
                    </span>

                    <code className="docsPath">{path}</code>

                    {operation.deprecated && (
                      <span className="status off">Inativo</span>
                    )}
                  </div>

                  <div className="docsOperationDescription">
                    <h3>{operation.summary}</h3>
                    {operation.description && (
                      <p>{operation.description}</p>
                    )}
                  </div>

                  <div className="docsContentGrid">

                    <section className="docsDetailSection">
                      <div className="docsDetailTitle">
                        <h4>Parâmetros</h4>
                        <span>{operation.parameters?.length || 0}</span>
                      </div>

                      {!operation.parameters?.length ? (
                        <p className="docsMuted">Nenhum parâmetro necessário.</p>
                      ) : (
                        <div className="docsParams">
                          {operation.parameters.map(param => (
                            <div
                              className="docsParam"
                              key={`${param.in}-${param.name}`}
                            >
                              <div className="docsParamHead">
                                <strong>{param.name}</strong>
                                {param.required && (
                                  <span className="docsRequired">Obrigatório</span>
                                )}
                              </div>

                              <span className="docsParamType">{param.in}</span>

                              {param.description && (
                                <p>{param.description}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    {operation.requestBody && (
                      <section className="docsDetailSection">
                        <div className="docsDetailTitle">
                          <h4>Body da requisição</h4>
                          <span>JSON</span>
                        </div>

                        <pre className="docsCode">
                          {JSON.stringify(
                            operation.requestBody.content?.['application/json']?.example ?? {},
                            null,
                            2
                          )}
                        </pre>
                      </section>
                    )}

                    <section className="docsDetailSection docsFullWidth">
                      <div className="docsDetailTitle">
                        <h4>Respostas</h4>
                        <span>{Object.keys(operation.responses || {}).length}</span>
                      </div>

                      <div className="docsResponses">
                        {Object.entries(operation.responses || {}).map(([status, response]) => (
                          <div className="docsResponse" key={status}>
                            <div className="docsResponseHead">
                              <strong className={status.startsWith('2') ? 'resultOk' : 'resultError'}>
                                {status}
                              </strong>
                              <span>{response.description}</span>
                            </div>

                            {response.content?.['application/json']?.example !== undefined && (
                              <pre className="docsCode">
                                {JSON.stringify(
                                  response.content['application/json'].example,
                                  null,
                                  2
                                )}
                              </pre>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      <footer className="docsFooter">
        Documentação gerada automaticamente a partir das configurações dos mocks.
      </footer>
    </main>
  );
}
