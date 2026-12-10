const OWNER = process.env.GITHUB_OWNER || "";
const REPO = process.env.GITHUB_REPO || "";
const BRANCH = process.env.GITHUB_BRANCH || "mock-data";
const DATA_DIR = process.env.GITHUB_DATA_DIR || "data";
const TOKEN = process.env.GITHUB_TOKEN || "";

const BASE_URL = `https://api.github.com/repos/${OWNER}/${REPO}/contents`;

type GitHubFile = {
  name: string;
  path: string;
  sha: string;
  type: "file" | "dir";
  content?: string;
};

function validatePath(filePath: string) {
  const parts = filePath.replace(/\\/g, "/").split("/");

  if (
    !filePath ||
    filePath.startsWith("/") ||
    parts.some((part) => !part || part === "." || part === "..")
  ) {
    throw new Error("Caminho de arquivo inválido");
  }

  return parts.join("/");
}

function urlFor(filePath: string) {
  const fullPath = `${DATA_DIR}/${validatePath(filePath)}`;

  const encoded = fullPath.split("/").map(encodeURIComponent).join("/");

  return `${BASE_URL}/${encoded}`;
}

async function request(url: string, options: RequestInit = {}) {
  if (!TOKEN || !OWNER || !REPO) {
    throw new Error("Configurações do GitHub ausentes");
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...options.headers,
    },
  });

  return response;
}

export async function readFile(filePath: string) {
  const response = await request(
    `${urlFor(filePath)}?ref=${encodeURIComponent(BRANCH)}`,
  );

  if (response.status === 404) return null;

  if (!response.ok) {
    throw new Error(`Erro ao ler arquivo no GitHub: ${response.status}`);
  }

  const file = await response.json();

  if (typeof file.content !== "string") {
    throw new Error(`Conteúdo indisponível: ${filePath}`);
  }

  return Buffer.from(file.content, "base64").toString("utf8");
}

export async function listDirectory(directory = "") {
  const base = DATA_DIR;

  const fullPath = directory ? `${base}/${validatePath(directory)}` : base;

  const encoded = fullPath.split("/").map(encodeURIComponent).join("/");

  const response = await request(
    `${BASE_URL}/${encoded}?ref=${encodeURIComponent(BRANCH)}`,
  );

  if (response.status === 404) return [];

  if (!response.ok) {
    throw new Error(`Erro ao listar diretório no GitHub: ${response.status}`);
  }

  const files = await response.json();

  if (!Array.isArray(files)) {
    throw new Error(`O caminho não é um diretório: ${directory}`);
  }

  return files as GitHubFile[];
}

export async function writeFile(filePath: string, content: string) {
  const url = urlFor(filePath);

  // Consulta o SHA atual para criar ou atualizar.
  const currentResponse = await request(
    `${url}?ref=${encodeURIComponent(BRANCH)}`,
  );

  let sha: string | undefined;

  if (currentResponse.ok) {
    const current = await currentResponse.json();
    sha = current.sha;
  } else if (currentResponse.status !== 404) {
    throw new Error(`Erro ao consultar arquivo: ${currentResponse.status}`);
  }

  const body = {
    message: `Atualização de ${filePath}`,
    content: Buffer.from(content, "utf8").toString("base64"),
    branch: BRANCH,
    ...(sha ? { sha } : {}),
  };

  const response = await request(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const detail = await response.text();

    throw new Error(`Erro ao salvar no GitHub (${response.status}): ${detail}`);
  }

  return response.json();
}

export async function appendFile(filePath: string, content: string) {
  const url = urlFor(filePath);
  const maxAttempts = 5;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const currentResponse = await request(
      `${url}?ref=${encodeURIComponent(BRANCH)}`,
    );

    let previous = "";
    let sha: string | undefined;

    if (currentResponse.ok) {
      const current = await currentResponse.json();
      sha = current.sha;

      if (typeof current.content === "string") {
        previous = Buffer.from(current.content, "base64").toString("utf8");
      }
    } else if (currentResponse.status !== 404) {
      throw new Error(`Erro ao consultar arquivo: ${currentResponse.status}`);
    }

    const response = await request(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: `Adição de conteúdo em ${filePath}`,
        content: Buffer.from(previous + content, "utf8").toString("base64"),
        branch: BRANCH,
        ...(sha ? { sha } : {}),
      }),
    });

    if (response.ok) {
      return response.json();
    }

    if (![409, 422].includes(response.status) || attempt === maxAttempts) {
      const detail = await response.text();

      throw new Error(
        `Erro ao adicionar conteúdo no GitHub (${response.status}): ${detail}`,
      );
    }

    await new Promise((resolve) => setTimeout(resolve, attempt * 200));
  }

  throw new Error("Não foi possível adicionar conteúdo após várias tentativas");
}

export async function deleteFile(filePath: string) {
  const url = urlFor(filePath);

  const currentResponse = await request(
    `${url}?ref=${encodeURIComponent(BRANCH)}`,
  );

  if (currentResponse.status === 404) return;

  if (!currentResponse.ok) {
    throw new Error(
      `Erro ao consultar arquivo para exclusão: ${currentResponse.status}`,
    );
  }

  const current = await currentResponse.json();

  const response = await request(url, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: `Exclusão de ${filePath}`,
      sha: current.sha,
      branch: BRANCH,
    }),
  });

  if (!response.ok) {
    throw new Error(`Erro ao excluir arquivo: ${response.status}`);
  }
}

export async function deleteDirectory(directory: string) {
  const files = await listDirectory(directory);

  for (const file of files) {
    const relativePath = `${directory}/${file.name}`;

    if (file.type === "dir") {
      await deleteDirectory(relativePath);
    } else {
      await deleteFile(relativePath);
    }
  }
}
