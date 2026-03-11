
import React, { useState, useMemo } from 'react';
import { ItemCard } from '../components/ItemCard';
import { ItemType, Item } from '../types';
import { MockDb } from '../services/mockDb';

interface MyItemsProps {
  onNavigate: (page: string, itemId?: string) => void;
}

type MyTab = 'reports' | 'claims';

export const MyItems: React.FC<MyItemsProps> = ({ onNavigate }) => {
  const [activeTab, setActiveTab] = useState<MyTab>('reports');
  const [filterType, setFilterType] = useState<ItemType | 'all'>('all');
  const [items, setItems] = useState<Item[]>(MockDb.getItems());
  
  const user = MockDb.getCurrentUser();

  const myReports = useMemo(() => {
    if (!user) return [];
    return items.filter(item => {
      const isMine = item.contactEmail === user.email;
      const matchesType = filterType === 'all' || item.type === filterType;
      return isMine && matchesType;
    });
  }, [items, user, filterType]);

  const myClaims = useMemo(() => {
    if (!user) return [];
    return items.filter(item => 
      item.claims?.some(claim => claim.claimantEmail === user.email)
    );
  }, [items, user]);

  if (!user) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <div className="w-24 h-24 bg-slate-100 rounded-[2rem] flex items-center justify-center mx-auto mb-8 text-slate-400 shadow-inner">
          <i className="fas fa-user-lock text-4xl"></i>
        </div>
        <h2 className="text-3xl font-black text-primary tracking-tight mb-4">Identity Verification Required</h2>
        <p className="text-slate-500 mb-10 max-w-md mx-auto font-medium">Please authenticate with your institutional account to access your personal recovery dashboard.</p>
        <button 
          onClick={() => onNavigate('login')}
          className="bg-primary text-white px-10 py-5 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-slate-900 transition-all shadow-2xl shadow-primary/20"
        >
          Proceed to Login
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-8">
        <div>
          <h1 className="text-4xl font-black text-primary tracking-tight mb-2">My Activity</h1>
          <p className="text-slate-500 text-xs font-black uppercase tracking-[0.3em]">Institutional Asset Tracking Hub</p>
        </div>

        <div className="flex bg-white p-1.5 rounded-[1.5rem] border border-slate-200 shadow-xl w-fit">
          <button
            onClick={() => setActiveTab('reports')}
            className={`px-8 py-3 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all ${
              activeTab === 'reports' ? 'bg-primary text-white shadow-lg' : 'text-primary/60 hover:bg-slate-50'
            }`}
          >
            My Reports ({myReports.length})
          </button>
          <button
            onClick={() => setActiveTab('claims')}
            className={`px-8 py-3 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all ${
              activeTab === 'claims' ? 'bg-primary text-white shadow-lg' : 'text-primary/60 hover:bg-slate-50'
            }`}
          >
            My Claims ({myClaims.length})
          </button>
        </div>
      </div>

      {(activeTab === 'reports' ? myReports : myClaims).length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
          {(activeTab === 'reports' ? myReports : myClaims).map(item => {
            const isRejected = item.status === 'rejected';

            return (
              <div key={item.id} className="flex flex-col h-full gap-4">
                <ItemCard 
                    item={item} 
                    onClick={(i) => onNavigate('detail', i.id)} 
                    showClaimant={activeTab === 'claims'} 
                />
                
                {/* Admin Update Banners - Visible on MyReports & MyClaims */}
                {(item.adminInstructions || item.rejectionReason) && (
                   <div className={`rounded-3xl p-6 border-l-8 shadow-xl animate-fade-in ${isRejected ? 'bg-rose-50 border-rose-500' : 'bg-primary border-secondary'}`}>
                      <div className="flex items-center gap-2 mb-3">
                         <i className={`fas ${isRejected ? 'fa-ban text-rose-500' : 'fa-shield-halved text-secondary'} text-[10px]`}></i>
                         <span className={`text-[9px] font-black uppercase tracking-widest ${isRejected ? 'text-rose-600' : 'text-white'}`}>
                            {isRejected ? 'Report Rejected' : 'Admin Instructions'}
                         </span>
                      </div>
                      <p className={`text-[11px] font-bold mb-2 leading-relaxed italic line-clamp-2 ${isRejected ? 'text-rose-900' : 'text-white'}`}>
                        "{isRejected ? item.rejectionReason : item.adminInstructions}"
                      </p>
                      <button 
                        onClick={() => onNavigate('detail', item.id)}
                        className={`text-[9px] font-black uppercase tracking-widest hover:underline ${isRejected ? 'text-rose-500' : 'text-secondary'}`}
                      >
                        Read Full Directive
                      </button>
                   </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-32 bg-white rounded-[3rem] border-4 border-dashed border-slate-100 shadow-inner">
          <div className="w-20 h-20 bg-slate-50 rounded-[1.5rem] flex items-center justify-center mx-auto mb-6 text-slate-200">
            <i className={`fas ${activeTab === 'reports' ? 'fa-folder-open' : 'fa-handshake'} text-3xl`}></i>
          </div>
          <h3 className="text-xl font-black text-primary tracking-tight mb-2">No active {activeTab} recorded</h3>
          <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-8">
            Your personal activity registry is currently empty.
          </p>
        </div>
      )}
    </div>
  );
};
