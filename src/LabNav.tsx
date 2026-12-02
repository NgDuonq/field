import {Atom, Orbit, Scale} from 'lucide-react';

export function LabNav({page}: {page: 'balance' | 'lorentz'}) {
  return <header className="topbar balance-topbar">
    <a className="brand" href="#" aria-label="Fieldlab"><span className="brand-icon"><Atom size={24}/></span>fieldlab<span className="brand-dot">.</span></a>
    <nav aria-label="Khu vực thí nghiệm">
      <a href="#">3D Explorer</a>
      <a href="#can-dong-dien" className={page === 'balance' ? 'active-nav' : undefined} aria-current={page === 'balance' ? 'page' : undefined}><Scale size={15}/>Cân dòng điện</a>
      <a href="#luc-lorentz" className={page === 'lorentz' ? 'active-nav' : undefined} aria-current={page === 'lorentz' ? 'page' : undefined}><Orbit size={15}/>Lực Lorentz</a>
    </nav>
  </header>;
}
