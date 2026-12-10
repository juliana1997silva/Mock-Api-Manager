
export type ResponseConfig = {
  statusCode?: number;
  delay: number;
  contentType: string;
  body?: any;
};

export type Endpoint = {
  id: string;
  name: string;
  method: string;
  path: string;
  active: boolean;
  defaultScenario: string;
  description?: string;
  responses: Record<string, ResponseConfig>;
   responseBodies?: Record<string, unknown>;
};

export type TestResult = {
  status: number;
  duration: number;
  body: string;
  headers: Record<string, string>;
};

export type ResponseFormat = "json" | "xml";

export type EndpointResponse = {
  id: string;
  name: string;
  scenario: string;
  format: ResponseFormat;
  statusCode: number;
  body: string;
};