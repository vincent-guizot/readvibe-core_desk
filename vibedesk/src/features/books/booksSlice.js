import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

const isCurrentRequest = (getState, operation, requestId) => getState().books[operation].requestId === requestId;

function assertCurrentRequest(getState, operation, requestId) {
  if (!isCurrentRequest(getState, operation, requestId)) {
    throw new Error('Sesi atau permintaan berubah. Hasil permintaan lama diabaikan.');
  }
}

export const fetchBook = createAsyncThunk('books/detail', async (id, { extra, rejectWithValue, getState, requestId }) => {
  try {
    const response = await extra.booksApi.getById(id);
    assertCurrentRequest(getState, 'detail', requestId);
    return response.data;
  } catch (error) {
    if (!isCurrentRequest(getState, 'detail', requestId)) return rejectWithValue(null, { staleSession: true });
    return rejectWithValue({ message: error.message, status: error.statusCode });
  }
});

export const saveBook = createAsyncThunk('books/save', async ({ id, payload, coverFile, uploadedCoverUrl }, { extra, rejectWithValue, getState, requestId }) => {
  let coverUrl = coverFile ? uploadedCoverUrl || null : null;
  try {
    if (coverFile && !coverUrl) {
      const uploaded = await extra.booksApi.uploadCover(coverFile);
      assertCurrentRequest(getState, 'save', requestId);
      coverUrl = uploaded.data.url;
    }
    const body = coverUrl ? { ...payload, image: coverUrl } : payload;
    const response = id ? await extra.booksApi.update(id, body) : await extra.booksApi.create(body);
    assertCurrentRequest(getState, 'save', requestId);
    return response.data;
  } catch (error) {
    if (!isCurrentRequest(getState, 'save', requestId)) return rejectWithValue(null, { staleSession: true });
    return rejectWithValue({ message: error.message || 'Buku gagal disimpan.', uploadedCoverUrl: coverUrl });
  }
}, { condition: (_, { getState }) => !getState().books.save.loading });

export const deleteBook = createAsyncThunk('books/delete', async (id, { extra, rejectWithValue, getState, requestId }) => {
  try {
    await extra.booksApi.remove(id);
    assertCurrentRequest(getState, 'remove', requestId);
    return id;
  } catch (error) {
    if (!isCurrentRequest(getState, 'remove', requestId)) return rejectWithValue(null, { staleSession: true });
    return rejectWithValue(error.message || 'Buku gagal dihapus.');
  }
}, { condition: (_, { getState }) => !getState().books.remove.loading });

const idleMutation = () => ({ loading: false, error: null });
const initialState = {
  detail: { data: null, loading: false, error: null, status: null, requestId: null, bookId: null },
  save: idleMutation(),
  remove: idleMutation(),
};

const booksSlice = createSlice({
  name: 'books',
  initialState,
  reducers: {
    clearBookFeedback(state) {
      state.save.error = null;
      state.remove.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase('workspace/resetWorkspace', () => initialState)
      .addCase(fetchBook.pending, (state, action) => {
        state.detail = { data: null, loading: true, error: null, status: null, requestId: action.meta.requestId, bookId: String(action.meta.arg) };
      })
      .addCase(fetchBook.fulfilled, (state, action) => {
        if (state.detail.requestId !== action.meta.requestId) return;
        state.detail.data = action.payload;
        state.detail.loading = false;
      })
      .addCase(fetchBook.rejected, (state, action) => {
        if (state.detail.requestId !== action.meta.requestId) return;
        state.detail.loading = false;
        state.detail.error = action.payload?.message || action.error.message;
        state.detail.status = action.payload?.status || null;
      })
      .addCase(saveBook.pending, (state, action) => { state.save = { loading: true, error: null, requestId: action.meta.requestId }; })
      .addCase(saveBook.fulfilled, (state, action) => {
        if (state.save.requestId !== action.meta.requestId) return;
        state.save = idleMutation();
      })
      .addCase(saveBook.rejected, (state, action) => {
        if (state.save.requestId !== action.meta.requestId) return;
        state.save = { loading: false, error: action.payload?.message || action.error.message, uploadedCoverUrl: action.payload?.uploadedCoverUrl || null };
      })
      .addCase(deleteBook.pending, (state, action) => { state.remove = { loading: true, error: null, requestId: action.meta.requestId }; })
      .addCase(deleteBook.fulfilled, (state, action) => {
        if (state.remove.requestId !== action.meta.requestId) return;
        state.remove = idleMutation();
      })
      .addCase(deleteBook.rejected, (state, action) => {
        if (state.remove.requestId !== action.meta.requestId) return;
        state.remove = { loading: false, error: action.payload || action.error.message };
      });
  },
});

export const { clearBookFeedback } = booksSlice.actions;
export default booksSlice.reducer;
