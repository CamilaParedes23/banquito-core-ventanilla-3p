import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props { children: ReactNode; }
interface State { hasError: boolean; }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State { return { hasError: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Error no controlado en Ventanilla/Backoffice:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-red-200 rounded-2xl shadow-sm p-8 text-center">
          <AlertTriangle className="w-12 h-12 text-red-600 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-[#062A66]">No pudimos mostrar esta pantalla</h1>
          <p className="text-slate-600 mt-2">La sesión continúa protegida. Recargue la vista; si el problema persiste, revise la consola y el identificador de correlación del servicio.</p>
          <button onClick={() => window.location.reload()} className="mt-6 inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#062A66] text-white font-semibold hover:bg-[#041E4D]">
            <RefreshCw className="w-4 h-4" /> Recargar aplicación
          </button>
        </div>
      </div>
    );
  }
}
