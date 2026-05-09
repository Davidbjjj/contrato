export interface OAS {
  openapi: string;
  info: {
    title: string;
    description?: string;
    version: string;
  };
  paths: {
    [key: string]: PathItem;
  };
  components?: {
    schemas?: {
      [key: string]: Schema;
    };
  };
}

export interface PathItem {
  summary?: string;
  description?: string;
  get?: Operation;
  put?: Operation;
  post?: Operation;
  delete?: Operation;
  options?: Operation;
  head?: Operation;
  patch?: Operation;
  trace?: Operation;
}

export interface Operation {
  tags?: string[];
  summary?: string;
  description?: string;
  operationId?: string;
  parameters?: Parameter[];
  requestBody?: RequestBody;
  responses: {
    [key: string]: Response;
  };
}

export interface Parameter {
  name: string;
  in: "query" | "header" | "path" | "cookie";
  description?: string;
  required?: boolean;
  schema?: Schema;
}

export interface RequestBody {
  description?: string;
  content: {
    [key: string]: {
      schema: Schema;
    };
  };
  required?: boolean;
}

export interface Response {
  description: string;
  content?: {
    [key: string]: {
      schema: Schema;
    };
  };
}

export interface Schema {
  type?: string;
  properties?: {
    [key: string]: Schema;
  };
  items?: Schema;
  required?: string[];
  description?: string;
  example?: any;
  format?: string;
  enum?: any[];
  $ref?: string;
}

export type OasDiffType = "added" | "removed" | "modified" | "unchanged";

export interface OasNode {
  id: string;
  path: string[]; // Access path like ['paths', '/users', 'get']
  label: string;
  type: "path" | "operation" | "schema" | "field";
  data: any;
  diffType?: OasDiffType;
}
