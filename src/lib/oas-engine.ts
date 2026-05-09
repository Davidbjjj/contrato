import { OAS, PathItem, Schema } from "@/src/types/oas";

/**
 * Merges a technical OAS into a base "Product" OAS.
 * It preserves documentation (summary, description) from the product
 * but uses technical structure (schemas, params) from the technical OAS.
 */
export function mergeOas(base: OAS, technical: OAS): OAS {
  if (!base || !base.paths) return technical || base;
  if (!technical || !technical.paths) return base;

  const result: OAS = JSON.parse(JSON.stringify(base));

  // Merge Paths
  for (const [pathKey, techPath] of Object.entries(technical.paths)) {
    if (!result.paths[pathKey]) {
      // New path - take everything but ideally we'd want to flag it
      result.paths[pathKey] = techPath;
    } else {
      const prodPath = result.paths[pathKey];
      // Sync operations
      const methods = ["get", "post", "put", "delete", "patch"] as const;
      methods.forEach((method) => {
        const techOp = techPath[method];
        const prodOp = prodPath[method];

        if (techOp) {
          if (prodOp) {
            // Keep documentation, take technicals
            prodPath[method] = {
              ...techOp,
              summary: prodOp.summary || techOp.summary,
              description: prodOp.description || techOp.description,
              // We could go deeper into parameters description etc.
            };
          } else {
            prodPath[method] = techOp;
          }
        }
      });
    }
  }

  // Merge Components/Schemas
  if (technical.components?.schemas) {
    if (!result.components) result.components = {};
    if (!result.components.schemas) result.components.schemas = {};

    for (const [schemaName, techSchema] of Object.entries(technical.components.schemas)) {
      if (!result.components.schemas[schemaName]) {
        result.components.schemas[schemaName] = techSchema;
      } else {
        const prodSchema = result.components.schemas[schemaName];
        // Merge schema properties but keep documentation
        result.components.schemas[schemaName] = mergeSchemas(prodSchema, techSchema);
      }
    }
  }

  return result;
}

function mergeSchemas(prod: Schema, tech: Schema): Schema {
  const merged: Schema = { ...tech };
  
  // Preserve top level documentation
  if (prod.description) merged.description = prod.description;

  if (tech.type === "object" && tech.properties && prod.properties) {
    merged.properties = { ...tech.properties };
    for (const [propName, techProp] of Object.entries(tech.properties)) {
      if (prod.properties[propName]) {
        merged.properties[propName] = mergeSchemas(prod.properties[propName], techProp);
      }
    }
  } else if (tech.type === "array" && tech.items && prod.items) {
    merged.items = mergeSchemas(prod.items, tech.items);
  }

  return merged;
}

export const MOCK_PRD_PRODUCT: OAS = {
  openapi: "3.0.0",
  info: {
    title: "Checkout API Product",
    version: "1.0.0",
    description: "The primary product for handling customer checkouts. This API includes all documentation for business rules."
  },
  paths: {
    "/checkout": {
      post: {
        summary: "Process a new checkout",
        description: "Initiates the checkout process for a basket. This requires a valid session and items in the basket.",
        responses: {
          "200": {
            description: "Checkout successful",
            content: { "application/json": { schema: { $ref: "#/components/schemas/CheckoutResponse" } } }
          }
        }
      }
    }
  },
  components: {
    schemas: {
      CheckoutResponse: {
        type: "object",
        description: "The response object after a successful checkout process.",
        properties: {
          orderId: { type: "string", description: "The unique identifier for the created order." },
          status: { type: "string", description: "Current state of the order." }
        }
      }
    }
  }
};

export const MOCK_TECH_API: OAS = {
  openapi: "3.0.0",
  info: {
    title: "Technical Checkout Service",
    version: "2.1.0"
  },
  paths: {
    "/checkout": {
      post: {
        parameters: [
          { name: "X-Trace-Id", in: "header", required: true, schema: { type: "string" } }
        ],
        requestBody: {
          content: { "application/json": { schema: { $ref: "#/components/schemas/CheckoutRequest" } } }
        },
        responses: {
          "200": {
            description: "OK",
            content: { "application/json": { schema: { $ref: "#/components/schemas/CheckoutResponse" } } }
          }
        }
      }
    },
    "/v2/validate-payment": {
      post: {
        summary: "validatePayment",
        responses: { "204": { description: "No Content" } }
      }
    }
  },
  components: {
    schemas: {
      CheckoutRequest: {
        type: "object",
        properties: {
          basketId: { type: "string" },
          paymentMethod: { type: "string" }
        }
      },
      CheckoutResponse: {
        type: "object",
        properties: {
          order_id: { type: "string" }, // Notice change from orderId to order_id
          status: { type: "string" },
          transaction_ref: { type: "string" } // New field
        }
      }
    }
  }
};
