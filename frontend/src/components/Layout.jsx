import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col bg-transparent text-slate-700">
      <Navbar />
      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </main>
      <footer className="border-t border-white/70 bg-white/60 px-4 py-5 text-center text-xs font-medium text-slate-500 backdrop-blur">
        © 2025 CivicLens · Built for Kerala · Powered by AI
      </footer>
    </div>
  );
}
