import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { startupSnapshot } from './utils/safety'

// Mở được khi mất mạng. Đường dẫn tương đối vì trang nằm trong thư mục con trên GitHub Pages.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.log('ServiceWorker registration failed: ', err);
    });
  });
}

const render = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );

// Chụp bản sao lưu trước khi app đụng vào dữ liệu; máy chậm thì vẫn mở app sau 2 giây
Promise.race([startupSnapshot(), new Promise((r) => setTimeout(r, 2000))]).then(render, render);
