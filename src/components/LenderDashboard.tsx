import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { 
  Plus, 
  CreditCard, 
  Users, 
  TrendingUp, 
  AlertCircle,
  UserPlus,
  Calendar,
  ChevronDown,
  Trash2
} from 'lucide-react';
import { Friend, CreditTransaction, DashboardStats } from '../types';
import { db } from '../firebase';
import { 
  collection, 
  query, 
  where, 
  addDoc, 
  serverTimestamp,
  onSnapshot,
  deleteDoc,
  doc
} from 'firebase/firestore';

interface LenderDashboardProps {
  selectedMonth: number;
  selectedYear: number;
}

export default function LenderDashboard({ selectedMonth, selectedYear }: LenderDashboardProps) {
  const { currentUser } = useAuth();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalCreditDistributed: 0,
    totalCreditRepaid: 0,
    pendingAmount: 0,
    activeFriends: 0,
    monthlyPendingAmount: 0,
    recentTransactions: []
  });
     const [showAddFriend, setShowAddFriend] = useState(false);
   const [showAssignCredit, setShowAssignCredit] = useState(false);
   const [showGroupCredit, setShowGroupCredit] = useState(false);
   const [loading, setLoading] = useState(true);
  const [showAllTransactions, setShowAllTransactions] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [transactionToDelete, setTransactionToDelete] = useState<CreditTransaction | null>(null);
  const [expandedFriend, setExpandedFriend] = useState<string | null>(null);
  const [showDeleteFriendModal, setShowDeleteFriendModal] = useState(false);
  const [friendToDelete, setFriendToDelete] = useState<Friend | null>(null);

  // Generate month and year options
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];



  // Filter transactions based on selected month and year
  const filteredTransactions = transactions.filter(transaction => {
    const transactionDate = transaction.date instanceof Date ? transaction.date : new Date(transaction.date);
    return transactionDate.getMonth() === selectedMonth && transactionDate.getFullYear() === selectedYear;
  });

  // Recalculate stats when month/year selection changes
  useEffect(() => {
    const totalDistributed = filteredTransactions.reduce((sum, t) => sum + t.amount, 0);
    const totalRepaid = filteredTransactions
      .filter(t => t.status === 'repaid')
      .reduce((sum, t) => sum + t.amount, 0);
    const pendingAmount = filteredTransactions
      .filter(t => t.status === 'pending')
      .reduce((sum, t) => sum + t.amount, 0);

    // Calculate monthly pending amount for current month
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    const monthlyPendingAmount = transactions
      .filter(t => {
        const transactionDate = t.date instanceof Date ? t.date : new Date(t.date);
        return t.isInstallment && 
               t.status === 'pending' && 
               transactionDate.getMonth() === currentMonth && 
               transactionDate.getFullYear() === currentYear;
      })
      .reduce((sum, t) => sum + (t.monthlyAmount || 0), 0);

    setStats(prevStats => ({
      totalCreditDistributed: totalDistributed,
      totalCreditRepaid: totalRepaid,
      pendingAmount,
      activeFriends: prevStats.activeFriends,
      monthlyPendingAmount,
      recentTransactions: filteredTransactions.slice(0, 5)
    }));
  }, [filteredTransactions, transactions]);



  // Delete transaction function
  const handleDeleteTransaction = async (transaction: CreditTransaction) => {
    try {
      await deleteDoc(doc(db, 'transactions', transaction.id));
      setShowDeleteModal(false);
      setTransactionToDelete(null);
    } catch (error) {
      console.error('Error deleting transaction:', error);
    }
  };

  // Delete friend function
  const handleDeleteFriend = async (friend: Friend) => {
    try {
      // First delete all transactions for this friend
      const friendTransactions = transactions.filter(t => t.friendId === friend.id);
      for (const transaction of friendTransactions) {
        await deleteDoc(doc(db, 'transactions', transaction.id));
      }
      
      // Then delete the friend
      await deleteDoc(doc(db, 'friends', friend.id));
      setShowDeleteFriendModal(false);
      setFriendToDelete(null);
      setExpandedFriend(null);
    } catch (error) {
      console.error('Error deleting friend:', error);
    }
  };

  // Check for upcoming monthly payments (due in next 7 days)
  const upcomingPayments = transactions.filter(t => {
    if (t.status !== 'pending' || !t.dueDate) return false;
    const dueDate = new Date(t.dueDate);
    const today = new Date();
    const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return daysUntilDue >= 0 && daysUntilDue <= 7;
  });

  useEffect(() => {
    if (!currentUser) return;

    // Listen to friends
    const friendsQuery = query(
      collection(db, 'friends'),
      where('lenderId', '==', currentUser.id)
    );

    const unsubscribeFriends = onSnapshot(friendsQuery, (snapshot) => {
      const friendsData = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt)
        };
      }) as Friend[];
      setFriends(friendsData);
      
      // Update stats when friends change
      setStats(prevStats => ({
        ...prevStats,
        activeFriends: friendsData.length
      }));
    });

    // Listen to transactions
    const transactionsQuery = query(
      collection(db, 'transactions'),
      where('lenderId', '==', currentUser.id)
    );

    const unsubscribeTransactions = onSnapshot(transactionsQuery, (snapshot) => {
      const transactionsData = snapshot.docs.map(doc => {
        const data = doc.data();
        const transaction = {
          id: doc.id,
          ...data,
          date: data.date?.toDate ? data.date.toDate() : (data.date ? new Date(data.date) : new Date()),
          dueDate: data.dueDate?.toDate ? data.dueDate.toDate() : (data.dueDate ? new Date(data.dueDate) : undefined),
          customDueDate: data.customDueDate?.toDate ? data.customDueDate.toDate() : (data.customDueDate ? new Date(data.customDueDate) : null),
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt),
          updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : new Date(data.updatedAt)
        };
        return transaction;
      }) as CreditTransaction[];
      setTransactions(transactionsData);
      
      // Calculate stats based on filtered transactions
      const totalDistributed = transactionsData.reduce((sum, t) => sum + t.amount, 0);
      const totalRepaid = transactionsData
        .filter(t => t.status === 'repaid')
        .reduce((sum, t) => sum + t.amount, 0);
      const pendingAmount = transactionsData
        .filter(t => t.status === 'pending')
        .reduce((sum, t) => sum + t.amount, 0);

      // Calculate monthly pending amount for current month
      const currentMonth = new Date().getMonth();
      const currentYear = new Date().getFullYear();
      const monthlyPendingAmount = transactionsData
        .filter(t => 
          t.status === 'pending' && 
          t.isInstallment && 
          t.monthlyAmount &&
          t.date.getMonth() === currentMonth &&
          t.date.getFullYear() === currentYear
        )
        .reduce((sum, t) => sum + (t.monthlyAmount || 0), 0);

      setStats(prevStats => ({
        totalCreditDistributed: totalDistributed,
        totalCreditRepaid: totalRepaid,
        pendingAmount,
        activeFriends: prevStats.activeFriends,
        monthlyPendingAmount,
        recentTransactions: transactionsData.slice(0, 5)
      }));
    });

    setLoading(false);

    return () => {
      unsubscribeFriends();
      unsubscribeTransactions();
    };
  }, [currentUser]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="py-8">
        {/* Current Filter Indicator */}
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between space-y-3 sm:space-y-0">
            <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-1 sm:space-y-0 sm:space-x-2">
              <div className="flex items-center space-x-2">
                <Calendar className="h-5 w-5 text-blue-600" />
                <span className="text-sm font-medium text-blue-800">
                  Showing data for {months[selectedMonth]} {selectedYear}
                </span>
              </div>
              <span className="text-sm text-blue-600 sm:ml-2">
                ({filteredTransactions.length} transaction{filteredTransactions.length !== 1 ? 's' : ''})
              </span>
            </div>

          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 sm:gap-6 mb-8">
          <div className="card">
            <div className="flex items-center">
              <div className="p-2 bg-primary-100 rounded-lg">
                <CreditCard className="h-6 w-6 text-primary-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Distributed</p>
                <p className="text-xl sm:text-2xl font-bold text-gray-900">₹{stats.totalCreditDistributed.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="p-2 bg-success-100 rounded-lg">
                <TrendingUp className="h-6 w-6 text-success-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Repaid</p>
                <p className="text-xl sm:text-2xl font-bold text-gray-900">₹{stats.totalCreditRepaid.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="p-2 bg-warning-100 rounded-lg">
                <AlertCircle className="h-6 w-6 text-warning-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Pending</p>
                <p className="text-xl sm:text-2xl font-bold text-gray-900">₹{stats.pendingAmount.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Calendar className="h-6 w-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Monthly Pending</p>
                <p className="text-xl sm:text-2xl font-bold text-gray-900">₹{stats.monthlyPendingAmount.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <div className="card sm:col-span-2 lg:col-span-1">
            <div className="flex items-center">
              <div className="p-2 bg-primary-100 rounded-lg">
                <Users className="h-6 w-6 text-primary-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Active Friends</p>
                <p className="text-xl sm:text-2xl font-bold text-gray-900">{stats.activeFriends}</p>
              </div>
            </div>
          </div>
        </div>

                 {/* Action Buttons */}
         <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-4 mb-8">
           <button
             onClick={() => setShowAddFriend(true)}
             className="btn-primary flex items-center justify-center"
           >
             <UserPlus size={16} className="mr-2" />
             Add Friend
           </button>
           <button
             onClick={() => setShowAssignCredit(true)}
             className="btn-primary flex items-center justify-center"
           >
             <Plus size={16} className="mr-2" />
             Assign Credit
           </button>
           <button
             onClick={() => setShowGroupCredit(true)}
             className="btn-primary flex items-center justify-center"
           >
             <Users size={16} className="mr-2" />
             Group Credit
           </button>
         </div>

        {/* Monthly Payment Reminder */}
        {upcomingPayments.length > 0 && (
          <div className="card mb-6 bg-warning-50 border-warning-200">
            <div className="flex items-center mb-4">
              <Calendar className="h-6 w-6 text-warning-600 mr-2" />
              <h2 className="text-lg font-semibold text-warning-800">Upcoming Monthly Payments</h2>
            </div>
            <div className="space-y-3">
              {upcomingPayments.map((transaction) => {
                const friend = friends.find(f => f.id === transaction.friendId);
                const dueDate = transaction.dueDate ? new Date(transaction.dueDate) : new Date();
                const daysUntilDue = Math.ceil((dueDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
                return (
                  <div key={transaction.id} className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-3 bg-warning-100 rounded-lg space-y-2 sm:space-y-0">
                    <div className="w-full sm:w-auto">
                      <p className="font-medium text-warning-900">{friend?.name || 'Unknown'}</p>
                      <p className="text-sm text-warning-700">{transaction.description}</p>
                      <p className="text-sm text-warning-700">
                        Due: {dueDate.toLocaleDateString()} ({daysUntilDue === 0 ? 'Today' : `${daysUntilDue} days`})
                      </p>
                    </div>
                    <div className="text-left sm:text-right w-full sm:w-auto">
                      <p className="font-bold text-warning-900">₹{transaction.amount.toLocaleString()}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Friends List */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 lg:gap-8">
          <div className="card">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Friends</h2>
            {friends.length === 0 ? (
              <div className="text-center py-8">
                <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No friends added yet</p>
                <button
                  onClick={() => setShowAddFriend(true)}
                  className="text-primary-600 hover:text-primary-700 text-sm font-medium mt-2"
                >
                  Add your first friend
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {(() => {
                  // Process individual friends
                  const friendsData = friends.map(friend => {
                    const friendTransactions = filteredTransactions.filter(t => t.friendId === friend.id);
                    const totalOwed = friendTransactions
                      .filter(t => t.status !== 'repaid')
                      .reduce((sum, t) => sum + t.amount, 0);

                    const currentMonth = new Date().getMonth();
                    const currentYear = new Date().getFullYear();
                    const monthlyPending = friendTransactions
                      .filter(t =>
                        t.status === 'pending' &&
                        t.isInstallment &&
                        t.monthlyAmount &&
                        t.date.getMonth() === currentMonth &&
                        t.date.getFullYear() === currentYear
                      )
                      .reduce((sum, t) => sum + (t.monthlyAmount || 0), 0);

                    return {
                      friend,
                      totalOwed,
                      monthlyPending,
                      transactions: friendTransactions
                    };
                  });

                  // Filter and sort friends
                  const filteredFriends = friendsData
                    .filter(item => item.totalOwed > 0 || item.transactions.length > 0)
                    .sort((a, b) => b.totalOwed - a.totalOwed);

                  // Only return the friend card, no else/group logic!
                  return filteredFriends.map((item) => {
                    const isExpanded = expandedFriend === item.friend.id;
                    const { friend, totalOwed, monthlyPending, transactions } = item;

                    return (
                      <div key={friend.id} className="border border-gray-200 rounded-lg overflow-hidden">
                        {/* Friend Card Header */}
                        <div
                          className="flex items-center justify-between p-3 bg-gray-50 hover:bg-gray-100 cursor-pointer transition-colors"
                          onClick={() => setExpandedFriend(isExpanded ? null : friend.id)}
                        >
                          <div className="flex items-center min-w-0 flex-1">
                            <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center flex-shrink-0">
                              <span className="text-primary-600 font-medium">
                                {friend.name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <div className="ml-3 min-w-0 flex-1">
                              <p className="font-medium text-gray-900 truncate">{friend.name}</p>
                              <p className="text-sm text-gray-500 truncate">{friend.email}</p>
                            </div>
                          </div>
                          <div className="flex items-center space-x-3 ml-3">
                            <div className="text-right">
                              <div className="flex flex-col items-end">
                                <div className="flex flex-col items-end">
                                  <p className="text-xs text-gray-500">Total Owed</p>
                                  <p className="font-medium text-gray-900 text-sm sm:text-base">₹{totalOwed.toLocaleString()}</p>
                                </div>
                                {monthlyPending > 0 && (
                                  <div className="flex flex-col items-end mt-1">
                                    <p className="text-xs text-blue-500">Monthly</p>
                                    <p className="text-sm text-blue-600 font-medium">₹{monthlyPending.toLocaleString()}</p>
                                  </div>
                                )}
                                <p className="text-sm text-gray-500 mt-1">
                                  {transactions.length} transaction{transactions.length !== 1 ? 's' : ''}
                                </p>
                              </div>
                            </div>
                            <div className={`transform transition-transform ${isExpanded ? 'rotate-180' : ''}`}>
                              <ChevronDown size={16} className="text-gray-500" />
                            </div>
                          </div>
                        </div>

                        {/* Friend Card Content */}
                        {isExpanded && (
                          <div className="p-4 bg-white">
                            {/* Transaction Summary */}
                            <div className="mb-4">
                              <h4 className="text-sm font-medium text-gray-700 mb-2">Transaction Summary</h4>
                              <div className="space-y-1">
                                <p className="text-sm text-gray-600">
                                  <span className="font-medium">Total Transactions:</span> {transactions.length}
                                </p>
                                <p className="text-sm text-gray-600">
                                  <span className="font-medium">Total Owed:</span> ₹{totalOwed.toLocaleString()}
                                </p>
                                <p className="text-sm text-gray-600">
                                  <span className="font-medium">Status:</span> {totalOwed > 0 ? 'Has Outstanding Amount' : 'All Paid'}
                                </p>
                                {transactions.some(t => t.isInstallment) && (
                                  <div className="mt-2 p-2 bg-purple-50 rounded border border-purple-200">
                                    <p className="text-xs font-medium text-purple-800">📅 Installment Summary</p>
                                    {transactions
                                      .filter(t => t.isInstallment)
                                      .map(t => (
                                        <p key={t.id} className="text-xs text-purple-700">
                                          {t.description}: ₹{t.monthlyAmount?.toLocaleString()}/month ({t.paidInstallments || 0}/12)
                                        </p>
                                      ))}
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Recent Transactions for this friend */}
                            {transactions.length > 0 && (
                              <div>
                                <h4 className="text-sm font-medium text-gray-700 mb-2">Recent Transactions</h4>
                                <div className="space-y-2 max-h-32 overflow-y-auto">
                                  {transactions.slice(0, 3).map((transaction) => (
                                    <div key={transaction.id} className="flex justify-between items-center text-sm p-2 bg-gray-50 rounded">
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center space-x-2">
                                          <p className="font-medium text-gray-900 truncate">{transaction.description}</p>
                                          {transaction.isGroupCredit && transaction.groupName && (
                                            <span className="inline-flex items-center px-1.5 py-0.5 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                                              <Users size={10} className="mr-1" />
                                              {transaction.groupName}
                                            </span>
                                          )}
                                        </div>
                                        <p className="text-xs text-gray-500">
                                          {transaction.date instanceof Date ? transaction.date.toLocaleDateString() : new Date(transaction.date).toLocaleDateString()}
                                        </p>
                                      </div>
                                      <div className="text-right ml-3 flex-shrink-0">
                                        <p className="font-medium text-gray-900">₹{transaction.amount.toLocaleString()}</p>
                                        <span className={`inline-flex px-1 py-0.5 text-xs font-medium rounded-full ${
                                          transaction.status === 'repaid'
                                            ? 'bg-success-100 text-success-800'
                                            : transaction.status === 'overdue'
                                            ? 'bg-red-100 text-red-800'
                                            : 'bg-warning-100 text-warning-800'
                                        }`}>
                                          {transaction.status}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Delete Friend Button */}
                            <div className="pt-3 border-t border-gray-200">
                              <button
                                onClick={() => {
                                  setFriendToDelete(friend);
                                  setShowDeleteFriendModal(true);
                                }}
                                className="flex items-center text-red-600 hover:text-red-800 hover:bg-red-50 px-3 py-2 rounded-md transition-colors w-full sm:w-auto justify-center sm:justify-start"
                              >
                                <Trash2 size={16} className="mr-2" />
                                Delete Friend
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            )}
          </div>

          {/* Recent Transactions */}
          <div className="card">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Transactions</h2>
            {transactions.length === 0 ? (
              <div className="text-center py-8">
                <CreditCard className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No transactions yet</p>
                <button
                  onClick={() => setShowAssignCredit(true)}
                  className="text-primary-600 hover:text-primary-700 text-sm font-medium mt-2"
                >
                  Assign your first credit
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {(showAllTransactions ? filteredTransactions : filteredTransactions.slice(0, 5)).map((transaction) => {
                  const friend = friends.find(f => f.id === transaction.friendId);
                  return (
                    <div key={transaction.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3 bg-gray-50 rounded-lg space-y-2 sm:space-y-0">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <p className="font-medium text-gray-900 truncate">{friend?.name || 'Unknown'}</p>
                          {transaction.isGroupCredit && transaction.groupName && (
                            <span className="inline-flex items-center px-1.5 py-0.5 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                              <Users size={10} className="mr-1" />
                              {transaction.groupName}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-500 truncate">{transaction.description}</p>
                        <p className="text-xs text-gray-400">
                          {transaction.date instanceof Date ? transaction.date.toLocaleDateString() : new Date(transaction.date).toLocaleDateString()}
                        </p>
                        {transaction.isInstallment && (
                          <p className="text-xs text-purple-600">
                            📅 Installment: ₹{transaction.monthlyAmount?.toLocaleString()}/month ({transaction.paidInstallments || 0}/12)
                          </p>
                        )}
                        {transaction.customDueDate && (
                          <p className="text-xs text-blue-600">
                            Custom: {(() => {
                              try {
                                const customDate = transaction.customDueDate instanceof Date 
                                  ? transaction.customDueDate 
                                  : new Date(transaction.customDueDate);
                                return customDate.toLocaleDateString();
                              } catch (error) {
                                return 'Invalid Date';
                              }
                            })()}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center space-x-3 w-full sm:w-auto justify-between sm:justify-end">
                        <div className="text-left sm:text-right">
                          <p className="font-medium text-gray-900">₹{transaction.amount.toLocaleString()}</p>
                          <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                            transaction.status === 'repaid' 
                              ? 'bg-success-100 text-success-800'
                              : transaction.status === 'overdue'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-warning-100 text-warning-800'
                          }`}>
                            {transaction.status}
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            setTransactionToDelete(transaction);
                            setShowDeleteModal(true);
                          }}
                          className="p-1 text-red-600 hover:text-red-800 hover:bg-red-50 rounded"
                          title="Delete transaction"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {filteredTransactions.length > 5 && (
              <div className="mt-4 text-center">
                <button
                  onClick={() => setShowAllTransactions(!showAllTransactions)}
                  className="text-primary-600 hover:text-primary-700 text-sm font-medium"
                >
                  {showAllTransactions ? 'Show Less' : `Show All ${filteredTransactions.length} Transactions`}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Friend Modal */}
      {showAddFriend && (
        <AddFriendModal 
          onClose={() => setShowAddFriend(false)}
          onSuccess={() => setShowAddFriend(false)}
        />
      )}

             {/* Assign Credit Modal */}
       {showAssignCredit && (
         <AssignCreditModal 
           friends={friends}
           onClose={() => setShowAssignCredit(false)}
           onSuccess={() => setShowAssignCredit(false)}
         />
       )}

       {/* Group Credit Modal */}
       {showGroupCredit && (
         <GroupCreditModal 
           friends={friends}
           onClose={() => setShowGroupCredit(false)}
           onSuccess={() => setShowGroupCredit(false)}
         />
       )}



       {/* Delete Transaction Modal */}
      {showDeleteModal && transactionToDelete && (
        <DeleteTransactionModal
          transaction={transactionToDelete}
          friend={friends.find(f => f.id === transactionToDelete.friendId)}
          onClose={() => {
            setShowDeleteModal(false);
            setTransactionToDelete(null);
          }}
          onConfirm={() => handleDeleteTransaction(transactionToDelete)}
        />
      )}

      {/* Delete Friend Modal */}
      {showDeleteFriendModal && friendToDelete && (
        <DeleteFriendModal
          friend={friendToDelete}
          transactions={transactions.filter(t => t.friendId === friendToDelete.id)}
          onClose={() => {
            setShowDeleteFriendModal(false);
            setFriendToDelete(null);
          }}
          onConfirm={() => handleDeleteFriend(friendToDelete)}
        />
      )}
    </div>
  );
}

// Delete Transaction Modal Component
function DeleteTransactionModal({ 
  transaction, 
  friend,
  onClose, 
  onConfirm 
}: { 
  transaction: CreditTransaction; 
  friend?: Friend;
  onClose: () => void; 
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full p-6">
        <div className="flex items-center mb-4">
          <div className="p-2 bg-red-100 rounded-lg mr-3">
            <Trash2 className="h-6 w-6 text-red-600" />
          </div>
          <h2 className="text-lg font-semibold text-gray-900">Delete Transaction</h2>
        </div>
        
        <div className="mb-6">
          <p className="text-gray-600 mb-4">
            Are you sure you want to delete this transaction? This action cannot be undone.
          </p>
          
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm font-medium text-gray-700">Friend:</span>
                <span className="text-sm text-gray-900">{friend?.name || 'Unknown'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium text-gray-700">Description:</span>
                <span className="text-sm text-gray-900">{transaction.description}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium text-gray-700">Amount:</span>
                <span className="text-sm font-bold text-gray-900">₹{transaction.amount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium text-gray-700">Date:</span>
                <span className="text-sm text-gray-900">
                  {transaction.date instanceof Date ? transaction.date.toLocaleDateString() : new Date(transaction.date).toLocaleDateString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium text-gray-700">Status:</span>
                <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                  transaction.status === 'repaid' 
                    ? 'bg-success-100 text-success-800'
                    : transaction.status === 'overdue'
                    ? 'bg-red-100 text-red-800'
                    : 'bg-warning-100 text-warning-800'
                }`}>
                  {transaction.status}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex space-x-3">
          <button
            onClick={onClose}
            className="btn-secondary flex-1"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="btn-primary flex-1 bg-red-600 hover:bg-red-700 border-red-600 hover:border-red-700"
          >
            Delete Transaction
          </button>
        </div>
      </div>
    </div>
  );
}

// Delete Friend Modal Component
function DeleteFriendModal({ 
  friend, 
  transactions,
  onClose, 
  onConfirm 
}: { 
  friend: Friend; 
  transactions: CreditTransaction[];
  onClose: () => void; 
  onConfirm: () => void;
}) {
  const totalOwed = transactions
    .filter(t => t.status !== 'repaid')
    .reduce((sum, t) => sum + t.amount, 0);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full p-6">
        <div className="flex items-center mb-4">
          <div className="p-2 bg-red-100 rounded-lg mr-3">
            <Trash2 className="h-6 w-6 text-red-600" />
          </div>
          <h2 className="text-lg font-semibold text-gray-900">Delete Friend</h2>
        </div>
        
        <div className="mb-6">
          <p className="text-red-600 mb-4 font-medium">
            ⚠️ Warning: This will permanently delete the friend and all their transactions!
          </p>
          
          <div className="bg-gray-50 rounded-lg p-4 mb-4">
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm font-medium text-gray-700">Friend Name:</span>
                <span className="text-sm text-gray-900">{friend.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium text-gray-700">Email:</span>
                <span className="text-sm text-gray-900">{friend.email}</span>
              </div>
              {friend.phone && (
                <div className="flex justify-between">
                  <span className="text-sm font-medium text-gray-700">Phone:</span>
                  <span className="text-sm text-gray-900">{friend.phone}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-sm font-medium text-gray-700">Total Transactions:</span>
                <span className="text-sm text-gray-900">{transactions.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium text-gray-700">Outstanding Amount:</span>
                <span className="text-sm font-bold text-gray-900">₹{totalOwed.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {transactions.length > 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
              <p className="text-sm text-yellow-800 mb-2">
                <strong>Transactions that will be deleted:</strong>
              </p>
              <div className="space-y-1 max-h-24 overflow-y-auto">
                {transactions.slice(0, 5).map((transaction) => (
                  <div key={transaction.id} className="flex justify-between items-center text-xs">
                    <span className="text-yellow-700">{transaction.description}</span>
                    <span className="text-yellow-700 font-medium">₹{transaction.amount.toLocaleString()}</span>
                  </div>
                ))}
                {transactions.length > 5 && (
                  <p className="text-xs text-yellow-600">... and {transactions.length - 5} more transactions</p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex space-x-3">
          <button
            onClick={onClose}
            className="btn-secondary flex-1"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="btn-primary flex-1 bg-red-600 hover:bg-red-700 border-red-600 hover:border-red-700"
          >
            Delete Friend & All Transactions
          </button>
        </div>
      </div>
    </div>
  );
}

// Add Friend Modal Component
function AddFriendModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const { currentUser } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    try {
      await addDoc(collection(db, 'friends'), {
        name,
        email,
        phone,
        lenderId: currentUser?.id,
        createdAt: serverTimestamp()
      });
      onSuccess();
    } catch (error) {
      console.error('Error adding friend:', error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full p-4 sm:p-6 mx-4">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Add Friend</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phone (optional)</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary flex-1"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary flex-1 disabled:opacity-50"
            >
              {loading ? 'Adding...' : 'Add Friend'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Assign Credit Modal Component
function AssignCreditModal({ 
  friends, 
  onClose, 
  onSuccess 
}: { 
  friends: Friend[]; 
  onClose: () => void; 
  onSuccess: () => void;
}) {
  const { currentUser } = useAuth();
  const [friendId, setFriendId] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [isInstallment, setIsInstallment] = useState(false);
  const [monthlyAmount, setMonthlyAmount] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    try {
      // Find the selected friend to get their email
      const selectedFriend = friends.find(f => f.id === friendId);
      if (!selectedFriend) {
        throw new Error('Selected friend not found');
      }



      // Calculate payment due date - always 5th of next month for borrower
      const now = new Date();
      const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 5);
      const paymentDueDate = nextMonth;



      const transactionData = {
        friendId,
        lenderId: currentUser?.id,
        borrowerEmail: selectedFriend.email, // Add borrower's email for easy querying
        amount: parseFloat(amount),
        description,
        date: serverTimestamp(), // Use server timestamp for accurate creation date
        dueDate: paymentDueDate, // Always 5th of month for borrower
        customDueDate: dueDate && dueDate.trim() !== '' ? new Date(dueDate) : null, // For lender reference only
        status: 'pending',
        isInstallment: isInstallment,
        monthlyAmount: isInstallment ? parseFloat(monthlyAmount) : null,
        totalInstallments: isInstallment ? 12 : null,
        paidInstallments: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      const docRef = await addDoc(collection(db, 'transactions'), transactionData);
      onSuccess();
    } catch (error) {
      console.error('Error assigning credit:', error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full p-4 sm:p-6 mx-4 max-h-[90vh] overflow-y-auto">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Assign Credit</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Friend</label>
            <select
              value={friendId}
              onChange={(e) => setFriendId(e.target.value)}
              className="input-field"
              required
            >
              <option value="">Select a friend</option>
              {friends.map((friend) => (
                <option key={friend.id} value={friend.id}>
                  {friend.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Amount (₹)</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="input-field"
              min="0"
              step="0.01"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-field"
              rows={3}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Select Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="input-field"
            />
          </div>
          
          {/* Installment Toggle */}
          <div>
            <label className="flex items-center space-x-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isInstallment}
                onChange={(e) => setIsInstallment(e.target.checked)}
                className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
              />
              <span className="text-sm font-medium text-gray-700">Enable Installment Payment (12 months)</span>
            </label>
          </div>

          {/* Monthly Amount Input */}
          {isInstallment && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Monthly Amount (₹)</label>
              <input
                type="number"
                value={monthlyAmount}
                onChange={(e) => setMonthlyAmount(e.target.value)}
                className="input-field"
                min="0"
                step="0.01"
                required={isInstallment}
                placeholder="Enter monthly payment amount"
              />
              {monthlyAmount && amount && (
                <div className="mt-2 p-2 bg-gray-50 rounded text-xs text-gray-600">
                  <p>Total: ₹{parseFloat(amount).toLocaleString()}</p>
                  <p>Monthly: ₹{parseFloat(monthlyAmount).toLocaleString()}</p>
                  <p>Duration: 12 months</p>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Payment Schedule</label>
            <div className="space-y-2">
              <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-sm font-medium text-blue-800 mb-1">
                  {isInstallment ? '📅 Installment Payment Schedule' : '📅 Monthly Payment Schedule'}
                </p>
                <p className="text-xs text-blue-600">
                  {isInstallment 
                    ? `Borrower will pay ₹${monthlyAmount || 0} on the 5th of every month for 12 months.`
                    : 'Borrower will pay on the 5th of every month, regardless of selected date.'
                  }
                </p>
              </div>
              <div className="text-xs text-gray-600">
                <p>• Selected date is for lender reference only</p>
                <p>• Borrower payments are always due on 5th of each month</p>
                {isInstallment && (
                  <p>• Installment payments will be tracked monthly</p>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary flex-1"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary flex-1 disabled:opacity-50"
            >
              {loading ? 'Assigning...' : 'Assign Credit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Group Credit Modal Component
function GroupCreditModal({ 
  friends, 
  onClose, 
  onSuccess 
}: { 
  friends: Friend[]; 
  onClose: () => void; 
  onSuccess: () => void;
}) {
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser || selectedFriends.length === 0) return;

    setLoading(true);
    try {
      const groupId = `group_${Date.now()}`;
      const totalAmount = parseFloat(amount);
      const amountPerFriend = totalAmount / selectedFriends.length;

      // Create individual transactions for each selected friend
      for (const friendId of selectedFriends) {
        const friend = friends.find(f => f.id === friendId);
        if (!friend) continue;

        const transactionData = {
          friendId,
          lenderId: currentUser.id,
          borrowerEmail: friend.email,
          amount: amountPerFriend,
          description: `${description} (Group: ${groupName})`,
          date: new Date(date),
          status: 'pending' as const,
          isInstallment: false,
          // Group credit fields
          isGroupCredit: true,
          groupName,
          groupId,
          groupMembers: selectedFriends,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };

        await addDoc(collection(db, 'transactions'), transactionData);
      }

      onSuccess();
    } catch (error) {
      console.error('Error creating group credit:', error);
    } finally {
      setLoading(false);
    }
  }

  const handleFriendToggle = (friendId: string) => {
    setSelectedFriends(prev => 
      prev.includes(friendId) 
        ? prev.filter(id => id !== friendId)
        : [...prev, friendId]
    );
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center mb-6">
            <div className="p-2 bg-primary-100 rounded-lg mr-3">
              <Users className="h-6 w-6 text-primary-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900">Create Group Credit</h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Group Name *</label>
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="input-field"
                placeholder="e.g., Movie Night, Trip to Goa"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="input-field"
                rows={3}
                placeholder="Describe what this group credit is for..."
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Select Friends *</label>
              {friends.length === 0 ? (
                <div className="text-center py-4 bg-gray-50 rounded-lg">
                  <p className="text-gray-500">No friends available. Please add friends first.</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto border border-gray-300 rounded-lg p-3">
                  {friends.map((friend) => (
                    <label key={friend.id} className="flex items-center space-x-3 cursor-pointer hover:bg-gray-50 p-2 rounded">
                      <input
                        type="checkbox"
                        checked={selectedFriends.includes(friend.id)}
                        onChange={() => handleFriendToggle(friend.id)}
                        className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                      />
                      <span className="text-sm text-gray-900">{friend.name}</span>
                      <span className="text-xs text-gray-500">({friend.email})</span>
                    </label>
                  ))}
                </div>
              )}
              {selectedFriends.length > 0 && (
                <p className="text-xs text-gray-600 mt-1">
                  Selected: {selectedFriends.length} friend(s) - Amount per person: ₹{amount && selectedFriends.length > 0 ? (parseFloat(amount) / selectedFriends.length).toFixed(2) : '0'}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Total Amount (₹) *</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input-field"
                min="0"
                step="0.01"
                placeholder="Enter total amount for the group"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input-field"
                required
              />
            </div>

            <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary flex-1"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || selectedFriends.length === 0}
                className="btn-primary flex-1 disabled:opacity-50"
              >
                {loading ? 'Creating...' : 'Create Group Credit'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

