import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const app = express();
const PORT = Number(process.env.PORT || 4000);
const HOST = process.env.HOST || "0.0.0.0";
const ROOT = process.env.DATA_DIR || path.resolve(process.cwd(), "../../data");
const ENDPOINTS_DIR = path.join(ROOT, "endpoints");
const LOGS_DIR = path.join(ROOT, "logs");

type ResponseConfig = {
  statusCode?: number;
  file?: string;
  delay: number;
  contentType?: string;
};

type EndpointConfig = {
  id: string;
  name: string;
  method: string;
  path: string;
  description?: string;
  active: boolean;
  defaultScenario: string;
  responses: Record<string, ResponseConfig>;
  createdAt: string;
  updatedAt: string;
};

app.use(cors());
app.use(express.json({ limit: "2mb" }));

async function ensureStorage() {
  await fs.mkdir(ENDPOINTS_DIR, { recursive: true });
  await fs.mkdir(LOGS_DIR, { recursive: true });
}
function safeId(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);
}
function safeScenario(value: string) {
  const scenario = value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]/g, "_");

  if (!/^[a-z0-9_-]+$/.test(scenario)) {
    throw new Error(`Nome de cenário inválido: ${value}`);
  }

  return scenario;
}
function endpointDir(id: string) {
  return path.join(ENDPOINTS_DIR, safeId(id));
}
async function readConfig(id: string): Promise<EndpointConfig> {
  return JSON.parse(
    await fs.readFile(path.join(endpointDir(id), "config.json"), "utf8"),
  ) as EndpointConfig;
}
async function listConfigs(): Promise<EndpointConfig[]> {
  const dirs = await fs.readdir(ENDPOINTS_DIR, { withFileTypes: true });
  const items: EndpointConfig[] = [];
  for (const dir of dirs)
    if (dir.isDirectory()) {
      try {
        items.push(await readConfig(dir.name));
      } catch {
        /* ignore incomplete/corrupt records */
      }
    }
  return items.sort((a, b) => a.name.localeCompare(b.name));
}
async function atomicWrite(file: string, content: string) {
  const temp = `${file}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(temp, content, "utf8");
  await fs.rename(temp, file);
}
async function saveConfig(config: EndpointConfig) {
  const dir = endpointDir(config.id);
  await fs.mkdir(dir, { recursive: true });
  await atomicWrite(
    path.join(dir, "config.json"),
    JSON.stringify(config, null, 2),
  );
}
async function logRequest(entry: Record<string, unknown>) {
  const line = JSON.stringify(entry) + "\n";
  await fs
    .appendFile(path.join(LOGS_DIR, "requests.jsonl"), line, "utf8")
    .catch(() => undefined);
}
function normalizePath(value: string) {
  if (!value.startsWith("/")) value = `/${value}`;
  return value.replace(/\/{2,}/g, "/").replace(/\/$/, "") || "/";
}
function matchesRoute(pattern: string, actual: string): boolean {
  const a = normalizePath(pattern).split("/");
  const b = normalizePath(actual).split("/");
  return (
    a.length === b.length &&
    a.every((part, i) => part.startsWith(":") || part === b[i])
  );
}
function validateConfig(body: any) {
  if (!body || typeof body.name !== "string" || !body.name.trim())
    return "Nome é obrigatório";
  if (
    typeof body.method !== "string" ||
    !/^(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)$/i.test(body.method)
  )
    return "Método HTTP inválido";
  if (
    typeof body.path !== "string" ||
    !body.path.trim() ||
    !body.path.startsWith("/")
  )
    return "Path deve começar com /";
  return null;
}

// API administrativa
app.get("/admin/health", (_req, res) =>
  res.json({ status: "ok", storage: ROOT }),
);

// OpenAPI gerado dinamicamente a partir dos endpoints armazenados em disco.
app.get("/admin/openapi.json", async (_req, res, next) => {
  try {
    const endpoints = await listConfigs();
    const paths: Record<string, any> = {};
    for (const endpoint of endpoints) {
      const openApiPath = endpoint.path.replace(/:([A-Za-z0-9_]+)/g, "{$1}");
      const method = endpoint.method.toLowerCase();
      const pathParams = [...endpoint.path.matchAll(/:([A-Za-z0-9_]+)/g)].map(
        (match) => ({
          name: match[1],
          in: "path",
          required: true,
          schema: { type: "string", example: "1" },
          description: `Valor do parâmetro ${match[1]}`,
        }),
      );
      const responses: Record<string, any> = {};
      for (const scenario of ["success", "error"] as const) {
        const config = endpoint.responses[scenario];
        let example: unknown = {};
        try {
          if (config?.file) {
            example = JSON.parse(
              await fs.readFile(
                path.join(endpointDir(endpoint.id), config.file),
                "utf8",
              ),
            );
          }
        } catch {
          /* mantém exemplo vazio */
        }
        const statusCode =
          config?.statusCode ?? (scenario === "success" ? 200 : 400);

        responses[String(statusCode)] = {
          description:
            scenario === "success"
              ? "Resposta de sucesso"
              : "Resposta de erro simulada",
          content: {
            "application/json": {
              schema: { type: "object", additionalProperties: true },
              example,
            },
          },
        };
      }
      responses["504"] = {
        description: `Timeout simulado após ${endpoint.responses.timeout.delay} ms`,
      };
      const operation = {
        operationId: endpoint.id,
        summary: endpoint.name,
        description: endpoint.description || endpoint.name,
        deprecated: !endpoint.active,
        parameters: [
          ...pathParams,
          {
            name: "X-Mock-Scenario",
            in: "header",
            required: false,
            description: `Seleciona o cenário. Padrão: ${endpoint.defaultScenario}. Valores: success, error ou timeout.`,
            schema: {
              type: "string",
              enum: ["success", "error", "timeout"],
              default: endpoint.defaultScenario,
            },
          },
        ],
        ...(["POST", "PUT", "PATCH"].includes(endpoint.method)
          ? {
              requestBody: {
                required: false,
                content: {
                  "application/json": {
                    schema: { type: "object", additionalProperties: true },
                    example: { exemplo: true },
                  },
                },
              },
            }
          : {}),
        responses,
      };
      paths[openApiPath] = paths[openApiPath] || {};
      paths[openApiPath][method] = operation;
    }
    res.json({
      openapi: "3.0.3",
      info: {
        title: "Mock API Manager",
        version: "1.0.0",
        description:
          "Documentação gerada automaticamente a partir dos mocks cadastrados.",
      },
      servers: [
        {
          url: "http://localhost:4000/mock",
          description: "Servidor local de mocks",
        },
      ],
      paths,
    });
  } catch (e) {
    next(e);
  }
});
app.get("/admin/endpoints", async (_req, res, next) => {
  try {
    res.json(await listConfigs());
  } catch (e) {
    next(e);
  }
});
app.post("/admin/endpoints", async (req, res, next) => {
  try {
    const error = validateConfig(req.body);

    if (error) {
      return res.status(400).json({ message: error });
    }

    const id = safeId(req.body.id || req.body.name) || crypto.randomUUID();

    if ((await listConfigs()).some((x) => x.id === id)) {
      return res.status(409).json({
        message: "Já existe um endpoint com esse identificador",
      });
    }

    const now = new Date().toISOString();
    const inputResponses = req.body.responses || {};

    const responses: Record<string, ResponseConfig> = {};

    // Mantém os cenários obrigatórios
    const scenarios = {
      success: {
        statusCode: 200,
        delay: 0,
        body: { message: "Mock success" },
      },
      error: {
        statusCode: 500,
        delay: 0,
        body: { message: "Mock error" },
      },
      ...inputResponses,
    };

    for (const [name, value] of Object.entries(scenarios)) {
      const scenario = safeScenario(name);
      const config = value as any;

      if (scenario === "timeout") {
        responses.timeout = {
          delay: Number(config.delay ?? 30000),
        };

        continue;
      }

      const file = `${scenario}.json`;

      responses[scenario] = {
        statusCode: Number(config.statusCode ?? 200),
        file,
        delay: Number(config.delay ?? 0),
        contentType:
          config.contentType || "application/json; charset=utf-8",
      };
    }

    const config: EndpointConfig = {
      id,
      name: req.body.name.trim(),
      method: req.body.method.toUpperCase(),
      path: normalizePath(req.body.path),
      description: req.body.description || "",
      active: req.body.active !== false,
      defaultScenario: responses[req.body.defaultScenario]
        ? req.body.defaultScenario
        : "success",
      responses,
      createdAt: now,
      updatedAt: now,
    };

    const dir = endpointDir(id);

    await fs.mkdir(dir, { recursive: true });

    // Cria um arquivo JSON para cada cenário
    for (const [name, response] of Object.entries(scenarios)) {
      const scenario = safeScenario(name);

      if (scenario === "timeout") continue;

      await atomicWrite(
        path.join(dir, `${scenario}.json`),
        JSON.stringify((response as any).body ?? {}, null, 2),
      );
    }

    await saveConfig(config);

    res.status(201).json(config);
  } catch (e) {
    next(e);
  }
});
app.get("/admin/endpoints/:id", async (req, res) => {
  try {
    const config = await readConfig(req.params.id);

    const responseBodies: Record<string, unknown> = {};

    for (const [scenario, response] of Object.entries(config.responses)) {
      if (scenario === "timeout" || !response.file) continue;

      responseBodies[scenario] = JSON.parse(
        await fs.readFile(
          path.join(endpointDir(config.id), response.file),
          "utf8",
        ),
      );
    }

    res.json({
      ...config,
      responseBodies,
    });
  } catch {
    res.status(404).json({
      message: "Endpoint não encontrado",
    });
  }
});
app.put("/admin/endpoints/:id", async (req, res, next) => {
  try {
    const old = await readConfig(req.params.id);

    const merged: EndpointConfig = {
      ...old,
      ...req.body,
      id: old.id,
      method: String(req.body.method || old.method).toUpperCase(),
      path: normalizePath(req.body.path || old.path),
      updatedAt: new Date().toISOString(),
    };

    const error = validateConfig(merged);

    if (error) {
      return res.status(400).json({ message: error });
    }

    if (req.body.responses) {
      const newResponses: Record<string, ResponseConfig> = {};

      for (const [name, value] of Object.entries(req.body.responses)) {
        const scenario = safeScenario(name);
        const response = value as any;

        if (scenario === "timeout") {
          newResponses.timeout = {
            delay: Number(
              response.delay ?? old.responses.timeout?.delay ?? 30000,
            ),
          };

          continue;
        }

        const file = `${scenario}.json`;
        const oldResponse = old.responses[scenario];

        let body = response.body;

        // Se não veio um body novo, preserva o arquivo anterior
        if (body === undefined && oldResponse?.file) {
          body = JSON.parse(
            await fs.readFile(
              path.join(endpointDir(old.id), oldResponse.file),
              "utf8",
            ),
          );
        }

        await atomicWrite(
          path.join(endpointDir(old.id), file),
          JSON.stringify(body ?? {}, null, 2),
        );

        newResponses[scenario] = {
          statusCode: Number(
            response.statusCode ?? oldResponse?.statusCode ?? 200,
          ),
          file,
          delay: Number(response.delay ?? oldResponse?.delay ?? 0),
          contentType:
            response.contentType ||
            oldResponse?.contentType ||
            "application/json; charset=utf-8",
        };
      }

      // Remove arquivos de cenários personalizados que foram excluídos
      for (const [name, response] of Object.entries(old.responses)) {
        if (name === "timeout" || !response.file) continue;

        if (!newResponses[name]) {
          await fs.rm(path.join(endpointDir(old.id), response.file), {
            force: true,
          });
        }
      }

      merged.responses = newResponses;

      if (!merged.responses[merged.defaultScenario]) {
        merged.defaultScenario = "success";
      }
    }

    await saveConfig(merged);

    res.json(merged);
  } catch (e) {
    next(e);
  }
});
app.delete("/admin/endpoints/:id", async (req, res) => {
  try {
    await fs.rm(endpointDir(req.params.id), { recursive: true, force: true });
    res.status(204).end();
  } catch {
    res.status(500).json({ message: "Não foi possível excluir o endpoint" });
  }
});
app.get("/admin/logs", async (_req, res) => {
  try {
    const raw = await fs.readFile(
      path.join(LOGS_DIR, "requests.jsonl"),
      "utf8",
    );
    const rows = raw
      .trim()
      .split("\n")
      .filter(Boolean)
      .slice(-200)
      .reverse()
      .map((line) => {
        try {
          return JSON.parse(line);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
    res.json(rows);
  } catch {
    res.json([]);
  }
});

// Motor de execução: /mock/*
app.use("/mock", async (req: Request, res: Response, next: NextFunction) => {
  const started = Date.now();
  try {
    const requestedPath = normalizePath(req.path);
    const endpoints = await listConfigs();
    const endpoint = endpoints.find(
      (e) =>
        e.active &&
        e.method === req.method &&
        matchesRoute(e.path, requestedPath),
    );
    if (!endpoint)
      return res.status(404).json({
        message: "Mock endpoint não encontrado",
        method: req.method,
        path: requestedPath,
      });
    const headerScenario = String(
      req.header("X-Mock-Scenario") || "",
    ).toLowerCase();

    const scenario = endpoint.responses[headerScenario]
      ? headerScenario
      : endpoint.defaultScenario;

    if (scenario === "timeout") {
      await logRequest({
        at: new Date().toISOString(),
        endpointId: endpoint.id,
        method: req.method,
        path: requestedPath,
        scenario,
        outcome: "timeout-simulation",
        durationMs: endpoint.responses.timeout.delay,
      });
      return setTimeout(() => {
        if (!res.headersSent && !res.destroyed)
          res.status(504).json({
            message: "Mock timeout",
            delay: endpoint.responses.timeout.delay,
          });
      }, endpoint.responses.timeout.delay);
    }
    const responseConfig = endpoint.responses[scenario];

    if (!responseConfig?.file || responseConfig.statusCode == null) {
      return res.status(404).json({
        message: `Cenário '${scenario}' não encontrado ou inválido`,
      });
    }

    const storedBody = await fs.readFile(
  path.join(endpointDir(endpoint.id), responseConfig.file),
  "utf8"
);

const contentType =
  responseConfig.contentType ||
  "application/json; charset=utf-8";

const body = contentType.toLowerCase().includes("xml")
  ? JSON.parse(storedBody)
  : storedBody;

if (responseConfig.delay > 0) {
  await new Promise((resolve) =>
    setTimeout(resolve, responseConfig.delay)
  );
}

await logRequest({
  at: new Date().toISOString(),
  endpointId: endpoint.id,
  method: req.method,
  path: requestedPath,
  scenario,
  statusCode: responseConfig.statusCode,
  contentType,
  durationMs: Date.now() - started,
});

res.status(responseConfig.statusCode)
  .setHeader("Content-Type", contentType);

return res.send(body);
  } catch (e) {
    next(e);
  }
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ message: "Erro interno do Mock API Manager" });
});

ensureStorage().then(() =>
  app.listen(PORT, HOST, () => {
    console.log(`Mock API Manager backend: http://${HOST}:${PORT}`);
    console.log(`Storage: ${ROOT}`);
  }),
);
