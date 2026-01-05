import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import LoginPage from './pages/Auth/Login';
import RegisterPage from './pages/Auth/Register';
import HomePage from './pages/Home/HomePage';
import './index.css';
import API from './services/api';
import { useAuthStore } from './store/auth.store';
import ProtectedRoute from './routes/ProtectedRoute';
import ThreadDetail from './pages/Home/ThreadDetail';
import './services/socket';
import FollowsPage from './pages/Navbar/FollowPage';
import SearchPage from './pages/Navbar/SearchPage';

; (window as any).useAuthStore = useAuthStore;

const { token } = useAuthStore.getState();
if (token) {
  API.defaults.headers.common.Authorization = `Bearer ${token}`;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <HomePage />
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/threads/:id" element={<ThreadDetail />} />
        <Route path="/follows" element={<FollowsPage />} />
        <Route path="/search" element={<SearchPage />} />
      </Routes>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')!).render(<App />);