import React from 'react';
import type { OpenAPIDocument, OperationEntry } from './openapi.types';
import { METHOD_COLORS } from './openapi.constants';
import { authText, mediaTypeExample, operationAnchor, pickJsonMedia, rateLimitText } from './openapi.helpers';
import { SchemaView } from './SchemaView';
import { Snippets } from './Snippets';
import { TryItPanel } from './TryItPanel';

interface OperationCardProps {
  entry: OperationEntry;
  doc: OpenAPIDocument | null;
  baseUrl: string;
}

export const OperationCard: React.FC<OperationCardProps> = ({ entry, doc, baseUrl }) => {
  const anchor = operationAnchor(entry);
  const requestMedia = pickJsonMedia(entry.operation.requestBody?.content);
  const requestExample = mediaTypeExample(doc, requestMedia);
  const responses = entry.operation.responses || {};

  return (
    <section id={anchor} className="api-docs__operation" data-testid={`operation-${anchor}`}>
      <header className="api-docs__operation-head">
        <span
          className="api-docs__method"
          style={{ backgroundColor: METHOD_COLORS[entry.method] }}
        >
          {entry.method.toUpperCase()}
        </span>
        <code className="api-docs__path">{entry.path}</code>
        <a className="api-docs__anchor" href={`#${anchor}`} aria-label="Deep link">
          #
        </a>
      </header>
      <h3 className="api-docs__operation-title">{entry.summary}</h3>
      {entry.operation.description && (
        <p className="api-docs__operation-desc">{entry.operation.description}</p>
      )}

      <div className="api-docs__meta">
        <div className="api-docs__meta-item">
          <strong>Authentication:</strong> {authText(entry.operation, doc)}
        </div>
        <div className="api-docs__meta-item">
          <strong>Rate limit:</strong> {rateLimitText(entry.operation)}
        </div>
      </div>

      {entry.pathParameters.length > 0 && (
        <div className="api-docs__section">
          <h4>Parameters</h4>
          <table className="api-docs__table">
            <thead>
              <tr>
                <th>Name</th>
                <th>In</th>
                <th>Type</th>
                <th>Required</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {entry.pathParameters.map((param) => (
                <tr key={`${param.in}-${param.name}`}>
                  <td>
                    <code>{param.name}</code>
                  </td>
                  <td>{param.in}</td>
                  <td>{param.schema?.type || 'any'}</td>
                  <td>{param.required ? 'Yes' : 'No'}</td>
                  <td>{param.description || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {entry.operation.requestBody && (
        <div className="api-docs__section">
          <h4>
            Request body
            {entry.operation.requestBody.required && (
              <span className="api-docs__required">required</span>
            )}
          </h4>
          {entry.operation.requestBody.description && (
            <p className="api-docs__schema-desc">{entry.operation.requestBody.description}</p>
          )}
          <SchemaView doc={doc} schema={requestMedia?.schema} />
          {requestExample !== undefined && (
            <details className="api-docs__example">
              <summary>Example</summary>
              <pre className="api-docs__pre">{JSON.stringify(requestExample, null, 2)}</pre>
            </details>
          )}
        </div>
      )}

      <div className="api-docs__section">
        <h4>Responses</h4>
        {Object.entries(responses).map(([status, response]) => {
          const media = pickJsonMedia(response.content);
          const example = mediaTypeExample(doc, media);
          return (
            <div key={status} className="api-docs__response">
              <div className="api-docs__response-head">
                <code className="api-docs__status">{status}</code>
                <span>{response.description || ''}</span>
              </div>
              {media?.schema && <SchemaView doc={doc} schema={media.schema} />}
              {example !== undefined && (
                <details className="api-docs__example">
                  <summary>Example</summary>
                  <pre className="api-docs__pre">{JSON.stringify(example, null, 2)}</pre>
                </details>
              )}
            </div>
          );
        })}
      </div>

      <Snippets entry={entry} baseUrl={baseUrl} doc={doc} />
      <TryItPanel entry={entry} doc={doc} baseUrl={baseUrl} />
    </section>
  );
};

