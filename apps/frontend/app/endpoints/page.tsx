"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { API } from "../../lib/api";
import type { Endpoint } from "../../types/endpoint";
import styles from "./page.module.css";


export default function EndpointsPage() {
  const router = useRouter();

  const [items, setItems] = useState<Endpoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  async function loadEndpoints() {
    try {
      setLoading(true);
      setMessage("");

      const response = await fetch(`${API}/admin/endpoints`);

      if (!response.ok) {
        throw new Error("Não foi possível carregar os endpoints.");
      }

      const data = await response.json();
      setItems(data);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Erro ao carregar endpoints."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEndpoints();
  }, []);

  function newEndpoint() {
    router.push("/endpoints/novo");
  }

  function editEndpoint(id: string) {
    router.push(`/endpoints/${id}`);
  }

  async function removeEndpoint(item: Endpoint) {
    const confirmed = window.confirm(
      `Deseja excluir o endpoint "${item.name}" e todos os seus responses?`
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `${API}/admin/endpoints/${item.id}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        throw new Error("Não foi possível excluir o endpoint.");
      }

      setMessage("Endpoint excluído com sucesso.");

      await loadEndpoints();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Erro ao excluir endpoint."
      );
    }
  }

  return (
    <div className="endpointsPage">

      <div className="endpointsToolbar">
        <div>
          <h2>Endpoints cadastrados</h2>
          <p>Gerencie suas APIs simuladas.</p>
        </div>

        <button
          className="primary"
          onClick={newEndpoint}
        >
          + Novo endpoint
        </button>
      </div>

      {message && (
        <div className="notice">
          {message}
          <button onClick={() => setMessage("")}>
            ×
          </button>
        </div>
      )}

      <section className="panel">
        <div className="panelHead">
          <h2>Lista de endpoints</h2>

          <div className="endpointActions">
            <span>{items.length} registros</span>

            <button
              className="link"
              onClick={loadEndpoints}
            >
              ↻ Atualizar
            </button>
          </div>
        </div>

        {loading ? (
          <div className="empty">
            Carregando endpoints...
          </div>
        ) : items.length === 0 ? (
          <div className="empty">
            <h3>Nenhum endpoint cadastrado</h3>
            <p>
              Clique em Novo endpoint para começar.
            </p>

            <button
              className="primary"
              onClick={newEndpoint}
            >
              + Criar primeiro endpoint
            </button>
          </div>
        ) : (
          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  <th>Endpoint</th>
                  <th>Método</th>
                  <th>Cenário Default</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>

              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <b>{item.name}</b>
                      <small>{item.path}</small>
                    </td>

                    <td>
                      <span className="method">
                        {item.method}
                      </span>
                    </td>
                    <td>
                      <span
                        className={
                          item.defaultScenario === "success"
                            ? styles.successBadge
                            : styles.errorBadge
                        }
                      >
                        {item.defaultScenario}
                      </span>
                    </td>

                    <td>
                      <span
                        className={
                          item.active
                            ? "status on"
                            : "status off"
                        }
                      >
                        {item.active ? "Ativo" : "Inativo"}
                      </span>
                    </td>

                    <td>
                      <button
                        className="link"
                        onClick={() => editEndpoint(item.id)}
                      >
                        Editar
                      </button>

                      <button
                        className="link danger"
                        onClick={() => removeEndpoint(item)}
                      >
                        Excluir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
