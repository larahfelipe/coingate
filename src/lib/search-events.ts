export const OPEN_SEARCH_EVENT = 'coingate:open-search';

export const openSearch = (query = '') =>
  window.dispatchEvent(
    new CustomEvent<string>(OPEN_SEARCH_EVENT, { detail: query }),
  );
