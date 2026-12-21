import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { OpenAPIDocument, OperationEntry } from './apiDocs/openapi.types';
import { METHOD_COLORS } from './apiDocs/openapi.constants';
import { collectOperations, operationAnchor, slugify } from './apiDocs/openapi.helpers';
import { OperationCard } from './apiDocs/OperationCard';

const ApiDocsPage: React.FC = () => {
  const [doc, setDoc] = useState<OpenAPIDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    fetch('/v1/openapi.json', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Failed to load specification (HTTP ${response.status})`);
        }
        return (await response.json()) as OpenAPIDocument;
      })
      .then((data) => {
        setDoc(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load specification');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    load();
    return () => abortRef.current?.abort();
  }, [load, reloadToken]);

  const operations = useMemo(() => collectOperations(doc), [doc]);

  const baseUrl = useMemo(() => {
    const server = doc?.servers?.[0]?.url;
    if (server) return server.replace(/\/$/, '');
    return '';
  }, [doc]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return operations;
    return operations.filter(
      (op) =>
        op.path.toLowerCase().includes(term) ||
        op.summary.toLowerCase().includes(term) ||
        op.method.toLowerCase().includes(term),
    );
  }, [operations, search]);

  const grouped = useMemo(() => {
    const map = new Map<string, OperationEntry[]>();
    for (const op of filtered) {
      const list = map.get(op.tag) || [];
      list.push(op);
      map.set(op.tag, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const tagDescriptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const tag of doc?.tags || []) {
      if (tag.description) map.set(tag.name, tag.description);
    }
    return map;
  }, [doc]);

  const handleRetry = useCallback(() => {
    setReloadToken((t) => t + 1);
  }, []);

  if (loading) {
    return (
      <div className="api-docs" data-testid="api-docs-page">
        <div className="api-docs__loading">Loading API documentation…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="api-docs" data-testid="api-docs-page">
        <div className="api-docs__error" role="alert">
          <h2>Unable to load API documentation</h2>
          <p>{error}</p>
          <button type="button" className="api-docs__retry" onClick={handleRetry}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="api-docs" data-testid="api-docs-page">
      <aside className="api-docs__sidebar">
        <div className="api-docs__sidebar-head">
          <h1 className="api-docs__title">{doc?.info?.title || 'API Documentation'}</h1>
          {doc?.info?.version && (
            <span className="api-docs__version">v{doc.info.version}</span>
          )}
        </div>
        <input
          type="search"
          className="api-docs__search"
          placeholder="Search operations…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search operations"
        />
        <nav className="api-docs__nav">
          {grouped.length === 0 && (
            <p className="api-docs__nav-empty">No operations match your search.</p>
          )}
          {grouped.map(([tag, ops]) => (
            <div key={tag} className="api-docs__nav-group">
              <button
                type="button"
                className={`api-docs__nav-tag${activeTag === tag ? ' is-active' : ''}`}
                onClick={() => setActiveTag(activeTag === tag ? null : tag)}
              >
                {tag}
                <span className="api-docs__nav-count">{ops.length}</span>
              </button>
              {(activeTag === null || activeTag === tag) && (
                <ul className="api-docs__nav-list">
                  {ops.map((op) => (
                    <li key={op.id}>
                      <a href={`#${operationAnchor(op)}`} className="api-docs__nav-link">
                        <span
                          className="api-docs__nav-method"
                          style={{ color: METHOD_COLORS[op.method] }}
                        >
                          {op.method.toUpperCase()}
                        </span>
                        <span className="api-docs__nav-summary">{op.summary}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </nav>
      </aside>

      <main className="api-docs__main">
        {doc?.info?.description && (
          <p className="api-docs__intro">{doc.info.description}</p>
        )}
        {grouped.map(([tag, ops]) => (
          <div key={tag} className="api-docs__tag-section">
            <h2 className="api-docs__tag-title" id={`tag-${slugify(tag)}`}>
              {tag}
            </h2>
            {tagDescriptions.get(tag) && (
              <p className="api-docs__tag-desc">{tagDescriptions.get(tag)}</p>
            )}
            {ops.map((op) => (
              <OperationCard key={op.id} entry={op} doc={doc} baseUrl={baseUrl} />
            ))}
          </div>
        ))}
      </main>
    </div>
  );
};

export default ApiDocsPage;