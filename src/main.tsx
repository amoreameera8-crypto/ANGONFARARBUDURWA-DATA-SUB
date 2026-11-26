import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {SplashScreen} from './components/SplashScreen.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

createRoot(document.getElementById('root')!).render(
  <>
    <SplashScreen />
    <App />
  </>
);
