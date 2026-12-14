import {Atom, Orbit, Scale, Waypoints} from 'lucide-react';

export function LabNav({page}: {page: 'balance' | 'lorentz' | 'flux'}) {
  return <header className="topbar balance-topbar">
    <a className="brand" href="#" aria-label="Fieldlab"><span className="brand-icon"><Atom size={24}/></span>fieldlab<span className="brand-dot">.</span></a>
    <nav aria-label="Khu vực thí nghiệm">
      <a href="#">3D Explorer</a>
      <a href="#can-dong-dien" className={page === 'balance' ? 'active-nav' : undefined} aria-current={page === 'balance' ? 'page' : undefined}><Scale size={15}/>Cân dòng điện</a>
      <a href="#luc-lorentz" className={page === 'lorentz' ? 'active-nav' : undefined} aria-current={page === 'lorentz' ? 'page' : undefined}><Orbit size={15}/>Lực Lorentz</a>
      <a href="#tu-thong" className={page === 'flux' ? 'active-nav' : undefined} aria-current={page === 'flux' ? 'page' : undefined}><Waypoints size={15}/>Từ thông</a>
    </nav>
  </header>;
}
