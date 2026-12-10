"use client";

import { useEffect, useState } from "react";
import type { ResponseConfig } from "../../types/endpoint";
import "./response-editor.css";
 

type Props = {
  responses: Record<string, ResponseConfig>;
  onChange: (responses: Record<string, ResponseConfig>) => void;
};

export default function ResponseEditor({ responses, onChange }: Props) {
  const [newName, setNewName] = useState("");
  const [jsonDrafts, setJsonDrafts] = useState<Record<string, string>>({});
  const [jsonErrors, setJsonErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setJsonDrafts((current) => {
      const next = { ...current };

      Object.entries(responses).forEach(([name, config]) => {
        if (!(name in next)) {
          next[name] = JSON.stringify(config.body ?? {}, null, 2);
        }
      });

      Object.keys(next).forEach((name) => {
        if (!(name in responses)) {
          delete next[name];
        }
      });

      return next;
    });
  }, [responses]);

  function updateResponse(name: string, key: string, value: any) {
    onChange({
      ...responses,
      [name]: {
        ...responses[name],
        [key]: value,
      },
    });
  }

  function updateJson(name: string, value: string) {
    setJsonDrafts((current) => ({
      ...current,
      [name]: value,
    }));

    try {
      const body = JSON.parse(value);

      setJsonErrors((current) => {
        const next = { ...current };
        delete next[name];
        return next;
      });

      updateResponse(name, "body", body);
    } catch {
      setJsonErrors((current) => ({
        ...current,
        [name]: "JSON inválido. Verifique a estrutura.",
      }));
    }
  }

  function addResponse() {
    const name = newName.trim().toLowerCase().replace(/\s+/g, "_");

    if (!name) return;

    if (!/^[a-z0-9_-]+$/.test(name)) {
      alert("Use apenas letras minúsculas, números, _ ou -.");
      return;
    }

    if (responses[name]) {
      alert("Já existe um Response com esse nome.");
      return;
    }

    onChange({
      ...responses,
      [name]: {
        statusCode: 200,
        delay: 0,
        contentType: "application/json; charset=utf-8",
        body: {
          message: "Resposta personalizada",
        },
      },
    });

    setNewName("");
  }

  function removeResponse(name: string) {
    if (["success", "error", "timeout"].includes(name)) {
      alert("Os cenários padrão não podem ser removidos.");
      return;
    }

    if (!window.confirm(`Excluir o Response "${name}"?`)) {
      return;
    }

    const updated = { ...responses };
    delete updated[name];

    onChange(updated);
  }

  return (
    <div className="responseEditor">
      <div className="responseEditorList">
        {Object.entries(responses).map(([name, config]) => {
          const isTimeout = name === "timeout";
          const isDefault = ["success", "error", "timeout"].includes(name);

          return (
            <section className="responseCard" key={name}>
              <div className="responseCardHeader">
                <div>
                  <div className="responseName">
                    <b>{name}</b>
                    {isDefault && (
                      <span className="responseDefault">Padrão</span>
                    )}
                  </div>

                  <small>
                    {isTimeout ? "Timeout simulado" : `${name}.json`}
                  </small>
                </div>

                <div className="responseHeaderActions">
                  {!isTimeout && (
                    <span className="responseStatus">
                      HTTP {config.statusCode ?? 200}
                    </span>
                  )}

                  {!isDefault && (
                    <button
                      type="button"
                      className="link danger"
                      onClick={() => removeResponse(name)}
                    >
                      Excluir
                    </button>
                  )}
                </div>
              </div>

              <div className="responseFields">
                {isTimeout ? (
                  <label>
                    Tempo de espera (ms)
                    <input
                      type="number"
                      min="0"
                      value={config.delay}
                      onChange={(e) =>
                        updateResponse(name, "delay", Number(e.target.value))
                      }
                    />
                  </label>
                ) : (
                  <>
                    <div className="responseGrid">
                      <label>
                        Status HTTP
                        <input
                          type="number"
                          min="100"
                          max="599"
                          value={config.statusCode ?? 200}
                          onChange={(e) =>
                            updateResponse(
                              name,
                              "statusCode",
                              Number(e.target.value),
                            )
                          }
                        />
                      </label>

                      <label>
                        Delay (ms)
                        <input
                          type="number"
                          min="0"
                          value={config.delay}
                          onChange={(e) =>
                            updateResponse(
                              name,
                              "delay",
                              Number(e.target.value),
                            )
                          }
                        />
                      </label>
                    </div>
                    <div className="responseBodyHeader">
                      <label htmlFor={`contentType-${name}`}>
                        Formato da resposta
                      </label>

                      <select
                        id={`contentType-${name}`}
                        className="responseFormatSelect"
                        value={
                          config.contentType ||
                          "application/json; charset=utf-8"
                        }
                        onChange={(e) =>
                          updateResponse(name, "contentType", e.target.value)
                        }
                      >
                        <option value="application/json; charset=utf-8">
                          JSON
                        </option>
                        <option value="application/xml; charset=utf-8">
                          XML
                        </option>
                      </select>
                    </div>

                    <label className="responseBodyLabel">
                      Body{" "}
                      {config.contentType?.includes("xml") ? "XML" : "JSON"}
                      <textarea
                        spellCheck={false}
                        rows={10}
                        value={
                          config.contentType?.includes("xml")
                            ? String(config.body ?? "")
                            : (jsonDrafts[name] ??
                              JSON.stringify(config.body ?? {}, null, 2))
                        }
                        onChange={(e) => {
                          if (config.contentType?.includes("xml")) {
                            updateResponse(name, "body", e.target.value);
                          } else {
                            updateJson(name, e.target.value);
                          }
                        }}
                      />
                    </label>
                    {jsonErrors[name] && (
                      <p className="jsonError">{jsonErrors[name]}</p>
                    )}
                  </>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <div className="addResponse">
        <div>
          <h4>Adicionar Response personalizado</h4>
          <p>Crie novos cenários para este endpoint.</p>
        </div>

        <div className="addResponseFields">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Ex.: cliente_nao_encontrado"
          />

          <button
            type="button"
            className="secondary"
            onClick={addResponse}
            disabled={!newName.trim()}
          >
            + Adicionar Response
          </button>
        </div>
      </div>
    </div>
  );
}
