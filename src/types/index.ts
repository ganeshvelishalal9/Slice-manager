export interface User {
  id: string;
  email: string;
  name: string;
  role: 'lender' | 'borrower';
  currentRole: 'lender' | 'borrower'; // Track which role is currently active
  createdAt: Date;
  profileImage?: string;
}

export interface Friend {
  id: string;
  name: string;
  email: string;
  phone?: string;
  profileImage?: string;
  createdAt: Date;
  lenderId: string;
}

export interface CreditTransaction {
  id: string;
  friendId: string;
  lenderId: string;
  borrowerEmail: string;
  amount: number;
  description: string;
  date: Date;
  dueDate?: Date;
  customDueDate?: Date; // For lender reference only
  status: 'pending' | 'repaid' | 'overdue';
  isInstallment: boolean;
  monthlyAmount?: number;
  totalInstallments?: number;
  paidInstallments?: number;
  // Group credit fields
  isGroupCredit?: boolean;
  groupName?: string;
  groupId?: string;
  groupMembers?: string[]; // Array of friend IDs in the group
  createdAt: Date;
  updatedAt: Date;
}

export interface Repayment {
  id: string;
  transactionId: string;
  borrowerEmail: string;
  amount: number;
  date: Date;
  method: 'cash' | 'upi' | 'bank_transfer' | 'other';
  notes?: string;
  confirmedByLender: boolean;
  createdAt: Date;
}

export interface DashboardStats {
  totalCreditDistributed: number;
  totalCreditRepaid: number;
  pendingAmount: number;
  activeFriends: number;
  monthlyPendingAmount: number;
  recentTransactions: CreditTransaction[];
} 