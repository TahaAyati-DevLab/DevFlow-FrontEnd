import { BrowserRouter } from 'react-router-dom';
import { AuthSessionProvider } from './context/AuthSessionProvider';
import { NotFoundProvider } from './context/NotFoundProvider';
import { PreferencesProvider } from './context/PreferencesProvider';
import { AppRoutes } from './routes/AppRoutes';

export function App() {
  return (
    <PreferencesProvider>
      <BrowserRouter>
        <AuthSessionProvider>
          <NotFoundProvider>
            <AppRoutes />
          </NotFoundProvider>
        </AuthSessionProvider>
      </BrowserRouter>
    </PreferencesProvider>
  );
}

export default App;
