
export type ItemStatus = 'reported' | 'matched' | 'claimed' | 'returned' | 'pending_approval' | 'rejected';
export type ItemType = 'lost' | 'found';

export interface Claim {
  id: string;
  claimantName: string;
  claimantEmail: string;
  message: string;
  timestamp: string;
  status: 'Pending Verification' | 'Approved' | 'Rejected';
  adminReply?: string;
  adminReplyTimestamp?: string;
  adminId?: string;
  verificationPhotoUrl?: string;
  approvedBy?: string;
  aiAnalysis?: {
    score: number;
    reasoning: string;
  };
}

export interface Item {
  id: string;
  type: ItemType;
  title: string;
  description: string;
  category: string;
  location: string;
  date: string;
  dateEnd?: string;
  imageUrl?: string;
  status: ItemStatus;
  contactEmail: string;
  contactName: string;
  handedOverTo?: string;
  aiTags?: string[];
  claims?: Claim[];
  approvedByAdmin?: string;
  isEscalated?: boolean;
  adminMessage?: string;
  // Official Triage Audit Fields
  adminInstructions?: string;
  adminInstructionsBy?: string;
  adminInstructionsAt?: string;
  rejectionReason?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  // Audit Fields (Closure)
  closedBy?: string;
  closedAt?: string;
  closurePhoto?: string;
  closureReason?: string;
  // Audit Fields (Reopen)
  reopenedBy?: string;
  reopenedAt?: string;
  reopenReason?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'faculty' | 'admin';
}

export interface MatchSuggestion {
  itemId: string;
  confidence: number;
  reason: string;
}
