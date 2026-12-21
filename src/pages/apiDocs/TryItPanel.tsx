import React, { useCallback, useEffect, useState } from 'react';
import type { OpenAPIDocument, OperationEntry, TryItResult } from './openapi.types';
import { apiKeyService } from '../../services/apiKey.service';
import { API_KEY_PLACEHOLDER } from './openapi.constants';
import { mediaTypeExample, pickJsonMedia } from './openapi.helpers';

interface TryItPanelProps {
  entry: OperationEntry;
  doc: OpenAPIDocument | null;
  baseUrl: string;
}

export const TryItPanel: React.FC<TryItPanelProps> = ({ entry, doc, baseUrl }) => {
  const [apiKey, setApiKey] = useState<string>('');
  const [pathValues, setPathValues] = useState<Record<string, string>>({});
  const [queryValues, setQueryValues] = useState<Record<string, string>>({});
  const [body, setBody] = useState<string>('');
  const [result, setResult] = useState<TryItResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const requestMedia = pickJsonMedia(entry.operation.requestBody?.content);
  const requestExample = mediaTypeExample(doc, requestMedia);

  useEffect(() => {
    let cancelled = false;
    apiKeyService
      .getSelectedKey()
      .then((key) => {
        if (!cancelled) setApiKey(key || '');
      })
      .catch(() => {
        if (!cancelled) setApiKey('');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setResult(null);
    setError(null);
    setPathValues({});
    setQueryValues({});
    setBody(requestExample !== undefined ? JSON.stringify(requestExample, null, 2) : '');
  }, [entry.id, requestExample]);

  const pathParams = entry.pathParameters.filter((p) => p.in === 'path');
  const queryParams = entry.pathParameters.filter((p) => p.in === 'query');

  const buildUrl = useCallback(() => {
    let url = `${baseUrl}${entry.path}`;
    for (const param of pathParams) {
      const value = pathValues[param.name] ?? '';
      url = url.replace(`{${param.name}}`, encodeURIComponent(value));
    }
    const search = new URLSearchParams();
    for (const param of queryParams) {
      const value = queryValues[param.name];
      if (value !== undefined && value !== '') search.append(param.name, value);
    }
    const qs = search.toString();
    return qs ? `${url}?${qs}` : url;
  }, [baseUrl, entry.path, pathParams, queryParams, pathValues, queryValues]);

  const handleSend = useCallback(async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    const started = performance.now();
    try {
      const headers: Record<string, string> = {};
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
      const init: RequestInit = { method: entry.method.toUpperCase(), headers };
      if (body && entry.method !== 'get' && entry.method !== 'head') {
        headers['Content-Type'] = 'application/json';
        init.body = body;
      }
      const response = await fetch(buildUrl(), init);
      const text = await response.text();
      const responseHeaders: Array<[string, string]> = [];
      response.headers.forEach((value, key) => responseHeaders.push([key, value]));
      setResult({
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders,
        body: text,
        durationMs: Math.round(performance.now() - started),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  }, [apiKey, body, buildUrl, entry.method]);

  return (
    <div className="api-docs__tryit">
      <h4 className="api-docs__tryit-title">Try it</h4>

      <label className="api-docs__field">
        <span>API key</span>
        <input
          type="password"
          value={apiKey}
          placeholder={API_KEY_PLACEHOLDER}
          onChange={(e) => setApiKey(e.target.value)}
          autoComplete="off"
        />
      </label>

      {pathParams.map((param) => (
        <label key={`path-${param.name}`} className="api-docs__field">
          <span>
            {param.name} <em>(path)</em>
          </span>
          <input
            value={pathValues[param.name] ?? ''}
            onChange={(e) => setPathValues((prev) => ({ ...prev, [param.name]: e.target.value }))}
          />
        </label>
      ))}

      {queryParams.map((param) => (
        <label key={`query-${param.name}`} className="api-docs__field">
          <span>
            {param.name} <em>(query)</em>
          </span>
          <input
            value={queryValues[param.name] ?? ''}
            onChange={(e) => setQueryValues((prev) => ({ ...prev, [param.name]: e.target.value }))}
          />
        </label>
      ))}

      {entry.operation.requestBody && (
        <label className="api-docs__field">
          <span>Request body (JSON)</span>
          <textarea
            rows={8}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            spellCheck={false}
          />
        </label>
      )}

      <button
        type="button"
        className="api-docs__send"
        onClick={() => {
          void handleSend();
        }}
        disabled={loading}
      >
        {loading ? 'Sending…' : 'Send request'}
      </button>

      {error && (
        <div className="api-docs__tryit-error" role="alert">
          {error}
        </div>
      )}

      {result && (
        <div className="api-docs__tryit-result">
          <div className="api-docs__tryit-status">
            <strong>{result.status}</strong> {result.statusText}{' '}
            <span className="api-docs__tryit-duration">{result.durationMs} ms</span>
          </div>
          <details open>
            <summary>Headers</summary>
            <pre className="api-docs__pre">
              {result.headers.map(([k, v]) => `${k}: ${v}`).join('\n')}
            </pre>
          </details>
          <details open>
            <summary>Body</summary>
            <pre className="api-docs__pre">{result.body}</pre>
          </details>
        </div>
      )}
    </div>
  );
};

