import { configureStore } from '@reduxjs/toolkit';
import workspaceReducer from '../../features/workspace/workspaceSlice';
import booksReducer from '../../features/books/booksSlice';
import { booksApi } from '../../services/catalog-api';
import { createBookWorkspaceSync } from '../../features/books/book-workspace-sync';

const bookWorkspaceSync = createBookWorkspaceSync();

export const store = configureStore({
  reducer: { workspace: workspaceReducer, books: booksReducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware({
    thunk: { extraArgument: { booksApi } },
  }).prepend(bookWorkspaceSync.middleware),
});
