import { AppError } from '../errors/app-error';
import { ErrorCodes } from '../contracts/error-codes';
import { PAGINATION } from '../constants';

export const parsePagination = (query = {}) => {
  const rawPage = query.page;
  const rawLimit = query.limit;

  const page = rawPage === undefined ? PAGINATION.DEFAULT_PAGE : Number(rawPage);
  const limit = rawLimit === undefined ? PAGINATION.DEFAULT_LIMIT : Number(rawLimit);

  if (!Number.isInteger(page) || page < 1) {
    throw AppError.badRequest(
      'Parameter page harus berupa bilangan bulat >= 1.',
      ErrorCodes.VALIDATION_ERROR,
      [{ path: 'page', message: 'Expected integer >= 1' }]
    );
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > PAGINATION.MAX_LIMIT) {
    throw AppError.badRequest(
      `Parameter limit harus berupa bilangan bulat antara 1 dan ${PAGINATION.MAX_LIMIT}.`,
      ErrorCodes.VALIDATION_ERROR,
      [{ path: 'limit', message: `Expected integer between 1 and ${PAGINATION.MAX_LIMIT}` }]
    );
  }

  return { page, limit, offset: (page - 1) * limit };
};

export const buildPaginationMeta = (totalItems, page, limit) => {
  const total = Number(totalItems) || 0;
  const totalPages = Math.ceil(total / limit);

  return {
    page,
    limit,
    total,
    currentPage: page,
    itemsPerPage: limit,
    totalItems: total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
};
