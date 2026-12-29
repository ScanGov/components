// Browser helper for @scangov/pagination — exposes window.renderPagination(currentPage, totalRows, pageSize)
// and re-exports renderPagination / renderClientPagination for ES module consumers.

import { paginationWindow, renderClientPagination, renderFilterPills, renderPagination } from './index.js';

export { paginationWindow, renderClientPagination, renderFilterPills, renderPagination };

if (typeof window !== 'undefined') {
  window.renderPagination = renderClientPagination;
}
