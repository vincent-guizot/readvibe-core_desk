export const ROLES = {
  ADMIN: 'Admin',
  LIBRARIAN: 'Librarian',
  MEMBER: 'Member',
};

export const STAFF_ROLES = [ROLES.ADMIN, ROLES.LIBRARIAN];
export const ALL_ROLES = [ROLES.ADMIN, ROLES.LIBRARIAN, ROLES.MEMBER];

export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
};

export const DEFAULT_DEMO_ACCOUNTS = [
  { email: 'vincent@owner.com', role: ROLES.ADMIN },
  { email: 'admin@mail.com', role: ROLES.ADMIN },
  { email: 'tests@mail.com', role: ROLES.ADMIN },
  { email: 'dino@mail.com', role: ROLES.MEMBER },
  { email: 'dina@mail.com', role: ROLES.MEMBER },
  { email: 'librarian@vibedesk.app', role: ROLES.LIBRARIAN },
];
