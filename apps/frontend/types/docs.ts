export type Operation = {
  operationId: string;
  summary: string;
  description?: string;
  deprecated?: boolean;
  parameters?: Array<{ name: string; in: string; required?: boolean; description?: string; schema?: any }>;
  requestBody?: { required?: boolean; content?: { 'application/json'?: { example?: unknown } } };
  responses?: Record<string, { description: string; content?: { 'application/json'?: { example?: unknown } } }>;
};
export type Spec = { info: { title: string; version: string; description: string }; servers: Array<{ url: string; description?: string }>; paths: Record<string, Record<string, Operation>> };
