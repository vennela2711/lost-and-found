
import React, { useState, useEffect, useRef } from 'react';
import { Item, MatchSuggestion, Claim } from '../types';
import { MockDb } from '../services/mockDb';
import { GeminiService } from '../services/gemini';

interface ItemDetailProps {
  itemId: string;
  onBack: () => void;
  onNavigateToItem: (id: string) => void;
}

export const ItemDetail: React.FC<ItemDetailProps> = ({ itemId, onBack, onNavigateToItem }) => {
  const [item, setItem] = useState<Item | undefined>();
  const [matches, setMatches] = useState<MatchSuggestion[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimMessage, setClaimMessage] = useState('');
  const [verificationPhotoUrl, setVerificationPhotoUrl] = useState('');
  const [claimStatus, setClaimStatus] = useState<'idle' | 'sending' | 'success'>('idle');
  const [adminReplyTexts, setAdminReplyTexts] = useState<Record<string, string>>({});
  const [analyzingClaimId, setAnalyzingClaimId] = useState<string | null>(null);
  
  // Resolution Handover States
  const [showResolutionModal, setShowResolutionModal] = useState(false);
  const [resolutionPhoto, setResolutionPhoto] = useState<string | null>(null);
  const [closureReason, setClosureReason] = useState('');
  const [isCameraActive, setIsCameraActive] = useState(false);
  
  // Reopen States
  const [showReopenModal, setShowReopenModal] = useState(false);
  const [reopenReasonInput, setReopenReasonInput] = useState('');

  // Triage States (Approval/Rejection of Item Report)
  const [showTriageApproveModal, setShowTriageApproveModal] = useState(false);
  const [showTriageRejectModal, setShowTriageRejectModal] = useState(false);
  const [triageInstructions, setTriageInstructions] = useState('');
  const [triageRejectionReason, setTriageRejectionReason] = useState('');

  // Claim Approval Modal State
  const [confirmApprovalData, setConfirmApprovalData] = useState<{ claimId: string; action: 'Approved' | 'Rejected' } | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const currentUser = MockDb.getCurrentUser();
  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    const found = MockDb.getItemById(itemId);
    setItem(found);
    setMatches([]); 
    setClaimStatus('idle'); 
    setClaimMessage('');
    setVerificationPhotoUrl('');
  }, [itemId]);

  // Camera Management
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setIsCameraActive(true);
      }
    } catch (err) {
      console.error("Camera Access Error:", err);
      alert("Institutional Security Protocol: Camera access is mandatory for handover verification.");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg');
        setResolutionPhoto(dataUrl);
        stopCamera();
      }
    }
  };

  const handleRunMatch = async () => {
    if (!item) return;
    setLoadingMatches(true);
    const targetType = item.type === 'lost' ? 'found' : 'lost';
    const allItems = MockDb.getItems();
    const candidates = allItems.filter(i => i.type === targetType && i.status !== 'returned');
    const results = await GeminiService.findMatches(item, candidates);
    setMatches(results);
    setLoadingMatches(false);
  };

  const handleRunAiVerification = async (claimId: string) => {
    if (!item || !item.claims) return;
    const claim = item.claims.find(c => c.id === claimId);
    if (!claim) return;

    setAnalyzingClaimId(claimId);
    try {
      const result = await GeminiService.analyzeClaim(item, claim);
      const updatedClaims = item.claims.map(c => 
        c.id === claimId ? { ...c, aiAnalysis: result } : c
      );
      MockDb.updateItem(item.id, { claims: updatedClaims });
      setItem(prev => prev ? { ...prev, claims: updatedClaims } : undefined);
    } catch (e) {
      console.error(e);
    } finally {
      setAnalyzingClaimId(null);
    }
  };

  // Official Report Triage: APPROVE
  const handleFinalTriageApprove = () => {
    if (!item || !currentUser || !triageInstructions.trim()) return;
    
    const updates: Partial<Item> = { 
      status: 'reported', 
      approvedByAdmin: currentUser.email,
      adminInstructions: triageInstructions.trim(),
      adminInstructionsBy: currentUser.email,
      adminInstructionsAt: new Date().toISOString()
    };
    
    MockDb.updateItem(item.id, updates);
    setItem(prev => prev ? { ...prev, ...updates } : undefined);
    setShowTriageApproveModal(false);
    setTriageInstructions('');
    alert("Report Formally Approved. Public registry updated.");
  };

  // Official Report Triage: REJECT
  const handleFinalTriageReject = () => {
    if (!item || !currentUser || !triageRejectionReason.trim()) return;
    
    const updates: Partial<Item> = { 
      status: 'rejected',
      rejectedBy: currentUser.email,
      rejectionReason: triageRejectionReason.trim(),
      rejectedAt: new Date().toISOString()
    };
    
    MockDb.updateItem(item.id, updates);
    setItem(prev => prev ? { ...prev, ...updates } : undefined);
    setShowTriageRejectModal(false);
    setTriageRejectionReason('');
    alert("Report Rejected. Submitter has been notified via dashboard.");
  };

  const handleClaimSubmit = () => {
    if (!claimMessage.trim() || !item || !currentUser) return;
    setClaimStatus('sending');
    setTimeout(() => {
        const newClaim: Claim = {
            id: Date.now().toString(),
            claimantName: currentUser.name,
            claimantEmail: currentUser.email,
            message: claimMessage,
            timestamp: new Date().toISOString(),
            status: 'Pending Verification',
            verificationPhotoUrl: verificationPhotoUrl || undefined
        };
        const updatedClaims = [...(item.claims || []), newClaim];
        MockDb.updateItem(item.id, { claims: updatedClaims });
        setItem(prev => prev ? { ...prev, claims: updatedClaims } : undefined);
        setClaimStatus('success');
    }, 1200);
  };
  
  const initiateClaimAction = (claimId: string, action: 'Approved' | 'Rejected') => {
    setConfirmApprovalData({ claimId, action });
  };

  const finalizeClaimAction = () => {
    if (!currentUser || !isAdmin || !item || !item.claims || !confirmApprovalData) return;
    const { claimId, action } = confirmApprovalData;
    
    const defaultMsg = action === 'Approved' ? 'Ownership Verified. Collect your item at the Campus Security Hub.' : 'Verification failed.';
    const adminReply = adminReplyTexts[claimId]?.trim() || defaultMsg;
    
    const updatedClaims = item.claims.map(c => 
        c.id === claimId ? { 
          ...c, 
          status: action, 
          adminReply, 
          adminId: currentUser.email, 
          adminReplyTimestamp: new Date().toISOString(),
          approvedBy: currentUser.email 
        } : c
    );

    const updates: Partial<Item> = { claims: updatedClaims };
    if (action === 'Approved') updates.status = 'claimed';
    
    MockDb.updateItem(item.id, updates);
    const updatedItem = MockDb.getItemById(item.id);
    if (updatedItem) setItem(updatedItem);
    setConfirmApprovalData(null);
  };

  const handleReopenClaim = (claimId: string) => {
    if (!item || !isAdmin || !item.claims) return;
    if (window.confirm("PROTOCOL: Reset this claim to 'Pending Verification'?")) {
      const updatedClaims = item.claims.map(c =>
        c.id === claimId ? { ...c, status: 'Pending Verification' as const, adminReply: undefined, adminId: undefined, adminReplyTimestamp: undefined, approvedBy: undefined } : c
      );
      const updates: Partial<Item> = { claims: updatedClaims };
      const currentClaim = item.claims.find(c => c.id === claimId);
      if (currentClaim?.status === 'Approved' && item.status === 'claimed') {
          updates.status = 'reported';
      }
      MockDb.updateItem(item.id, updates);
      setItem(prev => prev ? { ...prev, ...updates } : undefined);
    }
  };

  const handleStartResolution = () => {
    setShowResolutionModal(true);
    setResolutionPhoto(null);
    setClosureReason('');
  };

  const handleFinalizeArchive = () => {
    if (!item || !resolutionPhoto || closureReason.trim().length < 5 || !currentUser) return;
    
    MockDb.updateItem(item.id, { 
        status: 'returned', 
        closedAt: new Date().toISOString(),
        closedBy: currentUser.email,
        closurePhoto: resolutionPhoto,
        closureReason: closureReason.trim()
    });
    
    stopCamera();
    setShowResolutionModal(false);
    alert("Ticket Formally Resolved. Report moved to Institutional History.");
    onBack();
  };

  const handleConfirmReopen = () => {
    if (!item || !currentUser) return;
    
    const updates: Partial<Item> = { 
      status: 'reported',
      closedAt: undefined,
      closedBy: undefined,
      closurePhoto: undefined,
      closureReason: undefined,
      reopenedBy: currentUser.email,
      reopenedAt: new Date().toISOString(),
      reopenReason: reopenReasonInput.trim()
    };
    
    MockDb.updateItem(item.id, updates);
    setItem(prev => prev ? { ...prev, ...updates } : undefined);
    setShowReopenModal(false);
    setReopenReasonInput('');
    alert("Ticket Re-opened. Case has returned to active tracking.");
  };

  if (!item) return <div className="p-20 text-center font-black">Record Not Found</div>;

  const isOwner = currentUser?.email === item.contactEmail;
  const myClaim = item.claims?.find(c => c.claimantEmail === currentUser?.email);
  const isPendingApproval = item.status === 'pending_approval';
  const isRejected = item.status === 'rejected';
  const isHandoverComplete = item.status === 'returned';
  const isClaimed = item.status === 'claimed';
  
  const approvedClaim = item.claims?.find(c => c.status === 'Approved');

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 animate-fade-in">
      <div className="flex items-center justify-between mb-8">
        <button 
          onClick={onBack} 
          className="btn-animate bg-white px-6 py-3 rounded-2xl shadow-sm border border-primary/10 flex items-center font-black text-[10px] uppercase tracking-widest text-primary hover:text-accent group transition-all"
        >
          <i className="fas fa-arrow-left mr-3 group-hover:-translate-x-1 transition-transform"></i>
          Back to Browse
        </button>

        {isHandoverComplete && (
          <div className="px-6 py-3 bg-accent text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg flex items-center">
            <i className="fas fa-history mr-3"></i> ARCHIVED HISTORY RECORD
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        <div className="lg:col-span-2 space-y-10">
          
          {/* STUDENT ONLY: Official Security Instructions (Approved Report) */}
          {!isAdmin && item.adminInstructions && !isRejected && (
            <div className="animate-fade-in-up bg-white rounded-[2.5rem] p-8 border-l-[12px] border-primary shadow-xl relative overflow-hidden border border-primary/5">
                <div className="absolute top-0 right-0 p-10 opacity-5 text-9xl pointer-events-none transform translate-x-1/4 -translate-y-1/4 text-primary">
                  <i className="fas fa-shield-halved"></i>
                </div>
                <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary shadow-sm">
                        <i className="fas fa-map-location-dot"></i>
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-accent uppercase tracking-[0.2em]">Official Recovery Directive</h3>
                        <p className="text-[8px] font-black text-primary uppercase tracking-[0.3em]">Institutional Collection Instructions</p>
                      </div>
                    </div>
                    <div className="bg-neutral rounded-2xl p-6 border border-primary/10 mb-6">
                       <p className="text-accent font-bold leading-relaxed text-lg italic">"{item.adminInstructions}"</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-6">
                      <div className="text-[9px] font-black text-accent/40 uppercase tracking-widest">Sent By: {item.adminInstructionsBy}</div>
                      <div className="text-[9px] font-black text-accent/40 uppercase tracking-widest">Time: {new Date(item.adminInstructionsAt!).toLocaleString()}</div>
                    </div>
                </div>
            </div>
          )}

          {/* STUDENT ONLY: Rejection Notice */}
          {!isAdmin && isRejected && (
            <div className="animate-fade-in-up bg-white rounded-[2.5rem] p-8 border-l-[12px] border-rose-500 shadow-xl relative overflow-hidden border border-rose-100">
                <div className="absolute top-0 right-0 p-10 opacity-5 text-9xl pointer-events-none transform translate-x-1/4 -translate-y-1/4 text-rose-500">
                  <i className="fas fa-ban"></i>
                </div>
                <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 bg-rose-100 rounded-xl flex items-center justify-center text-rose-500 shadow-sm">
                        <i className="fas fa-circle-exclamation"></i>
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-rose-600 uppercase tracking-[0.2em]">Report Rejected</h3>
                        <p className="text-[8px] font-black text-rose-400 uppercase tracking-[0.3em]">Institutional Triage Result</p>
                      </div>
                    </div>
                    <div className="bg-rose-50 rounded-2xl p-6 border border-rose-100 mb-6">
                       <p className="text-rose-900 font-bold leading-relaxed text-lg italic">"{item.rejectionReason}"</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-6">
                      <div className="text-[9px] font-black text-rose-400 uppercase tracking-widest">Logged By: {item.rejectedBy}</div>
                      <div className="text-[9px] font-black text-rose-400 uppercase tracking-widest">At: {new Date(item.rejectedAt!).toLocaleString()}</div>
                    </div>
                </div>
            </div>
          )}

          <div className={`bg-white rounded-[2.5rem] shadow-xl border overflow-hidden ${isHandoverComplete ? 'border-primary/20' : 'border-primary/5'}`}>
            <div className={`p-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-8 text-white ${isHandoverComplete ? 'bg-accent' : (isRejected ? 'bg-rose-600' : 'bg-primary')}`}>
                <div>
                    <div className="text-[10px] font-black text-white/40 uppercase tracking-[0.4em] mb-2">TICKET ID: {item.id.slice(0, 8).toUpperCase()}</div>
                    <h1 className="text-4xl font-black tracking-tight mb-4 text-white">{item.title}</h1>
                    <div className="text-[10px] font-black flex flex-wrap gap-x-8 gap-y-3 uppercase tracking-[0.2em] text-white/70">
                        <span><i className="far fa-calendar-alt mr-2 text-secondary"></i> {new Date(item.date).toLocaleDateString()}</span>
                        <span><i className="fas fa-map-marker-alt mr-2 text-secondary"></i> <span className="text-white">{item.location}</span></span>
                    </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={`px-6 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-[0.3em] border shadow-md ${item.type === 'lost' ? 'bg-rose-500 border-rose-400 text-white' : 'bg-teal-500 border-teal-400 text-white'}`}>{item.type} Report</span>
                </div>
            </div>
            
            <div className="p-10">
                {isHandoverComplete && (
                  <div className="mb-10 space-y-6 animate-fade-in-up">
                      <div className="p-10 bg-teal-50 rounded-[2.5rem] border-4 border-teal-100 shadow-sm flex flex-col sm:flex-row items-center gap-8">
                          <div className="w-16 h-16 bg-teal-500 text-white rounded-2xl flex items-center justify-center shadow-lg shrink-0"><i className="fas fa-check-double text-2xl"></i></div>
                          <div>
                            <h3 className="text-xl font-black text-teal-900 tracking-tight">Case Officially Resolved</h3>
                            <p className="text-sm font-bold text-teal-700/70 mt-1 uppercase tracking-widest">Institutional Handover Completed</p>
                          </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-neutral p-6 rounded-3xl border border-primary/5">
                            <label className="block text-[9px] font-black text-accent/40 uppercase tracking-widest mb-4">Resolution Note</label>
                            <p className="text-sm font-bold italic text-accent">"{item.closureReason || 'No detailed reason provided.'}"</p>
                        </div>
                        <div className="bg-neutral p-6 rounded-3xl border border-primary/5 flex items-center justify-between">
                            <div>
                                <label className="block text-[9px] font-black text-accent/40 uppercase tracking-widest mb-1">Restored To</label>
                                <p className="text-sm font-black text-accent">{approvedClaim?.claimantName || 'Authenticated Owner'}</p>
                            </div>
                            <div className="text-right">
                                <label className="block text-[9px] font-black text-accent/40 uppercase tracking-widest mb-1">Admin Signature</label>
                                <p className="text-[10px] font-black text-accent/70">{item.closedBy}</p>
                            </div>
                        </div>
                      </div>
                  </div>
                )}

                {isAdmin && isPendingApproval && (
                  <div className="mb-10 p-8 bg-neutral rounded-[2.5rem] border-4 border-primary/20 flex flex-col sm:flex-row items-center justify-between shadow-lg gap-6">
                    <div className="flex items-center text-accent">
                       <div className="w-14 h-14 bg-primary rounded-2xl flex items-center justify-center text-white mr-5 border-4 border-white shadow-md"><i className="fas fa-user-check text-2xl"></i></div>
                       <div><div className="font-black text-lg text-accent tracking-tight">Triage Required</div><div className="text-[10px] font-black text-primary uppercase tracking-[0.2em]">Initial Report Review</div></div>
                    </div>
                    <div className="flex gap-4">
                      <button onClick={() => setShowTriageRejectModal(true)} className="btn-animate px-6 py-4 bg-white text-rose-500 border border-rose-100 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px]">Reject Report</button>
                      <button onClick={() => setShowTriageApproveModal(true)} className="btn-animate px-8 py-4 bg-primary text-white rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] animate-pulse-slow">Approve & Send Location</button>
                    </div>
                  </div>
                )}

                {!isHandoverComplete && (
                   <>
                    <div className="bg-neutral p-8 rounded-3xl italic font-bold text-accent text-lg mb-10 shadow-inner border border-primary/5 leading-relaxed">"{item.description}"</div>
                    {item.imageUrl && (
                      <div className="mb-10 rounded-3xl overflow-hidden border-8 border-white shadow-xl">
                        <img src={item.imageUrl} alt={item.title} className="max-h-[600px] w-full object-contain bg-neutral" />
                      </div>
                    )}
                   </>
                )}
                
                <div className="flex flex-col sm:flex-row gap-6 pt-10 border-t border-primary/5">
                    {!isHandoverComplete && !isPendingApproval && !isRejected && !isAdmin && !isOwner && !myClaim && !isClaimed && (
                        <button 
                          onClick={() => setShowClaimModal(true)} 
                          className="btn-animate flex-1 bg-primary text-white px-10 py-5 rounded-2xl font-black uppercase tracking-[0.2em] text-xs shadow-xl shadow-primary/20 animate-pulse-slow"
                        >
                          <i className="fas fa-hand-holding-heart mr-3"></i>
                          Claim this Item
                        </button>
                    )}
                    {!isHandoverComplete && !isRejected && (
                      <button onClick={handleRunMatch} disabled={loadingMatches} className="btn-animate flex-1 border-4 border-secondary/30 bg-white text-primary px-10 py-5 rounded-2xl font-black uppercase tracking-[0.2em] text-xs">
                          {loadingMatches ? <i className="fas fa-circle-notch fa-spin mr-4"></i> : <i className="fas fa-magic mr-4 text-primary"></i>} AI Assist Match
                      </button>
                    )}
                </div>
            </div>
          </div>

          {item.claims && item.claims.length > 0 && !isHandoverComplete && (
            <div id="engagement-registry" className="bg-white rounded-[2.5rem] shadow-xl border border-primary/5 overflow-hidden">
                <div className="bg-neutral border-b border-primary/5 p-8"><h3 className="text-xs font-black text-accent uppercase tracking-[0.4em] flex items-center"><i className="fas fa-clipboard-check mr-4 text-primary text-lg"></i> Claim Registry</h3></div>
                <div className="divide-y divide-primary/5">
                    {item.claims.map((claim) => (
                        <div key={claim.id} className="p-10">
                          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-6 mb-8">
                              <div className="flex items-center">
                                  <div className="h-16 w-16 rounded-[1.5rem] bg-primary/10 flex items-center justify-center text-primary mr-6 shadow-sm border-2 border-white"><i className="fas fa-user-shield text-2xl"></i></div>
                                  <div>
                                      <div className="font-black text-accent text-xl tracking-tight mb-1">{claim.claimantName}</div>
                                      <div className="text-[9px] font-black text-accent/40 uppercase tracking-widest">{new Date(claim.timestamp).toLocaleString()}</div>
                                  </div>
                              </div>
                              <div className="flex flex-col sm:flex-row items-end sm:items-center gap-3">
                                {isAdmin && claim.status === 'Pending Verification' && (
                                  <button onClick={() => handleRunAiVerification(claim.id)} disabled={analyzingClaimId === claim.id} className="btn-animate px-6 py-2 text-[9px] font-black uppercase tracking-[0.2em] rounded-2xl border-2 bg-primary/5 border-primary/20 text-primary">
                                    {analyzingClaimId === claim.id ? <i className="fas fa-robot fa-spin mr-2"></i> : <i className="fas fa-robot mr-2"></i>}
                                    {analyzingClaimId === claim.id ? 'Analyzing...' : 'AI Verify'}
                                  </button>
                                )}
                                <span className={`px-6 py-2 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] border shadow-sm ${claim.status === 'Approved' ? 'bg-teal-500 text-white border-teal-400' : claim.status === 'Rejected' ? 'bg-rose-500 text-white border-rose-400' : 'bg-primary/10 text-primary border-primary/20'}`}>{claim.status}</span>
                                {isAdmin && claim.status !== 'Pending Verification' && <button onClick={() => handleReopenClaim(claim.id)} className="btn-animate px-6 py-2 text-[9px] font-black uppercase tracking-[0.2em] text-accent bg-white border-2 border-primary/5 rounded-2xl flex items-center"><i className="fas fa-rotate-left mr-2"></i> Reset</button>}
                              </div>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
                             <div className="md:col-span-2">
                                <div className="bg-white border-4 border-neutral rounded-[2rem] p-8 text-accent font-bold italic shadow-sm h-full relative">
                                    <div className="absolute top-0 left-0 w-2 h-full bg-primary/40"></div>
                                    <p className="leading-relaxed text-lg text-accent/80 font-medium">"{claim.message}"</p>
                                </div>
                             </div>
                          </div>

                          {isAdmin && claim.status === 'Pending Verification' && (
                             <div className="ml-10 space-y-4">
                                <textarea className="w-full bg-neutral border-4 border-primary/5 rounded-3xl p-6 text-sm font-bold text-accent placeholder:text-accent/20 outline-none focus:bg-white focus:border-primary transition-all shadow-inner" rows={2} placeholder="Location & collection instructions..." value={adminReplyTexts[claim.id] || ''} onChange={(e) => setAdminReplyTexts({...adminReplyTexts, [claim.id]: e.target.value})}></textarea>
                                <div className="flex justify-end gap-6">
                                    <button onClick={() => initiateClaimAction(claim.id, 'Rejected')} className="btn-animate px-10 py-4 text-[10px] font-black uppercase tracking-[0.3em] text-rose-500 bg-white border-4 border-rose-50 rounded-2xl">Decline</button>
                                    <button onClick={() => initiateClaimAction(claim.id, 'Approved')} className="btn-animate px-12 py-4 text-[11px] font-black uppercase tracking-[0.3em] text-white bg-teal-500 rounded-2xl border-b-8 border-teal-700 animate-pulse-slow">Confirm Approval</button>
                                </div>
                             </div>
                          )}
                        </div>
                    ))}
                </div>
            </div>
          )}
        </div>

        <div className="space-y-8">
            {/* RESOLUTION Management Panel */}
            {isAdmin && !isHandoverComplete && !isRejected && (
                <div className="bg-accent rounded-[2.5rem] shadow-xl border-4 border-primary/10 p-10 relative overflow-hidden group">
                    <div className="absolute top-0 left-0 w-3 h-full bg-primary"></div>
                    <div className="absolute -right-4 -bottom-4 opacity-10 text-7xl text-white group-hover:scale-110 transition-transform"><i className="fas fa-lock"></i></div>
                    <h3 className="text-[11px] font-black text-white/40 uppercase tracking-[0.3em] mb-6">Resolution Handover</h3>
                    <button 
                      onClick={handleStartResolution} 
                      className="btn-animate w-full px-8 py-5 bg-primary text-white rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] border-b-4 border-accent/40 hover:bg-secondary shadow-xl shadow-primary/20"
                    >
                      <i className="fas fa-camera mr-4"></i> Finalize & Close Ticket
                    </button>
                </div>
            )}

            {isAdmin && (isHandoverComplete || isRejected) && (
                <div className="bg-white rounded-[2.5rem] shadow-xl border border-primary/10 p-10 relative overflow-hidden group">
                    <div className="absolute top-0 left-0 w-3 h-full bg-primary/40"></div>
                    <h3 className="text-[11px] font-black text-accent/40 uppercase tracking-[0.3em] mb-8">Archival Protocol</h3>
                    <button 
                      onClick={() => setShowReopenModal(true)} 
                      title="Re-open this case for further investigation."
                      className="btn-animate w-full px-8 py-5 bg-neutral text-accent border border-primary/20 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] border-b-4 border-primary/10 shadow-md"
                    >
                      <i className="fas fa-undo mr-4"></i> Re-open Ticket
                    </button>
                </div>
            )}

            <div className="bg-white rounded-[2.5rem] shadow-xl border border-primary/10 p-10">
                <h3 className="text-[11px] font-black text-accent/40 uppercase tracking-[0.3em] mb-10">Verification Contact</h3>
                <div className="flex items-center mb-10">
                    <div className="h-20 w-20 rounded-[1.75rem] bg-primary/5 flex items-center justify-center text-primary mr-6 shadow-sm border border-primary/10"><i className="fas fa-user-shield text-3xl"></i></div>
                    <div><div className="text-xl font-black text-accent tracking-tight leading-none mb-2">{item.contactName}</div><div className="text-[9px] text-primary font-black uppercase tracking-[0.2em]">Contributor</div></div>
                </div>
                <div className="p-4 bg-neutral rounded-2xl border border-primary/5 text-center"><div className="text-[9px] font-black text-accent/40 uppercase mb-1">Institutional ID</div><div className="text-xs font-black text-accent truncate">{item.contactEmail}</div></div>
            </div>
        </div>
      </div>

      {/* Mandatory Modal: Approve Report & Send Location */}
      {showTriageApproveModal && (
        <div className="fixed inset-0 bg-accent/90 backdrop-blur-xl z-50 flex items-center justify-center p-6">
            <div className="bg-white rounded-[3rem] max-w-xl w-full p-10 shadow-2xl border-4 border-teal-500/20 relative">
                <div className="flex justify-between items-center mb-8">
                  <div>
                    <h3 className="text-3xl font-black tracking-tight text-accent">Approve Report</h3>
                    <p className="text-[10px] font-black text-teal-600 uppercase tracking-widest mt-1">Official Security Protocol</p>
                  </div>
                  <button onClick={() => setShowTriageApproveModal(false)} className="w-12 h-12 rounded-2xl bg-neutral flex items-center justify-center text-accent/40 hover:text-rose-500"><i className="fas fa-times"></i></button>
                </div>
                <div className="mb-8">
                    <label className="block text-[11px] font-black uppercase tracking-[0.3em] mb-4 text-accent">Location & Collection Instructions *</label>
                    <textarea 
                        className="w-full border-4 border-neutral rounded-[2rem] p-8 text-base outline-none bg-neutral/30 focus:bg-white focus:border-teal-500 transition-all shadow-inner" 
                        rows={4} 
                        placeholder="e.g., Your item is at Security Hub Wing B. Please visit between 9 AM - 4 PM with your ID." 
                        value={triageInstructions} 
                        onChange={(e) => setTriageInstructions(e.target.value)}
                    ></textarea>
                </div>
                <div className="flex gap-4">
                    <button onClick={() => setShowTriageApproveModal(false)} className="flex-1 px-8 py-5 bg-neutral text-accent/40 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px]">Cancel</button>
                    <button 
                      disabled={!triageInstructions.trim()}
                      onClick={handleFinalTriageApprove}
                      className="btn-animate flex-[2] px-8 py-5 bg-teal-500 text-white rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] shadow-lg border-b-4 border-teal-700"
                    >
                      <i className="fas fa-check mr-3"></i> Approve & Send Location
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* Mandatory Modal: Reject Report */}
      {showTriageRejectModal && (
        <div className="fixed inset-0 bg-accent/90 backdrop-blur-xl z-50 flex items-center justify-center p-6">
            <div className="bg-white rounded-[3rem] max-w-xl w-full p-10 shadow-2xl border-4 border-rose-500/20 relative">
                <div className="flex justify-between items-center mb-8">
                  <div>
                    <h3 className="text-3xl font-black tracking-tight text-accent">Reject Report</h3>
                    <p className="text-[10px] font-black text-rose-600 uppercase tracking-widest mt-1">Audit Trail Record</p>
                  </div>
                  <button onClick={() => setShowTriageRejectModal(false)} className="w-12 h-12 rounded-2xl bg-neutral flex items-center justify-center text-accent/40 hover:text-rose-500"><i className="fas fa-times"></i></button>
                </div>
                <div className="mb-8">
                    <label className="block text-[11px] font-black uppercase tracking-[0.3em] mb-4 text-accent">Mandatory Rejection Reason *</label>
                    <textarea 
                        className="w-full border-4 border-neutral rounded-[2rem] p-8 text-base outline-none bg-neutral/30 focus:bg-white focus:border-rose-500 transition-all shadow-inner" 
                        rows={4} 
                        placeholder="Detail why this report is being rejected (e.g., insufficient detail, duplicated report)..." 
                        value={triageRejectionReason} 
                        onChange={(e) => setTriageRejectionReason(e.target.value)}
                    ></textarea>
                </div>
                <div className="flex gap-4">
                    <button onClick={() => setShowTriageRejectModal(false)} className="flex-1 px-8 py-5 bg-neutral text-accent/40 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px]">Cancel</button>
                    <button 
                      disabled={!triageRejectionReason.trim()}
                      onClick={handleFinalTriageReject}
                      className="btn-animate flex-[2] px-8 py-5 bg-rose-500 text-white rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] shadow-lg border-b-4 border-rose-800"
                    >
                      <i className="fas fa-ban mr-3"></i> Confirm Rejection
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* Confirm Approval Modal (For Claims Verification) */}
      {confirmApprovalData && (
        <div className="fixed inset-0 bg-accent/90 backdrop-blur-xl z-50 flex items-center justify-center p-6">
            <div className="bg-white rounded-[3rem] max-w-xl w-full p-10 shadow-2xl border-4 border-teal-500/20 relative">
                <div className="flex justify-between items-center mb-8 text-accent">
                  <div>
                    <h3 className="text-3xl font-black tracking-tight">Confirm Approval</h3>
                    <p className="text-[10px] font-black text-teal-600 uppercase tracking-widest mt-1">Institutional Verification Audit</p>
                  </div>
                  <button onClick={() => setConfirmApprovalData(null)} className="w-12 h-12 rounded-2xl bg-neutral flex items-center justify-center text-accent/40 hover:text-rose-500"><i className="fas fa-times"></i></button>
                </div>
                <div className="bg-teal-50 p-6 rounded-2xl mb-8 flex items-start gap-4 border border-teal-100 text-teal-800">
                    <i className="fas fa-shield-check mt-1 text-teal-600"></i>
                    <p className="text-[11px] font-bold leading-relaxed uppercase tracking-wider">
                      Confirm that this claim has been verified and approved for handover. This approval action is final until the ticket is closed or manually re-opened.
                    </p>
                </div>
                <div className="flex gap-4">
                    <button onClick={() => setConfirmApprovalData(null)} className="flex-1 px-8 py-5 bg-neutral text-accent/40 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px]">Cancel</button>
                    <button 
                      onClick={finalizeClaimAction}
                      className="btn-animate flex-[2] px-8 py-5 bg-teal-500 text-white rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] shadow-lg shadow-teal-500/20 border-b-4 border-teal-700"
                    >
                      <i className="fas fa-check mr-3"></i> Confirm Approval
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* Re-open Ticket Modal */}
      {showReopenModal && (
        <div className="fixed inset-0 bg-accent/90 backdrop-blur-xl z-50 flex items-center justify-center p-6">
            <div className="bg-white rounded-[3rem] max-w-xl w-full p-10 shadow-2xl border-4 border-primary/20 relative">
                <div className="flex justify-between items-center mb-8 text-accent">
                  <div>
                    <h3 className="text-3xl font-black tracking-tight">Re-open Record</h3>
                    <p className="text-[10px] font-black text-primary uppercase tracking-widest mt-1">Audit Trail Requirement</p>
                  </div>
                  <button onClick={() => setShowReopenModal(false)} className="w-12 h-12 rounded-2xl bg-neutral flex items-center justify-center text-accent/40 hover:text-rose-500 transition-all"><i className="fas fa-times"></i></button>
                </div>
                <div className="bg-primary/5 p-6 rounded-2xl mb-8 flex items-start gap-4 border border-primary/10">
                    <i className="fas fa-triangle-exclamation text-primary mt-1"></i>
                    <p className="text-[10px] font-bold text-accent/70 leading-relaxed uppercase tracking-wider">
                      This action will return the record to the active registry. Status will reset to 'Reported'.
                    </p>
                </div>
                <div className="mb-8">
                    <textarea 
                        className="w-full bg-neutral border-4 border-primary/5 rounded-2xl p-4 text-sm font-bold text-accent outline-none focus:bg-white focus:border-primary transition-all shadow-inner" 
                        rows={3} 
                        placeholder="Detail the reason for re-opening..."
                        value={reopenReasonInput}
                        onChange={(e) => setReopenReasonInput(e.target.value)}
                    ></textarea>
                </div>
                <div className="flex gap-4">
                    <button onClick={() => setShowReopenModal(false)} className="flex-1 px-8 py-5 bg-neutral text-accent/40 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px]">Dismiss</button>
                    <button 
                      onClick={handleConfirmReopen}
                      className="btn-animate flex-[2] px-8 py-5 bg-primary text-white rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] shadow-lg shadow-primary/20 border-b-4 border-accent/40"
                    >
                      <i className="fas fa-undo mr-3"></i> Confirm Status Reset
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* Security Resolution Handover Modal */}
      {showResolutionModal && (
        <div className="fixed inset-0 bg-accent/95 backdrop-blur-2xl z-50 flex items-center justify-center p-6">
            <div className="bg-white rounded-[3rem] max-w-2xl w-full p-10 shadow-2xl border-4 border-primary/10 relative max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-8 text-accent">
                  <div>
                    <h3 className="text-3xl font-black tracking-tight">Handover Proof</h3>
                    <p className="text-[10px] font-black text-primary uppercase tracking-widest mt-1">Regulatory Security Compliance</p>
                  </div>
                  <button onClick={() => { stopCamera(); setShowResolutionModal(false); }} className="w-12 h-12 rounded-2xl bg-neutral flex items-center justify-center text-accent/40 hover:text-rose-500"><i className="fas fa-times"></i></button>
                </div>
                <div className="mb-8 aspect-video bg-accent rounded-[2.5rem] overflow-hidden border-8 border-white shadow-inner relative flex items-center justify-center">
                    {!resolutionPhoto ? (
                      <>
                        <video ref={videoRef} autoPlay playsInline className={`w-full h-full object-cover ${isCameraActive ? 'opacity-100' : 'opacity-0'}`} />
                        {!isCameraActive && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center text-white/20">
                             <i className="fas fa-video-slash text-5xl mb-4"></i>
                             <button onClick={startCamera} className="px-8 py-4 bg-primary text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl">Initialize Capture Device</button>
                          </div>
                        )}
                        {isCameraActive && (
                          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-4">
                             <button onClick={capturePhoto} className="w-16 h-16 bg-primary border-4 border-white rounded-full shadow-2xl animate-pulse flex items-center justify-center text-white"><i className="fas fa-camera text-xl"></i></button>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="relative w-full h-full">
                         <img src={resolutionPhoto} alt="Capture" className="w-full h-full object-cover" />
                         <div className="absolute top-4 right-4 bg-teal-500 text-white px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest shadow-xl"><i className="fas fa-check-circle mr-2"></i> Evidence Captured</div>
                         <button onClick={() => setResolutionPhoto(null)} className="absolute bottom-4 left-1/2 -translate-x-1/2 px-6 py-2 bg-white/20 backdrop-blur-xl text-white rounded-xl text-[9px] font-black uppercase tracking-widest border border-white/20">Recapture</button>
                      </div>
                    )}
                </div>
                {resolutionPhoto && (
                  <div className="mb-8 animate-fade-in-up">
                    <label className="block text-[11px] font-black text-accent uppercase tracking-[0.3em] mb-4">Verification Signature / Closure Justification *</label>
                    <textarea 
                        className="w-full bg-neutral border-4 border-primary/5 rounded-2xl p-4 text-sm font-bold text-accent outline-none focus:bg-white focus:border-primary transition-all shadow-inner" 
                        rows={3} 
                        placeholder="Detail how identify was verified..."
                        value={closureReason}
                        onChange={(e) => setClosureReason(e.target.value)}
                    ></textarea>
                  </div>
                )}
                <div className="flex gap-4">
                    <button onClick={() => { stopCamera(); setShowResolutionModal(false); }} className="flex-1 px-8 py-5 bg-neutral text-accent/40 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px]">Cancel</button>
                    <button disabled={!resolutionPhoto || closureReason.trim().length < 5} onClick={handleFinalizeArchive} className={`btn-animate flex-[2] px-8 py-5 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] shadow-xl transition-all ${(resolutionPhoto && closureReason.trim().length >= 5) ? 'bg-teal-500 text-white border-b-4 border-teal-700' : 'bg-neutral text-accent/20'}`}><i className="fas fa-shield-check mr-3"></i> Finalize Resolution</button>
                </div>
            </div>
        </div>
      )}

      {showClaimModal && (
        <div className="fixed inset-0 bg-accent/95 backdrop-blur-2xl z-50 flex items-center justify-center p-6 text-accent">
            <div className="bg-white rounded-[3rem] max-w-xl w-full p-12 shadow-2xl border-4 border-primary/10 relative">
                <div className="flex justify-between items-center mb-10">
                  <div><h3 className="text-3xl font-black tracking-tight">Authorization Claim</h3><p className="text-[10px] font-black text-primary uppercase tracking-widest mt-1">Ownership Validation Protocol</p></div>
                  <button onClick={() => setShowClaimModal(false)} className="w-12 h-12 rounded-2xl bg-neutral flex items-center justify-center text-accent/40 hover:text-rose-500"><i className="fas fa-times"></i></button>
                </div>
                <div className="mb-8">
                    <textarea className="w-full border-4 border-neutral rounded-[2rem] p-8 text-base font-medium outline-none bg-neutral/30 focus:bg-white focus:border-primary transition-all" rows={6} placeholder="Describe identifiers that only you would know..." value={claimMessage} onChange={(e) => setClaimMessage(e.target.value)}></textarea>
                </div>
                <div className="flex gap-6">
                    <button onClick={() => setShowClaimModal(false)} className="flex-1 px-10 py-6 text-accent/30 font-black uppercase tracking-[0.3em] text-[10px]">Cancel</button>
                    <button onClick={handleClaimSubmit} disabled={!claimMessage.trim() || claimStatus === 'sending'} className="btn-animate flex-[2] px-10 py-6 bg-primary text-white rounded-[2rem] font-black uppercase tracking-[0.3em] text-[10px] border-b-4 border-accent shadow-lg shadow-primary/20">
                      {claimStatus === 'sending' ? 'Sending...' : 'Transmit Claim'}
                    </button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};
