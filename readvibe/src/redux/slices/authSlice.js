import { createSlice } from '@reduxjs/toolkit';
import { clearSession, saveSession } from '../../services/session';

const initialState = {
  user: null,
  token: null,
  isAuthenticated: false,
  status: 'idle',
  error: null,
  remember: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action) => {
      state.user = action.payload.user;
      state.token = action.payload.token;
      state.isAuthenticated = true;
      state.remember = Boolean(action.payload.remember);
      saveSession({ token: state.token, user: state.user, remember: state.remember });
    },
    updateUserProfile: (state, action) => {
      state.user = { ...state.user, ...action.payload };
      saveSession({ token: state.token, user: state.user, remember: state.remember });
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.remember = false;
      clearSession();
    },
  },
});

export const { setCredentials, updateUserProfile, logout } = authSlice.actions;
export default authSlice.reducer;
