import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './lib/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import TurfsPage from './pages/TurfsPage.jsx';
import MyTurfsPage from './pages/MyTurfsPage.jsx';
import AddTurfPage from './pages/AddTurfPage.jsx';
import EditTurfPage from './pages/EditTurfPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import TurfDetailPage from './pages/TurfDetailPage.jsx';
import MyBookingsPage from './pages/MyBookingsPage.jsx';
import PromoteTurfPage from './pages/PromoteTurfPage.jsx';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<TurfsPage />} />
            <Route path="login" element={<AuthPage mode="login" />} />
            <Route path="register" element={<AuthPage mode="register" />} />
            <Route
              path="my-turfs"
              element={
                <RequireAuth>
                  <MyTurfsPage />
                </RequireAuth>
              }
            />
            <Route
              path="turfs/new"
              element={
                <RequireAuth>
                  <AddTurfPage />
                </RequireAuth>
              }
            />
            <Route path="turfs/:id" element={<TurfDetailPage />} />
            <Route
              path="my-bookings"
              element={
                <RequireAuth>
                  <MyBookingsPage />
                </RequireAuth>
              }
            />
            <Route
              path="turfs/:id/edit"
              element={
                <RequireAuth>
                  <EditTurfPage />
                </RequireAuth>
              }
            />
            <Route
              path="turfs/:id/promote"
              element={
                <RequireAuth>
                  <PromoteTurfPage />
                </RequireAuth>
              }
            />
            <Route
              path="*"
              element={
                <div className="empty">
                  <p>Page not found.</p>
                  <Link to="/">Go to all turfs</Link>
                </div>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
