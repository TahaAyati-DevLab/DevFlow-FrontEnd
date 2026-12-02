import { BrowserRouter } from 'react-router-dom';
import { NotFoundProvider } from './context/NotFoundProvider';
import { AppRoutes } from './routes/AppRoutes';

export function App() {
  return (
    <BrowserRouter>
      <NotFoundProvider>
        <AppRoutes />
      </NotFoundProvider>
    </BrowserRouter>
  );
}

export default App;
