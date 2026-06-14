import { getApiBaseUrlOrDefault } from './apiConfig';

export function getApiBaseUrl() {
  return getApiBaseUrlOrDefault();
}

export function getApiRootUrl() {
  return `${getApiBaseUrl()}/api`;
}

export function getAssetUrl(assetPath = '') {
  if (!assetPath) {
    return '';
  }

  if (/^https?:\/\//i.test(assetPath)) {
    return assetPath;
  }

  return `${getApiBaseUrl()}${assetPath.startsWith('/') ? assetPath : `/${assetPath}`}`;
}

export function getDocumentPreviewUrl(assetPath = '', previewPath = '') {
  const previewUrl = getAssetUrl(previewPath);

  if (previewUrl) {
    return previewUrl;
  }

  const sourceUrl = getAssetUrl(assetPath);

  if (!sourceUrl) {
    return '';
  }

  if (/\.pdf($|[?#])/i.test(sourceUrl)) {
    return sourceUrl;
  }

  if (/\.(doc|docx)($|[?#])/i.test(sourceUrl)) {
    return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(sourceUrl)}`;
  }

  return '';
}

export function getPublicAppUrl(pathname = '') {
  const normalizedPathname = pathname.startsWith('/') ? pathname : `/${pathname}`;

  if (typeof window === 'undefined') {
    return normalizedPathname;
  }

  if (window.location.port === '3000') {
    return `${getApiBaseUrl()}${normalizedPathname}`;
  }

  return `${window.location.origin}${normalizedPathname}`;
}
