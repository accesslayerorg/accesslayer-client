import type { HttpMethod } from './openapi.types';

export const HTTP_METHODS: HttpMethod[] = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'];

export const METHOD_COLORS: Record<HttpMethod, string> = {
  get: '#0b7285',
  post: '#2b8a3e',
  put: '#e67700',
  patch: '#9c36b5',
  delete: '#c92a2a',
  head: '#495057',
  options: '#495057',
};

export const API_KEY_PLACEHOLDER = '<YOUR_API_KEY>';

