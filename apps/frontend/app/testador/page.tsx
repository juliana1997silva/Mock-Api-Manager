"use client";

import { useEffect, useState } from "react";
import styles from "./page.module.css";
import { Endpoint, TestResult } from "../../types/endpoint";
import { API } from "../../lib/api";

export default function TestadorPage() {
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [selectedEndpoint, setSelectedEndpoint] = useState<Endpoint | null>(
    null,
  );

  const [requestPath, setRequestPath] = useState("");
  const [scenario, setScenario] = useState("success");
  const [body, setBody] = useState("{\n  \n}");
  const [headers, setHeaders] = useState("{}");
  const [bodyContentType, setBodyContentType] = useState(
    "application/json; charset=utf-8",
  );

  const [loadingEndpoints, setLoadingEndpoints] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [sending, setSending] = useState(false);

  const [result, setResult] = useState<TestResult | null>(null);
  const [requestError, setRequestError] = useState("");

  useEffect(() => {
    async function loadEndpoints() {
      try {
        const response = await fetch(`${API}/admin/endpoints`, {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Não foi possível carregar os endpoints.");
        }

        const data: Endpoint[] = await response.json();

        setEndpoints(data.filter((endpoint) => endpoint.active));
      } catch (error) {
        setRequestError(
          error instanceof Error
            ? error.message
            : "Erro ao carregar endpoints.",
        );
      } finally {
        setLoadingEndpoints(false);
      }
    }

    loadEndpoints();
  }, []);

  async function selectEndpoint(id: string) {
    setSelectedId(id);
    setSelectedEndpoint(null);
    setResult(null);
    setRequestError("");

    if (!id) return;

    try {
      setLoadingDetails(true);

      const response = await fetch(
        `${API}/admin/endpoints/${encodeURIComponent(id)}`,
        { cache: "no-store" },
      );

      if (!response.ok) {
        throw new Error("Não foi possível carregar os detalhes do endpoint.");
      }

      const data: Endpoint = await response.json();

      setSelectedEndpoint(data);
      setRequestPath(data.path);
      setScenario(data.defaultScenario || "success");
      setBody("{}");
      setBodyContentType("application/json; charset=utf-8");
    } catch (error) {
      setRequestError(
        error instanceof Error ? error.message : "Erro ao carregar endpoint.",
      );
    } finally {
      setLoadingDetails(false);
    }
  }

  function changeScenario(value: string) {
    setScenario(value);
    setResult(null);
  }

  async function executeRequest() {
    if (!selectedEndpoint) return;

    try {
      setSending(true);
      setResult(null);
      setRequestError("");

      const normalizedPath = requestPath.startsWith("/")
        ? requestPath
        : `/${requestPath}`;

      if (!normalizedPath.trim()) {
        throw new Error("Informe o caminho da requisição.");
      }

      let customHeaders: Record<string, string>;

      try {
        customHeaders = JSON.parse(headers);

        if (
          !customHeaders ||
          Array.isArray(customHeaders) ||
          typeof customHeaders !== "object"
        ) {
          throw new Error();
        }
      } catch {
        throw new Error("Os Headers precisam conter um JSON válido.");
      }

      const requestHeaders: Record<string, string> = {
        ...customHeaders,
        "X-Mock-Scenario": scenario,
      };

      const method = selectedEndpoint.method.toUpperCase();

      const options: RequestInit = {
        method,
        headers: requestHeaders,
      };

      if (!["GET", "HEAD"].includes(method)) {
        const isXml = bodyContentType.includes("xml");

        if (!isXml) {
          try {
            JSON.parse(body);
          } catch {
            throw new Error("O Body precisa conter um JSON válido.");
          }
        }

        requestHeaders["Content-Type"] = bodyContentType;
        options.body = body;
      }

      const started = performance.now();

      const response = await fetch(
        `${API.replace(/\/$/, "")}/mock${normalizedPath}`,
        options,
      );

      const duration = Math.round(performance.now() - started);
      const responseText = await response.text();

      let formattedBody = responseText;

      try {
        formattedBody = JSON.stringify(JSON.parse(responseText), null, 2);
      } catch {
        // Mantém a resposta original quando não for JSON.
      }

      const responseHeaders: Record<string, string> = {};

      response.headers.forEach((value, key) => {
        responseHeaders[key] = value;
      });

      setResult({
        status: response.status,
        duration,
        body: formattedBody,
        headers: responseHeaders,
      });
    } catch (error) {
      setRequestError(
        error instanceof Error ? error.message : "Erro ao executar requisição.",
      );
    } finally {
      setSending(false);
    }
  }

  async function copyResponse() {
    if (!result) return;

    await navigator.clipboard.writeText(result.body);
  }

  const scenarios = selectedEndpoint
    ? Object.keys(selectedEndpoint.responses)
    : [];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1>Testador de APIs</h1>
          <p>Execute e valide suas APIs mockadas diretamente pelo navegador.</p>
        </div>

        <span className={styles.headerBadge}>API Testing</span>
      </div>

      <div className={styles.workspace}>
        <section className={styles.requestSection}>
          <div className={styles.sectionHeader}>
            <div>
              <h2>Requisição</h2>
              <p>Configure e execute uma chamada.</p>
            </div>
          </div>

          <label>Endpoint cadastrado</label>

          <select
            value={selectedId}
            onChange={(e) => selectEndpoint(e.target.value)}
            disabled={loadingEndpoints}
          >
            <option value="">
              {loadingEndpoints
                ? "Carregando endpoints..."
                : "Selecione um endpoint"}
            </option>

            {endpoints.map((endpoint) => (
              <option key={endpoint.id} value={endpoint.id}>
                {endpoint.name} ({endpoint.method})
              </option>
            ))}
          </select>

          {loadingDetails ? (
            <div className={styles.empty}>Carregando configuração...</div>
          ) : selectedEndpoint ? (
            <>
              <label>Método e caminho</label>

              <div className={styles.pathGroup}>
                <span className={styles.methodBadge}>
                  {selectedEndpoint.method}
                </span>

                <input
                  value={requestPath}
                  onChange={(e) => setRequestPath(e.target.value)}
                  placeholder="/caminho/do/endpoint"
                />
              </div>

              <span className={styles.helpText}>
                Você pode alterar os parâmetros do caminho antes de executar.
              </span>

              <label>Cenário de resposta</label>

              <select
                value={scenario}
                onChange={(e) => changeScenario(e.target.value)}
              >
                {scenarios.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <button
                className={styles.executeButton}
                onClick={executeRequest}
                disabled={sending || !requestPath.trim()}
              >
                {sending ? "Executando..." : "▶ Executar requisição"}
              </button>
            </>
          ) : (
            <div className={styles.empty}>
              Selecione um endpoint para começar a testar.
            </div>
          )}

          {requestError && (
            <div className={styles.errorMessage}>{requestError}</div>
          )}
        </section>

        <section className={styles.responseSection}>
          <div className={styles.sectionHeader}>
            <div>
              <h2>Resposta</h2>
              <p>Resultado da execução da API.</p>
            </div>

            {result && (
              <button className={styles.copyButton} onClick={copyResponse}>
                Copiar resposta
              </button>
            )}
          </div>

          {result ? (
            <>
              <div className={styles.responseInfo}>
                <span
                  className={
                    result.status >= 400
                      ? styles.statusError
                      : styles.statusSuccess
                  }
                >
                  {result.status} {result.status >= 400 ? "Erro" : "Sucesso"}
                </span>

                <span>{result.duration} ms</span>
              </div>

              <div className={styles.responseEditor}>
                <div className={styles.responseEditorHeader}>
                  <span>Response Body</span>

                  <span>
                    {result.headers["content-type"]
                      ?.toLowerCase()
                      .includes("xml")
                      ? "XML"
                      : result.headers["content-type"]
                            ?.toLowerCase()
                            .includes("json")
                        ? "JSON"
                        : "Texto"}
                  </span>
                </div>

                <pre>{result.body || "Resposta vazia"}</pre>
              </div>

              <div className={styles.responseHeaders}>
                <h3>Response Headers</h3>

                <pre>{JSON.stringify(result.headers, null, 2)}</pre>
              </div>
            </>
          ) : (
            <div className={styles.responseEmpty}>
              <div className={styles.responseIcon}>⇄</div>
              <strong>Nenhuma resposta ainda</strong>
              <span>
                Selecione um endpoint e clique em executar para visualizar o
                resultado.
              </span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
