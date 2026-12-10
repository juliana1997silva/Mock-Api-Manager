
"use client";

import { useEffect, useState } from "react";
import { Endpoint } from "../../types/endpoint";
import { API } from "../../lib/api";
import "./styles.css"

type Log = {
  at?: string;
  endpointId?: string;
  method: string;
  path: string;
  scenario: string;
  statusCode?: number;
  durationMs?: number;
  outcome?: string;
};

export default function DashboardPage() {
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadDashboard() {
    try {
      const [endpointResponse, logResponse] = await Promise.all([
        fetch(`${API}/admin/endpoints`),
        fetch(`${API}/admin/logs`),
      ]);

      if (!endpointResponse.ok || !logResponse.ok) {
        throw new Error("Erro ao carregar dashboard");
      }

      const endpointData = await endpointResponse.json();
      const logData = await logResponse.json();

      setEndpoints(endpointData);
      setLogs(logData);
    } catch (error) {
      console.error("Erro ao carregar dashboard:", error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  const activeEndpoints = endpoints.filter(
    (item) => item.active
  ).length;

  const errors = logs.filter(
    (log) =>
      (log.statusCode !== undefined && log.statusCode >= 400) ||
      log.outcome === "timeout-simulation"
  ).length;

  const stats = [
    {
      title: "Total de endpoints",
      value: endpoints.length,
      description: "Endpoints cadastrados",
      icon: "⌘",
      color: "blue",
    },
    {
      title: "Endpoints ativos",
      value: activeEndpoints,
      description: "Disponíveis para uso",
      icon: "✓",
      color: "green",
    },
    {
      title: "Requisições",
      value: logs.length,
      description: "Total de chamadas registradas",
      icon: "↗",
      color: "purple",
    },
    {
      title: "Falhas e erros",
      value: errors,
      description: "Requisições com falha",
      icon: "!",
      color: "orange",
    },
  ];

  function getMethodClass(method: string) {
    return `methodBadge method${method.toUpperCase()}`;
  }

  function getStatusClass(status?: number) {
    if (!status) return "statusNeutral";
    if (status >= 500) return "statusError";
    if (status >= 400) return "statusWarning";
    if (status >= 200 && status < 400) return "statusSuccess";
    return "statusNeutral";
  }

  function formatDate(date?: string) {
    if (!date) return "—";

    const parsed = new Date(date);

    if (isNaN(parsed.getTime())) return date;

    return parsed.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return (
    <main className="dashboardPage">

      {/* Cabeçalho */}
      <header className="dashboardHeader">
        <div>
          <div className="dashboardEyebrow">
            <span className="eyebrowDot" />
            VISÃO GERAL
          </div>

          <h1>Dashboard</h1>

          <p>
            Acompanhe o desempenho e a atividade das suas APIs simuladas.
          </p>
        </div>

        <button
          className="dashboardRefresh"
          onClick={loadDashboard}
          disabled={loading}
        >
          <span className={loading ? "refreshIcon spinning" : "refreshIcon"}>
            ↻
          </span>
          Atualizar dados
        </button>
      </header>

      {loading ? (
        <div className="dashboardLoading">
          <div className="loadingSpinner" />
          <p>Carregando informações...</p>
        </div>
      ) : (
        <>
          {/* Indicadores */}
          <section className="dashboardStats">
            {stats.map((stat) => (
              <article className="dashboardStat" key={stat.title}>
                <div className="statTop">
                  <span className="statTitle">{stat.title}</span>

                  <div className={`statIcon ${stat.color}`}>
                    {stat.icon}
                  </div>
                </div>

                <div className="statValue">
                  {stat.value.toLocaleString("pt-BR")}
                </div>

                <span className="statDescription">
                  {stat.description}
                </span>
              </article>
            ))}
          </section>

          {/* Requisições */}
          <section className="dashboardPanel">

            <div className="dashboardPanelHeader">
              <div>
                <h2>Requisições recentes</h2>
                <p>Últimas chamadas realizadas nas suas APIs.</p>
              </div>

              <span className="logCounter">
                {logs.length} registros
              </span>
            </div>

            {logs.length === 0 ? (
              <div className="dashboardEmpty">
                <div className="emptyIcon">↗</div>
                <h3>Nenhuma requisição registrada</h3>
                <p>
                  Quando suas APIs receberem chamadas, elas aparecerão aqui.
                </p>
              </div>
            ) : (
              <>
                <div className="dashboardTableWrapper">
                  <table className="dashboardTable">
                    <thead>
                      <tr>
                        <th>MÉTODO</th>
                        <th>ENDPOINT</th>
                        <th>CENÁRIO</th>
                        <th>STATUS</th>
                        <th>DURAÇÃO</th>
                        <th>DATA</th>
                      </tr>
                    </thead>

                    <tbody>
                      {logs.slice(0, 10).map((log, index) => (
                        <tr key={`${log.at ?? "log"}-${index}`}>
                          <td>
                            <span className={getMethodClass(log.method)}>
                              {log.method}
                            </span>
                          </td>

                          <td>
                            <span className="logPath">
                              {log.path}
                            </span>
                          </td>

                          <td>
                            <span className="logScenario">
                              {log.scenario}
                            </span>
                          </td>

                          <td>
                            <span className={`statusBadge ${getStatusClass(log.statusCode)}`}>
                              {log.statusCode ?? "—"}
                            </span>
                          </td>

                          <td>
                            <span className="logDuration">
                              {log.durationMs ?? "—"}
                              {log.durationMs !== undefined ? " ms" : ""}
                            </span>
                          </td>

                          <td>
                            <span className="logDate">
                              {formatDate(log.at)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="dashboardPanelFooter">
                  Exibindo as últimas {Math.min(logs.length, 10)} requisições
                </div>
              </>
            )}
          </section>
        </>
      )}

      <footer className="dashboardFooter">
        <span>Mock API Manager</span>
        <span>Armazenamento local em arquivos JSON</span>
      </footer>

    </main>
  );
}
