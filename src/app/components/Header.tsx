import { useEffect, useState } from 'react';
import { Clock, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { humanizeCode } from '../utils/formatters';
import logo from '@/assets/logo.png';

export default function Header({ onToggleMenu }: { onToggleMenu?: () => void }) {
  const { user, logout } = useAuth();
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const primaryRole = user?.uiRoles[0] || 'ADMIN_CORE';

  return (
    <header className="bg-white border-b border-slate-200 px-4 md:px-6 py-3 flex items-center justify-between shadow-sm z-20">
      <div className="flex items-center gap-3 min-w-0">
        <button onClick={onToggleMenu} className="md:hidden w-10 h-10 rounded-lg border border-slate-200 text-[#062A66]">☰</button>
        <img src={logo} alt="Banco BanQuito" className="h-11 w-auto object-contain" />
        <div className="hidden sm:block h-10 w-px bg-slate-200" />
        <div className="min-w-0">
          <h1 className="text-base md:text-lg font-extrabold text-[#062A66] tracking-wide uppercase truncate">Ventanilla y Backoffice</h1>
          <p className="text-xs text-slate-500 font-medium truncate">Operación segura del Core Bancario</p>
        </div>
      </div>

      <div className="flex items-center gap-3 md:gap-5">
        <div className="hidden lg:block text-right">
          <div className="flex items-center justify-end gap-1 text-sm font-bold text-[#041E4D]"><Clock className="w-4 h-4 text-[#D4A62A]" />{now.toLocaleTimeString('es-EC')}</div>
          <p className="text-xs text-slate-500 capitalize">{now.toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
        <div className="hidden lg:block h-10 w-px bg-slate-200" />
        <div className="text-right max-w-[230px]">
          <div className="flex items-center justify-end gap-1 text-sm font-bold text-[#041E4D]"><UserRound className="w-4 h-4 text-[#062A66]" /><span className="truncate">{user?.username}</span></div>
          <p className="text-xs text-slate-500 flex items-center justify-end gap-1"><ShieldCheck className="w-3 h-3" />{humanizeCode(primaryRole)}</p>
        </div>
        <button onClick={() => logout()} className="inline-flex items-center gap-2 px-3 md:px-4 py-2 bg-[#062A66] text-white font-semibold rounded-lg hover:bg-[#041E4D] transition-colors text-sm">
          <LogOut className="w-4 h-4" /><span className="hidden sm:inline">Salir</span>
        </button>
      </div>
    </header>
  );
}
