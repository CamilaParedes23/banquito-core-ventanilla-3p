export default function PageLoader({ label = 'Cargando información del Core...' }: { label?: string }) {
  return (
    <div className="min-h-[45vh] flex flex-col items-center justify-center text-slate-500">
      <div className="w-11 h-11 border-4 border-[#062A66]/20 border-t-[#D4A62A] rounded-full animate-spin" />
      <p className="mt-4 text-sm font-medium">{label}</p>
    </div>
  );
}
