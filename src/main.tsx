import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ThemeProvider} from './context/ThemeContext.tsx';
import {KnownUsersProvider} from './context/KnownUsersContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ThemeProvider>
    <KnownUsersProvider>
      <App />
    </KnownUsersProvider>
  </ThemeProvider>
);

