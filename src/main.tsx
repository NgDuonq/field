import {StrictMode, Suspense, lazy, useEffect, useState, useSyncExternalStore} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import './style.css';

const CurrentBalance = lazy(() => import('./CurrentBalance'));
const InductionLab = lazy(() => import('./InductionLab'));
const InductionLesson = lazy(() => import('./InductionLesson'));
const FluxLab = lazy(() => import('./FluxLab'));
const LorentzLab = lazy(() => import('./LorentzLab'));

function subscribeToNavigation(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function Fieldlab() {
  const route = useSyncExternalStore(subscribeToNavigation, () => window.location.hash);
  const balance = route === '#can-dong-dien';
  const induction = route === '#tu-thong-den';
  const lesson = route === '#cam-ung-dien-tu';
  const flux = route === '#tu-thong';
  const lorentz = route === '#luc-lorentz';
  const [openedBalance, setOpenedBalance] = useState(balance);
  if (balance && !openedBalance) setOpenedBalance(true);
  useEffect(() => { window.scrollTo(0, 0); }, [route]);
  return <>
    {!balance && !lorentz && !flux && !induction && !lesson && <App/>}
    {openedBalance && <div hidden={!balance}>
      <Suspense fallback={<p role="status" className="balance-loading">Đang tải cân dòng điện…</p>}><CurrentBalance active={balance}/></Suspense>
    </div>}
    {induction && <Suspense fallback={<p role="status" className="balance-loading">Đang tải mô phỏng thắp sáng bóng đèn…</p>}><InductionLab/></Suspense>}
    {lesson && <Suspense fallback={<p role="status" className="balance-loading">Đang tải bài Cảm ứng điện từ…</p>}><InductionLesson/></Suspense>}
    {flux && <Suspense fallback={<p role="status" className="balance-loading">Đang tải mô phỏng từ thông…</p>}><FluxLab/></Suspense>}
    {lorentz && <Suspense fallback={<p role="status" className="balance-loading">Đang tải mô phỏng lực Lorentz…</p>}><LorentzLab/></Suspense>}
  </>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><Fieldlab/></StrictMode>);
