
const API = process.env.NEXT_PUBLIC_API_URL || "https://mock-api-manager-backend.vercel.app/";

export async function apiFetch(path: string, options?: RequestInit) {
  const response = await fetch(`${API}${path}`, options);

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Erro ao comunicar com o backend.");
  }

  return response.json();
}

export { API };
