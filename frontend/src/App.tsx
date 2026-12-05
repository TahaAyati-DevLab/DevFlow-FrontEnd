import { BrowserRouter } from 'react-router-dom';
import { NotFoundProvider } from './context/NotFoundProvider';
import { PreferencesProvider } from './context/PreferencesProvider';
import { AppRoutes } from './routes/AppRoutes';

export function App() {
  return (
    <PreferencesProvider>
      <BrowserRouter>
        <NotFoundProvider>
          <AppRoutes />
        </NotFoundProvider>
      </BrowserRouter>
    </PreferencesProvider>
  );
}

export default App;
