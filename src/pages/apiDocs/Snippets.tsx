import React, { useCallback, useMemo, useState } from 'react';
import type { OpenAPIDocument, OperationEntry } from './openapi.types';
import { buildCurl, buildPython, buildTypeScript, mediaTypeExample, pickJsonMedia } from './openapi.helpers';

interface SnippetsProps {
  entry: OperationEntry;
  baseUrl: string;
  doc: OpenAPIDocument | null;
}

export const Snippets: React.FC<SnippetsProps> = ({ entry, baseUrl, doc }) => {
  const [copied, setCopied] = useState<string | null>(null);
  const requestMedia = pickJsonMedia(entry.operation.requestBody?.content);
  const example = mediaTypeExample(doc, requestMedia);
  const body = example !== undefined ? JSON.stringify(example, null, 2) : '';

  const snippets = useMemo(
    () => [
      { id: 'curl', label: 'cURL', code: buildCurl(entry, baseUrl, body, '') },
      { id: 'ts', label: 'TypeScript', code: buildTypeScript(entry, baseUrl, body) },
      { id: 'py', label: 'Python', code: buildPython(entry, baseUrl, body) },
    ],
    [entry, baseUrl, body],
  );

  const handleCopy = useCallback(async (id: string, code: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = code;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(id);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied(null);
    }
  }, []);

  return (
    <div className="api-docs__snippets">
      {snippets.map((snippet) => (
        <div key={snippet.id} className="api-docs__snippet">
          <div className="api-docs__snippet-head">
            <span>{snippet.label}</span>
            <button
              type="button"
              className="api-docs__copy"
              onClick={() => {
                void handleCopy(snippet.id, snippet.code);
              }}
            >
              {copied === snippet.id ? 'Copied!' : snippet.id === 'curl' ? 'Copy as cURL' : 'Copy'}
            </button>
          </div>
          <pre className="api-docs__pre">{snippet.code}</pre>
        </div>
      ))}
    </div>
  );
};

