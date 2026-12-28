import React from 'react';
import type { OpenAPIDocument, OpenAPISchema } from './openapi.types';
import { resolveRef } from './openapi.helpers';

interface SchemaViewProps {
  doc: OpenAPIDocument | null;
  schema?: OpenAPISchema;
  depth?: number;
}

export const SchemaView: React.FC<SchemaViewProps> = ({ doc, schema, depth = 0 }) => {
  const resolved = resolveRef(doc, schema);
  if (!resolved) return <span className="api-docs__schema-empty">—</span>;

  if (resolved.oneOf || resolved.anyOf) {
    const variants = resolved.oneOf || resolved.anyOf || [];
    return (
      <div className="api-docs__schema">
        <span className="api-docs__schema-type">{resolved.oneOf ? 'oneOf' : 'anyOf'}</span>
        {variants.map((variant, idx) => (
          <div key={idx} className="api-docs__schema-variant">
            <SchemaView doc={doc} schema={variant} depth={depth + 1} />
          </div>
        ))}
      </div>
    );
  }

  if (resolved.allOf) {
    return (
      <div className="api-docs__schema">
        {resolved.allOf.map((part, idx) => (
          <SchemaView key={idx} doc={doc} schema={part} depth={depth + 1} />
        ))}
      </div>
    );
  }

  if (resolved.type === 'object' || resolved.properties) {
    const required = new Set(resolved.required || []);
    return (
      <div className="api-docs__schema api-docs__schema--object">
        {resolved.properties ? (
          Object.entries(resolved.properties).map(([name, prop]) => {
            const propResolved = resolveRef(doc, prop);
            return (
              <div key={name} className="api-docs__schema-prop">
                <div className="api-docs__schema-prop-head">
                  <code className="api-docs__schema-prop-name">{name}</code>
                  {required.has(name) && (
                    <span className="api-docs__required" title="Required field">
                      required
                    </span>
                  )}
                  {propResolved?.type && (
                    <span className="api-docs__schema-type">{propResolved.type}</span>
                  )}
                </div>
                {propResolved?.description && (
                  <p className="api-docs__schema-desc">{propResolved.description}</p>
                )}
                {propResolved?.enum && (
                  <p className="api-docs__schema-enum">
                    Enum: {propResolved.enum.map((v) => String(v)).join(', ')}
                  </p>
                )}
                {propResolved?.type === 'object' || propResolved?.type === 'array' ? (
                  <div className="api-docs__schema-nested">
                    <SchemaView doc={doc} schema={propResolved} depth={depth + 1} />
                  </div>
                ) : null}
              </div>
            );
          })
        ) : (
          <span className="api-docs__schema-empty">object</span>
        )}
      </div>
    );
  }

  if (resolved.type === 'array') {
    return (
      <div className="api-docs__schema api-docs__schema--array">
        <span className="api-docs__schema-type">array of</span>
        <SchemaView doc={doc} schema={resolved.items} depth={depth + 1} />
      </div>
    );
  }

  return (
    <span className="api-docs__schema-type">
      {resolved.type || 'any'}
      {resolved.format ? ` (${resolved.format})` : ''}
    </span>
  );
};

/* ------------------------------------------------------------------ */
/* Try it panel                                                        */
/* ------------------------------------------------------------------ */

