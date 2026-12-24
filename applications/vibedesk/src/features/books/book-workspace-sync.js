import { createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit';
import { saveBook, deleteBook } from './booksSlice.js';
import { refreshBookResources } from '../workspace/workspaceSlice.js';

export function createBookWorkspaceSync() {
  const sync = createListenerMiddleware();
  sync.startListening({
    matcher: isAnyOf(saveBook.fulfilled, deleteBook.fulfilled),
    effect: (_, { dispatch }) => dispatch(refreshBookResources()),
  });
  return sync;
}
