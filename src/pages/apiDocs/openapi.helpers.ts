import type { OpenAPIDocument, OpenAPIMediaType, OpenAPIOperation, OpenAPISchema, OperationEntry } from './openapi.types';
import { API_KEY_PLACEHOLDER, HTTP_METHODS } from './openapi.constants';

export function resolveRef(doc: OpenAPIDocument | null, schema?: OpenAPISchema): OpenAPISchema | undefined {
  if (!schema) return undefined;
  if (schema.$ref && doc?.components?.schemas) {
    const name = schema.$ref.split('/').pop();
    if (name && doc.components.schemas[name]) {
      return doc.components.schemas[name];
    }
  }
  return schema;
}

export function schemaExample(doc: OpenAPIDocument | null, schema?: OpenAPISchema, depth = 0): unknown {
  if (!schema || depth > 6) return undefined;
  const resolved = resolveRef(doc, schema);
  if (!resolved) return undefined;
  if (resolved.example !== undefined) return resolved.example;
  if (resolved.default !== undefined) return resolved.default;
  if (resolved.enum && resolved.enum.length > 0) return resolved.enum[0];
  if (resolved.oneOf && resolved.oneOf.length > 0) return schemaExample(doc, resolved.oneOf[0], depth + 1);
  if (resolved.anyOf && resolved.anyOf.length > 0) return schemaExample(doc, resolved.anyOf[0], depth + 1);
  if (resolved.allOf && resolved.allOf.length > 0) {
    const merged: Record<string, unknown> = {};
    for (const part of resolved.allOf) {
      const value = schemaExample(doc, part, depth + 1);
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        Object.assign(merged, value as Record<string, unknown>);
      }
    }
    return merged;
  }
  switch (resolved.type) {
    case 'object':
      if (resolved.properties) {
        const obj: Record<string, unknown> = {};
        for (const [key, prop] of Object.entries(resolved.properties)) {
          obj[key] = schemaExample(doc, prop, depth + 1);
        }
        return obj;
      }
      return {};
    case 'array':
      return resolved.items ? [schemaExample(doc, resolved.items, depth + 1)] : [];
    case 'string':
      if (resolved.format === 'date-time') return new Date().toISOString();
      if (resolved.format === 'date') return new Date().toISOString().slice(0, 10);
      if (resolved.format === 'email') return 'user@example.com';
      if (resolved.format === 'uuid') return '00000000-0000-0000-0000-000000000000';
      return 'string';
    case 'integer':
    case 'number':
      return 0;
    case 'boolean':
      return true;
    default:
      return undefined;
  }
}

export function mediaTypeExample(doc: OpenAPIDocument | null, media?: OpenAPIMediaType): unknown {
  if (!media) return undefined;
  if (media.example !== undefined) return media.example;
  if (media.examples) {
    const first = Object.values(media.examples)[0];
    if (first && first.value !== undefined) return first.value;
  }
  return schemaExample(doc, media.schema);
}

export function pickJsonMedia(content?: Record<string, OpenAPIMediaType>): OpenAPIMediaType | undefined {
  if (!content) return undefined;
  if (content['application/json']) return content['application/json'];
  const key = Object.keys(content).find((k) => k.includes('json'));
  return key ? content[key] : Object.values(content)[0];
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function operationAnchor(entry: OperationEntry): string {
  return `${entry.method}-${slugify(entry.path)}`;
}

export function buildCurl(entry: OperationEntry, baseUrl: string, body: string, apiKey: string): string {
  const url = `${baseUrl}${entry.path}`;
  const lines = [`curl -X ${entry.method.toUpperCase()} '${url}'`];
  lines.push(`  -H 'Authorization: Bearer ${apiKey || API_KEY_PLACEHOLDER}'`);
  if (body) {
    lines.push(`  -H 'Content-Type: application/json'`);
    lines.push(`  -d '${body.replace(/'/g, "'\\''")}'`);
  }
  return lines.join(' \\\n');
}

export function buildTypeScript(entry: OperationEntry, baseUrl: string, body: string): string {
  const url = `${baseUrl}${entry.path}`;
  const init: string[] = [];
  init.push(`  method: '${entry.method.toUpperCase()}',`);
  init.push(`  headers: {`);
  init.push(`    Authorization: \`Bearer \${apiKey}\`,`);
  if (body) init.push(`    'Content-Type': 'application/json',`);
  init.push(`  },`);
  if (body) init.push(`  body: JSON.stringify(${body}),`);
  return [
    `const apiKey = process.env.API_KEY ?? '${API_KEY_PLACEHOLDER}';`,
    ``,
    `const response = await fetch('${url}', {`,
    ...init,
    `});`,
    ``,
    `const data = await response.json();`,
    `console.log(data);`,
  ].join('\n');
}

export function buildPython(entry: OperationEntry, baseUrl: string, body: string): string {
  const url = `${baseUrl}${entry.path}`;
  const lines: string[] = [];
  lines.push(`import os`);
  lines.push(`import requests`);
  lines.push(``);
  lines.push(`api_key = os.environ.get("API_KEY", "${API_KEY_PLACEHOLDER}")`);
  lines.push(``);
  lines.push(`response = requests.${entry.method}(`);
  lines.push(`    "${url}",`);
  lines.push(`    headers={"Authorization": f"Bearer {api_key}"},`);
  if (body) {
    lines.push(`    json=${body},`);
  }
  lines.push(`)`);
  lines.push(``);
  lines.push(`print(response.status_code)`);
  lines.push(`print(response.json())`);
  return lines.join('\n');
}

export function collectOperations(doc: OpenAPIDocument | null): OperationEntry[] {
  if (!doc?.paths) return [];
  const entries: OperationEntry[] = [];
  for (const [path, item] of Object.entries(doc.paths)) {
    if (!item) continue;
    for (const method of HTTP_METHODS) {
      const operation = item[method];
      if (!operation) continue;
      const tag = operation.tags && operation.tags.length > 0 ? operation.tags[0] : 'default';
      entries.push({
        id: `${method}-${path}`,
        method,
        path,
        tag,
        summary: operation.summary || operation.operationId || `${method.toUpperCase()} ${path}`,
        operation,
        pathParameters: [...(item.parameters || []), ...(operation.parameters || [])],
      });
    }
  }
  return entries;
}

export function rateLimitText(operation: OpenAPIOperation): string {
  const rl = operation['x-rate-limit'];
  if (!rl) return 'Standard rate limits apply.';
  if (typeof rl === 'string') return rl;
  const parts: string[] = [];
  if (rl.limit !== undefined) parts.push(`${rl.limit} requests`);
  if (rl.window) parts.push(`per ${rl.window}`);
  return parts.length > 0 ? parts.join(' ') : 'Standard rate limits apply.';
}

export function authText(operation: OpenAPIOperation, doc: OpenAPIDocument | null): string {
  const security = operation.security ?? [];
  if (security.length === 0) {
    return 'No authentication required.';
  }
  const schemes = doc?.components?.securitySchemes || {};
  const names = new Set<string>();
  for (const requirement of security) {
    for (const name of Object.keys(requirement)) {
      const scheme = schemes[name];
      if (scheme?.type === 'http' && scheme.scheme === 'bearer') {
        names.add('Bearer API key');
      } else if (scheme?.type === 'apiKey') {
        names.add(`API key (${scheme.in || 'header'}: ${scheme.name || 'X-API-Key'})`);
      } else if (scheme?.type === 'http') {
        names.add(`HTTP ${scheme.scheme || 'auth'}`);
      } else {
        names.add(name);
      }
    }
  }
  return names.size > 0 ? Array.from(names).join(', ') : 'Authentication required.';
}

