
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./page.module.css";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

type RequestLog = {
  at: string;
  endpointId: string;
  method: string;
  path: string;
  scenario: string;
  statusCode: number;
  durationMs: number;
};

export default function RequisicoesPage() {
  const [logs, setLogs] = useState<RequestLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState("TODOS");
  const [statusFilter, setStatusFilter] = useState("TODOS");
  const [selected, setSelected] = useState<RequestLog | null>(null);

  const loadLogs = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API}/admin/logs`, {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Não foi possível carregar as requisições.");
      }

      const data: RequestLog[] = await response.json();
      setLogs(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erro ao carregar requisições."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const term = search.toLowerCase();

      const matchesSearch =
        log.path?.toLowerCase().includes(term) ||
        log.endpointId?.toLowerCase().includes(term);

      const matchesMethod =
        methodFilter === "TODOS" || log.method === methodFilter;

      const isError = log.statusCode >= 400;

      const matchesStatus =
        statusFilter === "TODOS" ||
        (statusFilter === "SUCESSO" && !isError) ||
        (statusFilter === "ERRO" && isError);

      return matchesSearch && matchesMethod && matchesStatus;
    });
  }, [logs, search, methodFilter, statusFilter]);

  const total = logs.length;
  const success = logs.filter((log) => log.statusCode < 400).length;
  const errors = logs.filter((log) => log.statusCode >= 400).length;

  const averageDuration = total
    ? (
        logs.reduce((sum, log) => sum + (log.durationMs || 0), 0) /
        total
      ).toFixed(1)
    : "0";

  function formatDate(date: string) {
    return new Date(date).toLocaleString("pt-BR");
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1>Requisições</h1>
          <p>Acompanhe as chamadas realizadas às suas APIs mockadas.</p>
        </div>

        <button
          className={styles.refreshButton}
          onClick={loadLogs}
          disabled={loading}
        >
          ↻ Atualizar
        </button>
      </div>

      <div className={styles.stats}>
        <div className={styles.statCard}>
          <span>Total de requisições</span>
          <strong>{total}</strong>
        </div>

        <div className={styles.statCard}>
          <span>Sucesso</span>
          <strong className={styles.successText}>{success}</strong>
        </div>

        <div className={styles.statCard}>
          <span>Erros</span>
          <strong className={styles.errorText}>{errors}</strong>
        </div>

        <div className={styles.statCard}>
          <span>Tempo médio</span>
          <strong>{averageDuration} ms</strong>
        </div>
      </div>

      <div className={styles.content}>
        <div className={styles.sectionHeader}>
          <div>
            <h2>Histórico de chamadas</h2>
            <span>{filteredLogs.length} requisições encontradas</span>
          </div>
        </div>

        <div className={styles.filters}>
          <input
            type="text"
            placeholder="Buscar por endpoint ou caminho..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
          >
            <option value="TODOS">Todos os métodos</option>
            <option value="GET">GET</option>
            <option value="POST">POST</option>
            <option value="PUT">PUT</option>
            <option value="PATCH">PATCH</option>
            <option value="DELETE">DELETE</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="TODOS">Todos os status</option>
            <option value="SUCESSO">Sucesso</option>
            <option value="ERRO">Erro</option>
          </select>
        </div>

        {error && (
          <div className={styles.errorMessage}>
            {error}
            <button onClick={loadLogs}>Tentar novamente</button>
          </div>
        )}

        {loading ? (
          <div className={styles.empty}>Carregando requisições...</div>
        ) : !error && filteredLogs.length === 0 ? (
          <div className={styles.empty}>
            Nenhuma requisição encontrada.
          </div>
        ) : !error ? (
          <div className={styles.tableWrapper}>
            <table>
              <thead>
                <tr>
                  <th>Data / Hora</th>
                  <th>Método</th>
                  <th>Endpoint</th>
                  <th>Cenário</th>
                  <th>Status</th>
                  <th>Duração</th>
                  <th></th>
                </tr>
              </thead>

              <tbody>
                {filteredLogs.map((log, index) => (
                  <tr key={`${log.at}-${log.endpointId}-${index}`}>
                    <td>{formatDate(log.at)}</td>

                    <td>
                      <span className={styles.method}>
                        {log.method}
                      </span>
                    </td>

                    <td>
                      <div className={styles.endpoint}>
                        <strong>{log.endpointId}</strong>
                        <small>{log.path}</small>
                      </div>
                    </td>

                    <td>
                      <span
                        className={
                          log.scenario === "success"
                            ? styles.successBadge
                            : styles.errorBadge
                        }
                      >
                        {log.scenario}
                      </span>
                    </td>

                    <td>
                      <span
                        className={
                          log.statusCode >= 400
                            ? styles.errorText
                            : styles.successText
                        }
                      >
                        {log.statusCode}
                      </span>
                    </td>

                    <td>{log.durationMs} ms</td>

                    <td>
                      <button
                        className={styles.detailsButton}
                        onClick={() =>
                          setSelected(
                            selected === log ? null : log
                          )
                        }
                      >
                        {selected === log ? "Fechar" : "Detalhes"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>

      {selected && (
        <div className={styles.detailsPanel}>
          <div className={styles.detailsHeader}>
            <h2>Detalhes da requisição</h2>
            <button onClick={() => setSelected(null)}>✕</button>
          </div>

          <div className={styles.detailsGrid}>
            <div>
              <span>Endpoint</span>
              <strong>{selected.endpointId}</strong>
            </div>

            <div>
              <span>Método</span>
              <strong>{selected.method}</strong>
            </div>

            <div>
              <span>Caminho</span>
              <strong>{selected.path}</strong>
            </div>

            <div>
              <span>Cenário</span>
              <strong>{selected.scenario}</strong>
            </div>

            <div>
              <span>Status HTTP</span>
              <strong>{selected.statusCode}</strong>
            </div>

            <div>
              <span>Duração</span>
              <strong>{selected.durationMs} ms</strong>
            </div>

            <div>
              <span>Data / Hora</span>
              <strong>{formatDate(selected.at)}</strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
