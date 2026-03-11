
import React from 'react';
import { MockDb } from '../services/mockDb';

interface HomeProps {
  onNavigate: (page: string) => void;
}

export const Home: React.FC<HomeProps> = ({ onNavigate }) => {
  const items = MockDb.getItems();
  const foundCount = items.filter(i => i.type === 'found' && i.status !== 'returned').length;
  const lostCount = items.filter(i => i.type === 'lost' && i.status !== 'returned').length;
  const returnedCount = items.filter(i => i.status === 'returned').length;
  const totalReports = items.length;
  
  const successRate = totalReports > 0 ? Math.round((returnedCount / totalReports) * 100) : 0;

  return (
    <div className="bg-white">
      {/* Hero Section - Using a modern grey/white architectural campus image */}
      <div className="relative bg-primary overflow-hidden min-h-[650px] flex items-center">
        <div className="absolute inset-0 z-0">
           <img 
            className="h-full w-full object-cover opacity-60 scale-105"
            src="https://images.unsplash.com/photo-1541339907198-e08756dedf3f?q=80&w=2070&auto=format&fit=crop"
            alt="Modern Campus Architecture"
           />
           <div className="absolute inset-0 bg-gradient-to-r from-primary via-primary/70 to-transparent"></div>
        </div>
        
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="lg:max-w-2xl">
            <main className="animate-fade-in-up">
              <div className="sm:text-center lg:text-left">
                <div className="inline-flex items-center px-4 py-2 rounded-full bg-secondary/10 border border-secondary/20 text-secondary text-[10px] font-black uppercase tracking-[0.3em] mb-8">
                  <i className="fas fa-shield-halved mr-2"></i> Official Security Repository
                </div>
                <h1 className="text-5xl tracking-tight font-black text-white sm:text-6xl md:text-7xl mb-6">
                  <span className="block xl:inline">Don't panic.</span>{' '}
                  <span className="block text-secondary xl:inline">We'll help you find it.</span>
                </h1>
                <p className="mt-3 text-base text-slate-200 font-medium sm:mt-5 sm:text-lg sm:max-w-xl sm:mx-auto md:mt-5 md:text-xl lg:mx-0 leading-relaxed">
                  <span className="text-secondary font-bold">UniRecover</span> is the centralized institutional hub for asset restoration. Secure, fast, and enhanced with <span className="text-secondary font-black italic">AI Vision Handover Verification</span>.
                </p>
                <div className="mt-10 sm:mt-12 sm:flex sm:justify-center lg:justify-start gap-4">
                  <button
                    onClick={() => onNavigate('report-lost')}
                    className="btn-animate w-full sm:w-auto flex items-center justify-center px-10 py-5 border border-transparent text-sm font-black uppercase tracking-widest rounded-2xl text-primary bg-secondary hover:bg-yellow-400 shadow-xl"
                  >
                    I Lost Something
                  </button>
                  <button
                    onClick={() => onNavigate('report-found')}
                    className="btn-animate w-full sm:w-auto flex items-center justify-center px-10 py-5 border border-white/20 text-sm font-black uppercase tracking-widest rounded-2xl text-white bg-white/10 backdrop-blur-md hover:bg-white/20 shadow-xl"
                  >
                    I Found Something
                  </button>
                </div>
              </div>
            </main>
          </div>
        </div>
      </div>

      {/* Stats Section */}
      <div className="bg-white py-12 border-b border-gray-100 shadow-inner relative z-10 -mt-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
                <div className="p-10 bg-white rounded-[2.5rem] border border-slate-100 shadow-2xl transition-all hover:-translate-y-2 group animate-fade-in-up" style={{animationDelay: '100ms'}}>
                    <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-6 text-primary group-hover:scale-110 transition-transform"><i className="fas fa-box-open text-2xl"></i></div>
                    <div className="text-5xl font-black text-primary mb-3">{foundCount}</div>
                    <div className="text-primary/60 font-black uppercase tracking-widest text-xs">Active Found Items</div>
                </div>
                <div className="p-10 bg-white rounded-[2.5rem] border border-slate-100 shadow-2xl transition-all hover:-translate-y-2 group animate-fade-in-up" style={{animationDelay: '200ms'}}>
                    <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-6 text-red-600 group-hover:scale-110 transition-transform"><i className="fas fa-search text-2xl"></i></div>
                    <div className="text-5xl font-black text-red-600 mb-3">{lostCount}</div>
                    <div className="text-red-900/40 font-black uppercase tracking-widest text-xs">Active Lost Reports</div>
                </div>
                <div className="p-10 bg-white rounded-[2.5rem] border border-slate-100 shadow-2xl transition-all hover:-translate-y-2 group animate-fade-in-up" style={{animationDelay: '300ms'}}>
                    <div className="w-16 h-16 bg-green-50 rounded-2xl flex items-center justify-center mx-auto mb-6 text-green-600 group-hover:scale-110 transition-transform"><i className="fas fa-history text-2xl"></i></div>
                    <div className="text-5xl font-black text-green-600 mb-3">{returnedCount}</div>
                    <div className="text-green-900/40 font-black uppercase tracking-widest text-xs">Reports in History</div>
                </div>
            </div>
        </div>
      </div>

      {/* Info Section */}
      <div className="py-24 bg-slate-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <h2 className="text-4xl font-black text-primary text-center mb-20 tracking-tight">How <span className="text-secondary">UniRecover</span> Works</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
                  <div className="flex flex-col items-center text-center group">
                      <div className="w-24 h-24 bg-white shadow-xl rounded-[2rem] flex items-center justify-center mb-8 text-primary text-3xl border border-slate-100 group-hover:rotate-6 transition-transform">
                          <i className="fas fa-edit"></i>
                      </div>
                      <h3 className="text-xl font-black text-primary mb-3 uppercase tracking-tighter">1. Report</h3>
                      <p className="text-slate-700 font-medium leading-relaxed px-4">Submit a detailed report. Our <span className="text-primary font-bold">AI assistant</span> helps professionalize descriptions for accurate tracking.</p>
                  </div>
                  <div className="flex flex-col items-center text-center group">
                      <div className="w-24 h-24 bg-white shadow-xl rounded-[2rem] flex items-center justify-center mb-8 text-secondary text-3xl border border-slate-100 group-hover:scale-110 transition-transform">
                          <i className="fas fa-robot"></i>
                      </div>
                      <h3 className="text-xl font-black text-primary mb-3 uppercase tracking-tighter">2. Verify</h3>
                      <p className="text-slate-700 font-medium leading-relaxed px-4">Admins approve reports and claimants provide "Secret Details" only the legitimate owner would know.</p>
                  </div>
                  <div className="flex flex-col items-center text-center group">
                      <div className="w-24 h-24 bg-white shadow-xl rounded-[2rem] flex items-center justify-center mb-8 text-green-600 text-3xl border border-slate-100 group-hover:-rotate-6 transition-transform">
                          <i className="fas fa-shield-check"></i>
                      </div>
                      <h3 className="text-xl font-black text-primary mb-3 uppercase tracking-tighter">3. Handover</h3>
                      <p className="text-slate-700 font-medium leading-relaxed px-4">Official closure requires a <span className="text-green-700 font-bold">handover verification photo</span> and mandatory closure justification.</p>
                  </div>
              </div>
          </div>
      </div>
    </div>
  );
};
