"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { API } from "../../lib/api";
import type { Endpoint } from "../../types/endpoint";
import ResponseEditor from "./response-editor";

type Props = {
  mode: "create" | "edit";
  endpointId?: string;
};

const emptyForm = {
  name: "",
  method: "GET",
  path: "/api/v1/exemplo",
  description: "",
  active: true,
  defaultScenario: "success",
  responses: {
    success: {
      statusCode: 200,
      delay: 0,
      contentType: 'application/json; charset=utf-8',
      body: { message: "Sucesso" },
    },
    error: {
      statusCode: 500,
      delay: 0,
      contentType: 'application/json; charset=utf-8',
      body: { message: "Erro simulado" },
    },
    timeout: {
      delay: 30000,
    },
  },
};

export default function EndpointForm({ mode, endpointId }: Props) {
  const router = useRouter();

  const [form, setForm] = useState<any>(JSON.parse(JSON.stringify(emptyForm)));

  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const editing = mode === "edit";

  
useEffect(() => {
  if (mode === "create") {
    setForm(JSON.parse(JSON.stringify(emptyForm)));
    setLoading(false);
    setMessage("");
    return;
  }

  if (mode !== "edit" || !endpointId) {
    setLoading(false);
    return;
  }

  async function loadEndpoint() {
    try {
      setLoading(true);

      const response = await fetch(`${API}/admin/endpoints/${endpointId}`);

      if (!response.ok) {
        throw new Error("Não foi possível carregar o endpoint.");
      }

      const data: Endpoint & {
        responseBodies?: Record<string, any>;
      } = await response.json();

      setForm({
        ...emptyForm,
        ...data,
        responses: {
          ...emptyForm.responses,
          ...(data.responses || {}),
          success: {
            ...emptyForm.responses.success,
            ...data.responses?.success,
            body:
              data.responseBodies?.success ??
              data.responses?.success?.body ??
              emptyForm.responses.success.body,
          },
          error: {
            ...emptyForm.responses.error,
            ...data.responses?.error,
            body:
              data.responseBodies?.error ??
              data.responses?.error?.body ??
              emptyForm.responses.error.body,
          },
        },
      });
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Erro ao carregar endpoint."
      );
    } finally {
      setLoading(false);
    }
  }

  console.log('mode', mode)

  loadEndpoint();
}, [mode, endpointId]);


  function update(key: string, value: any) {
    setForm((current: any) => ({
      ...current,
      [key]: value,
    }));
  }
  function updateResponses(responses: Record<string, any>) {
    setForm((current: any) => ({
      ...current,
      responses,
      defaultScenario: responses[current.defaultScenario]
        ? current.defaultScenario
        : "success",
    }));
  }
  const updateResponseFormat = (scenario: string, contentType: string) => {
  setForm((f: any) => {
    const currentBody = f.responses[scenario].body;

    const body = contentType.includes('xml')
      ? typeof currentBody === 'string'
        ? currentBody
        : '<?xml version="1.0" encoding="UTF-8"?>\n<root>\n</root>'
      : typeof currentBody === 'string'
        ? { message: 'Resposta JSON' }
        : currentBody;

    return {
      ...f,
      responses: {
        ...f.responses,
        [scenario]: {
          ...f.responses[scenario],
          contentType,
          body
        }
      }
    };
  });
};

  async function save() {
    try {
      setSaving(true);
      setMessage("");

      const url = editing
        ? `${API}/admin/endpoints/${endpointId}`
        : `${API}/admin/endpoints`;

      const response = await fetch(url, {
        method: editing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Falha ao salvar endpoint.");
      }

      router.push("/endpoints");
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Erro ao salvar endpoint.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="formLoading">Carregando endpoint...</div>;
  }

  return (
    <div className="endpointFormPage">
      <div className="formToolbar">
        <div>
          <h2>{editing ? "Editar endpoint" : "Novo endpoint"}</h2>
          <p>Configure as informações da sua API simulada.</p>
        </div>

        <button className="secondary" onClick={() => router.push("/endpoints")}>
          Voltar
        </button>
      </div>

      {message && (
        <div className="notice">
          {message}
          <button onClick={() => setMessage("")}>×</button>
        </div>
      )}

      <section className="formSection">
        <div className="formSectionHeader">
          <div>
            <h3>Informações gerais</h3>
            <p>Defina os dados principais do endpoint.</p>
          </div>
        </div>

        <div className="formFields">
          <label>
            Nome do endpoint
            <input
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              placeholder="Ex.: Listar clientes"
            />
          </label>

          <div className="formGrid">
            <label>
              Método HTTP
              <select
                value={form.method}
                onChange={(e) => update("method", e.target.value)}
              >
                {["GET", "POST", "PUT", "PATCH", "DELETE"].map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Path
              <input
                value={form.path}
                onChange={(e) => update("path", e.target.value)}
                placeholder="/api/v1/clientes"
              />
            </label>
          </div>

          <label>
            Descrição
            <textarea
              rows={3}
              value={form.description || ""}
              onChange={(e) => update("description", e.target.value)}
              placeholder="Descreva a finalidade deste endpoint."
            />
          </label>

          <div className="formGrid">
            <label>
              Cenário padrão
              <select
                value={form.defaultScenario}
                onChange={(e) => update("defaultScenario", e.target.value)}
              >
                {Object.keys(form.responses || {}).map((scenario) => (
                  <option key={scenario} value={scenario}>
                    {scenario}
                  </option>
                ))}
              </select>
            </label>

            <label className="formCheckbox">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => update("active", e.target.checked)}
              />
              Endpoint ativo
            </label>
          </div>
        </div>
      </section>

      <section className="formSection">
        <div className="formSectionHeader">
          <div>
            <h3>Responses</h3>
            <p>Configure os cenários e suas respectivas respostas JSON.</p>
          </div>
        </div>

        <div className="responseSectionContent">
          <ResponseEditor
            responses={form.responses}
            onChange={updateResponses}
          />
        </div>
      </section>

      <div className="formFooter">
        <button className="secondary" onClick={() => router.push("/endpoints")}>
          Cancelar
        </button>

        <button
          className="primary"
          onClick={save}
          disabled={saving || !form.name.trim() || !form.path.trim()}
        >
          {saving
            ? "Salvando..."
            : editing
              ? "Salvar alterações"
              : "Criar endpoint"}
        </button>
      </div>
    </div>
  );
}
