import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { clearBookFeedback, saveBook } from './booksSlice';

export function useBookSave(id) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const active = useRef(null);
  const previousFile = useRef(null);
  const state = useSelector((store) => store.books.save);
  useEffect(() => {
    active.current = { id };
    dispatch(clearBookFeedback());
    return () => { active.current = null; };
  }, [dispatch, id]);
  const save = async (payload, coverFile) => {
    const uploadedCoverUrl = coverFile && previousFile.current === coverFile ? state.uploadedCoverUrl : null;
    previousFile.current = coverFile;
    const page = active.current;
    const result = await dispatch(saveBook({ id, payload, coverFile, uploadedCoverUrl }));
    if (saveBook.fulfilled.match(result)) {
      if (page && active.current === page) navigate(`/books/${result.payload.id}`, { replace: true, state: { message: id ? 'Buku berhasil diperbarui.' : 'Buku berhasil ditambahkan.' } });
    }
  };
  return { ...state, save, clearError: () => dispatch(clearBookFeedback()) };
}
