
import React, { useState, useMemo, useEffect } from 'react';
import { ItemCard } from '../components/ItemCard';
import { AdminHeatmap } from '../components/AdminHeatmap';
import { Item, ItemType } from '../types';
import { MockDb } from '../services/mockDb';

type DashboardTab = ItemType | 'history' | 'admin_inbox' | 'heatmap';
type AdminFilter = 'all' | 'pending_reports' | 'pending_claims';

interface DashboardProps {
  onNavigate: (page: string, itemId?: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const currentUser = MockDb.getCurrentUser();
  const isAdmin = currentUser?.role === 'admin';
  
  const [activeTab, setActiveTab] = useState<DashboardTab>(isAdmin ? 'admin_inbox' : 'found');
  const [adminFilter, setAdminFilter] = useState<AdminFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  
  const [items, setItems] = useState<Item[]>(MockDb.getItems());

  const categories = ['All', ...Array.from(new Set(items.map(i => i.category)))];

  useEffect(() => {
    setItems(MockDb.getItems());
  }, [activeTab]);

  const metrics = useMemo(() => {
    const activeItems = items.filter(i => i.status !== 'returned');
    const pendingApproval = activeItems.filter(i => i.status === 'pending_approval').length;
    const pendingClaims = activeItems.filter(i => i.claims?.some(c => c.status === 'Pending Verification')).length;
    const resolvedTotal = items.filter(i => i.status === 'returned').length;
    
    return { total: items.length, pendingApproval, pendingClaims, resolvedTotal };
  }, [items]);

  const handleQuickApprove = (id: string) => {
    if (!currentUser) return;
    if (window.confirm("Quick Action: Approve this item report immediately?")) {
      MockDb.updateItem(id, { 
        status: 'reported',
        approvedByAdmin: currentUser.email 
      });
      setItems(MockDb.getItems());
    }
  };

  const handleQuickVerify = (id: string) => {
    if (!currentUser) return;
    const item = items.find(i => i.id === id);
    if (!item || !item.claims) return;
    
    const pendingClaim = item.claims.find(c => c.status === 'Pending Verification');
    if (!pendingClaim) return;

    if (window.confirm(`Quick Action: Authorize the claim by ${pendingClaim.claimantName} and mark item as Claimed?`)) {
      const updatedClaims = item.claims.map(c => 
        c.id === pendingClaim.id ? { ...c, status: 'Approved' as const, adminReply: 'Verified. Collect at Security Hub.', approvedBy: currentUser.email } : c
      );
      MockDb.updateItem(id, { claims: updatedClaims, status: 'claimed' });
      setItems(MockDb.getItems());
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      // MANDATORY LOGIC: History tab only shows 'returned' items. All others show NON-returned items.
      if (activeTab === 'history') {
        if (item.status !== 'returned') return false;
      } else {
        if (item.status === 'returned') return false;
      }

      // Tab specific filtering
      if (activeTab === 'admin_inbox' || activeTab === 'heatmap') {
        const isPendingReport = item.status === 'pending_approval';
        const hasPendingClaims = item.claims?.some(c => c.status === 'Pending Verification');
        
        if (adminFilter === 'pending_reports' && !isPendingReport) return false;
        if (adminFilter === 'pending_claims' && !hasPendingClaims) return false;
        if (adminFilter === 'all' && !isPendingReport && !hasPendingClaims) return false;
      } else if (activeTab === 'found' || activeTab === 'lost') {
        if (item.type !== activeTab) return false;
        if (item.status === 'pending_approval' && !isAdmin) return false;
      }

      // Generic filters
      const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
      const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            item.description.toLowerCase().includes(searchQuery.toLowerCase());
      
      let matchesDate = true;
      if (startDate) {
        const itemDate = new Date(item.date).setHours(0,0,0,0);
        const filterStart = new Date(startDate).setHours(0,0,0,0);
        matchesDate = matchesDate && itemDate >= filterStart;
      }
      if (endDate) {
        const itemDate = new Date(item.date).setHours(0,0,0,0);
        const filterEnd = new Date(endDate).setHours(0,0,0,0);
        matchesDate = matchesDate && itemDate <= filterEnd;
      }

      return matchesCategory && matchesSearch && matchesDate;
    });
  }, [items, activeTab, adminFilter, selectedCategory, searchQuery, startDate, endDate, isAdmin]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-12 gap-6">
        <div>
          <h1 className="text-3xl font-black text-primary tracking-tight">Campus Repository</h1>
          <p className="text-gray-500 text-[10px] font-black uppercase tracking-[0.3em] mt-1">Institutional Inventory & Triage Hub</p>
        </div>

        <div className="flex items-center gap-4">
          {isAdmin && (
            <button
              onClick={() => setActiveTab('admin_inbox')}
              className={`px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center shadow-xl border-b-4 ${
                activeTab === 'admin_inbox' || activeTab === 'heatmap' 
                ? 'bg-red-600 text-white border-red-800 animate-pulse-slow' 
                : 'bg-white text-red-600 border-red-100 hover:bg-red-50'
              }`}
            >
              <i className="fas fa-shield-halved mr-3"></i>
              Command Centre
            </button>
          )}

          {/* Stylized Toggle Button */}
          <div className="flex bg-white p-1.5 rounded-3xl border border-slate-200 shadow-xl relative w-80 h-14">
             <div 
              className={`absolute top-1.5 bottom-1.5 w-[calc(50%-6px)] bg-primary rounded-2xl transition-all duration-500 ease-in-out shadow-lg ${
                activeTab === 'found' ? 'left-1.5' : (activeTab === 'lost' ? 'left-[calc(50%+1.5px)]' : 'opacity-0 scale-95')
              }`}
             ></div>
             <button 
              onClick={() => setActiveTab('found')}
              className={`relative z-10 flex-1 flex items-center justify-center text-[10px] font-black uppercase tracking-widest transition-colors duration-300 ${activeTab === 'found' ? 'text-white' : 'text-primary/40 hover:text-primary'}`}
             >
                <i className="fas fa-box-open mr-2"></i> Found
             </button>
             <button 
              onClick={() => setActiveTab('lost')}
              className={`relative z-10 flex-1 flex items-center justify-center text-[10px] font-black uppercase tracking-widest transition-colors duration-300 ${activeTab === 'lost' ? 'text-white' : 'text-primary/40 hover:text-primary'}`}
             >
                <i className="fas fa-magnifying-glass mr-2"></i> Lost
             </button>
          </div>

          <button
            onClick={() => setActiveTab('history')}
            className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all shadow-lg border-b-4 ${
              activeTab === 'history' ? 'bg-slate-800 text-white border-slate-900' : 'bg-white text-gray-400 border-slate-100 hover:text-primary'
            }`}
            title="Institutional History (Resolved Reports)"
          >
            <i className="fas fa-history"></i>
          </button>
        </div>
      </div>

      {isAdmin && (activeTab === 'admin_inbox' || activeTab === 'heatmap') && (
        <div className="mb-12 space-y-8 animate-fade-in-up">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-primary p-6 rounded-[2.5rem] border border-white/5 shadow-2xl relative overflow-hidden group">
               <div className="absolute -right-4 -bottom-4 opacity-5 text-6xl group-hover:scale-110 transition-transform"><i className="fas fa-microchip"></i></div>
               <div className="text-[10px] font-black text-secondary uppercase tracking-[0.3em] mb-4">Verification Queue</div>
               <div className="text-4xl font-black text-white mb-2">{metrics.pendingApproval}</div>
               <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Reports Pending Approval</div>
            </div>
            <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-xl relative overflow-hidden group">
               <div className="absolute -right-4 -bottom-4 opacity-5 text-6xl group-hover:scale-110 transition-transform"><i className="fas fa-hand-holding-heart"></i></div>
               <div className="text-[10px] font-black text-primary/40 uppercase tracking-[0.3em] mb-4">Awaiting Verification</div>
               <div className="text-4xl font-black text-primary mb-2">{metrics.pendingClaims}</div>
               <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Active Claim Requests</div>
            </div>
            <div className="bg-slate-100 p-6 rounded-[2.5rem] border border-slate-200 shadow-inner relative overflow-hidden group">
               <div className="absolute -right-4 -bottom-4 opacity-10 text-6xl group-hover:scale-110 transition-transform"><i className="fas fa-chart-line"></i></div>
               <div className="text-[10px] font-black text-primary/40 uppercase tracking-[0.3em] mb-4">Resolution Index</div>
               <div className="text-4xl font-black text-primary mb-2">{metrics.resolvedTotal}</div>
               <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Total Reports In History</div>
            </div>
          </div>
        </div>
      )}

      {activeTab !== 'heatmap' && (
        <div className="bg-white p-8 rounded-[3rem] shadow-2xl border border-slate-100 mb-12 animate-fade-in-up">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-4">
                  <div className="relative group">
                      <i className="fas fa-search absolute left-5 top-1/2 -translate-y-1/2 text-primary/30 group-focus-within:text-primary transition-colors"></i>
                      <input
                          type="text"
                          className="block w-full pl-14 pr-6 py-4 border-2 border-slate-50 rounded-[1.5rem] bg-slate-50 text-xs font-black text-primary placeholder:text-primary/20 focus:bg-white focus:border-primary outline-none transition-all shadow-inner"
                          placeholder="Describe identifiable marks..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                      />
                  </div>
              </div>
              <div className="md:col-span-3">
                  <select
                      className="block w-full px-6 py-4 text-xs font-black border-2 border-slate-50 rounded-[1.5rem] bg-slate-50 text-primary focus:bg-white focus:border-primary outline-none transition-all cursor-pointer shadow-inner appearance-none"
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                  >
                      {categories.map(c => (
                          <option key={c} value={c}>{c}</option>
                      ))}
                  </select>
              </div>
              <div className="md:col-span-5 flex gap-4 items-center">
                  <div className="flex-1">
                    <input
                        type="date"
                        className="block w-full px-6 py-4 border-2 border-slate-50 rounded-[1.5rem] bg-slate-50 text-[10px] font-black text-primary focus:bg-white focus:border-primary outline-none transition-all shadow-inner"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>
                  <span className="text-primary/10 font-black text-lg">/</span>
                  <div className="flex-1">
                    <input
                        type="date"
                        className="block w-full px-6 py-4 border-2 border-slate-50 rounded-[1.5rem] bg-slate-50 text-[10px] font-black text-primary focus:bg-white focus:border-primary outline-none transition-all shadow-inner"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
              </div>
          </div>
        </div>
      )}

      {activeTab === 'heatmap' ? (
        <AdminHeatmap items={items} />
      ) : filteredItems.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
            {filteredItems.map((item, idx) => (
                <div key={item.id} className="animate-fade-in-up" style={{ animationDelay: `${idx * 80}ms` }}>
                  <ItemCard 
                      item={item} 
                      onClick={(i) => onNavigate('detail', i.id)} 
                      showClaimant={activeTab === 'history' || activeTab === 'admin_inbox'}
                      adminActions={isAdmin && activeTab === 'admin_inbox' ? {
                        onApprove: handleQuickApprove,
                        onVerify: handleQuickVerify
                      } : undefined}
                  />
                </div>
            ))}
        </div>
      ) : (
        <div className="text-center py-40 bg-white rounded-[4rem] border-4 border-dashed border-slate-50 shadow-inner animate-fade-in">
            <div className="w-24 h-24 bg-slate-50 rounded-[2.5rem] flex items-center justify-center mx-auto mb-8 text-slate-200 shadow-xl border border-slate-100">
                <i className={`fas ${activeTab === 'admin_inbox' ? 'fa-check-circle' : activeTab === 'history' ? 'fa-history' : 'fa-inbox'} text-5xl`}></i>
            </div>
            <h3 className="text-2xl font-black text-primary tracking-tight mb-3">
                {activeTab === 'admin_inbox' ? 'All Cleared' : activeTab === 'history' ? 'History Empty' : 'Registry Empty'}
            </h3>
            <p className="text-primary/40 text-xs font-bold uppercase tracking-[0.2em] max-w-sm mx-auto">
                {activeTab === 'admin_inbox' 
                  ? "Security protocols are up to date. No pending triage required."
                  : activeTab === 'history' 
                  ? "No officially resolved reports are stored in the archival log."
                  : "No inventory records match the current search filters."
                }
            </p>
        </div>
      )}
    </div>
  );
};
