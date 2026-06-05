import { useState, useEffect } from 'react';
import { LogOut, Clock, Building2, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Header() {
  const { user, logout } = useAuth();
  const [currentTime, setCurrentTime] = useState('');
  const [currentDate, setCurrentDate] = useState('');

  useEffect(() => {
    const updateTime = () => {
      setCurrentTime(
        new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })
      );
      setCurrentDate(
        new Date().toLocaleDateString('es-EC', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        })
      );
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="bg-white border-b-4 border-[#062A66] px-6 py-3 flex items-center justify-between shadow-md">
      {/* Logo y Título */}
      <div className="flex items-center gap-4">
        <img
          src="/src/assets/logo.png"
          alt="BanQuito"
          className="h-14 w-auto object-contain"
          onError={(e) => {
            e.currentTarget.src = '/src/assets/lateral.png';
          }}
        />
        <div className="h-12 w-px bg-[#062A66]/15" />
        <div>
          <h1 className="text-xl font-extrabold text-[#062A66] tracking-wider uppercase leading-tight">
            Sistema de Ventanilla
          </h1>
          <p className="text-xs text-gray-500 font-semibold tracking-wide uppercase">
            Operaciones Bancarias
          </p>
        </div>
      </div>

      {/* Información derecha */}
      <div className="flex items-center gap-6">
        {/* Reloj */}
        <div className="text-right">
          <div className="flex items-center gap-1 justify-end text-[#041E4D] font-bold text-sm">
            <Clock className="w-4 h-4 text-[#D4A62A]" />
            {currentTime}
          </div>
          <p className="text-xs text-gray-500 font-semibold capitalize">
            {currentDate}
          </p>
        </div>

        <div className="h-12 w-px bg-[#062A66]/15" />

        {/* Terminal */}
        <div className="text-right">
          <div className="flex items-center gap-1 justify-end">
            <Building2 className="w-5 h-5 text-[#D4A62A]" />
            <span className="font-bold text-[#041E4D] text-sm">Terminal: VNT-001</span>
          </div>
          <p className="text-xs text-gray-500 font-semibold">
            Centro | Sucursal Principal
          </p>
        </div>

        <div className="h-12 w-px bg-[#062A66]/15" />

        {/* Usuario */}
        <div className="text-right">
          <div className="flex items-center gap-1 justify-end">
            <User className="w-5 h-5 text-[#062A66]" />
            <span className="font-bold text-[#041E4D] text-sm">
              {user?.usuario?.toUpperCase() || 'CAJERO'}
            </span>
          </div>
          <p className="text-xs text-gray-500 font-semibold">
            {user?.rol || 'Cajero Autorizado'}
          </p>
        </div>

        {/* Botón Salir */}
        <button
          onClick={logout}
          className="flex items-center gap-2 px-4 py-2 bg-[#062A66] text-white font-semibold rounded-sm hover:bg-[#041E4D] transition-colors text-sm uppercase tracking-wider"
        >
          <LogOut className="w-4 h-4" />
          Salir
        </button>
      </div>
    </header>
  );
}
