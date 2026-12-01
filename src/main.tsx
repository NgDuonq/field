import {StrictMode, Suspense, lazy, useEffect, useState, useSyncExternalStore} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import './style.css';

const CurrentBalance = lazy(() => import('./CurrentBalance'));

function subscribeToNavigation(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function Fieldlab() {
  const balance = useSyncExternalStore(subscribeToNavigation, () => window.location.hash === '#can-dong-dien');
  const [openedBalance, setOpenedBalance] = useState(balance);
  if (balance && !openedBalance) setOpenedBalance(true);
  useEffect(() => { window.scrollTo(0, 0); }, [balance]);
  return <>
    {!balance && <App/>}
    {openedBalance && <div hidden={!balance}>
      <Suspense fallback={<p role="status" className="balance-loading">Đang tải cân dòng điện…</p>}><CurrentBalance active={balance}/></Suspense>
    </div>}
  </>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><Fieldlab/></StrictMode>);
