import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { 
  Plus, 
  CreditCard, 
  Users, 
  TrendingUp, 
  AlertCircle,
  LogOut,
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

export default function LenderDashboard() {
  const { currentUser, logout } = useAuth();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalCreditDistributed: 0,
    totalCreditRepaid: 0,
    pendingAmount: 0,
    activeFriends: 0,
    recentTransactions: []
  });
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [showAssignCredit, setShowAssignCredit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showAllTransactions, setShowAllTransactions] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [transactionToDelete, setTransactionToDelete] = useState<CreditTransaction | null>(null);
  const [expandedFriend, setExpandedFriend] = useState<string | null>(null);
  const [showDeleteFriendModal, setShowDeleteFriendModal] = useState(false);
  const [friendToDelete, setFriendToDelete] = useState<Friend | null>(null);
  
  // Month and Year dropdown state
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [showMonthDropdown, setShowMonthDropdown] = useState(false);
  const [showYearDropdown, setShowYearDropdown] = useState(false);

  // Generate month and year options
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i);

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

    setStats(prevStats => ({
      totalCreditDistributed: totalDistributed,
      totalCreditRepaid: totalRepaid,
      pendingAmount,
      activeFriends: prevStats.activeFriends,
      recentTransactions: filteredTransactions.slice(0, 5)
    }));
  }, [filteredTransactions]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      if (!target.closest('.dropdown-container')) {
        setShowMonthDropdown(false);
        setShowYearDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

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

      setStats(prevStats => ({
        totalCreditDistributed: totalDistributed,
        totalCreditRepaid: totalRepaid,
        pendingAmount,
        activeFriends: prevStats.activeFriends,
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
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <CreditCard className="h-8 w-8 text-primary-600 mr-3" />
              <h1 className="text-xl font-semibold text-gray-900">Slice Credit Manager</h1>
            </div>
            
            {/* Month and Year Dropdowns */}
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-600">Filter by:</span>
                
                {/* Month Dropdown */}
                <div className="relative dropdown-container">
                  <button
                    onClick={() => setShowMonthDropdown(!showMonthDropdown)}
                    className="flex items-center space-x-1 px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-md border border-gray-300"
                  >
                    <span>{months[selectedMonth]}</span>
                    <ChevronDown size={14} className="text-gray-500" />
                  </button>
                  
                  {showMonthDropdown && (
                    <div className="absolute top-full left-0 mt-1 w-32 bg-white border border-gray-300 rounded-md shadow-lg z-10 max-h-48 overflow-y-auto">
                      {months.map((month, index) => (
                        <button
                          key={month}
                          onClick={() => {
                            setSelectedMonth(index);
                            setShowMonthDropdown(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 ${
                            selectedMonth === index ? 'bg-primary-50 text-primary-700' : 'text-gray-700'
                          }`}
                        >
                          {month}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Year Dropdown */}
                <div className="relative dropdown-container">
                  <button
                    onClick={() => setShowYearDropdown(!showYearDropdown)}
                    className="flex items-center space-x-1 px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-md border border-gray-300"
                  >
                    <span>{selectedYear}</span>
                    <ChevronDown size={14} className="text-gray-500" />
                  </button>
                  
                  {showYearDropdown && (
                    <div className="absolute top-full left-0 mt-1 w-20 bg-white border border-gray-300 rounded-md shadow-lg z-10 max-h-48 overflow-y-auto">
                      {years.map((year) => (
                        <button
                          key={year}
                          onClick={() => {
                            setSelectedYear(year);
                            setShowYearDropdown(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 ${
                            selectedYear === year ? 'bg-primary-50 text-primary-700' : 'text-gray-700'
                          }`}
                        >
                          {year}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center space-x-4">
                <span className="text-sm text-gray-600">Welcome, {currentUser?.name}</span>
                <button
                  onClick={logout}
                  className="flex items-center text-gray-600 hover:text-gray-900"
                >
                  <LogOut size={16} className="mr-1" />
                  Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Current Filter Indicator */}
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Calendar className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium text-blue-800">
                Showing data for {months[selectedMonth]} {selectedYear}
              </span>
              <span className="text-sm text-blue-600">
                ({filteredTransactions.length} transaction{filteredTransactions.length !== 1 ? 's' : ''})
              </span>
            </div>
            <button
              onClick={() => {
                setSelectedMonth(new Date().getMonth());
                setSelectedYear(new Date().getFullYear());
              }}
              className="text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              Reset to Current Month
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="card">
            <div className="flex items-center">
              <div className="p-2 bg-primary-100 rounded-lg">
                <CreditCard className="h-6 w-6 text-primary-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Distributed</p>
                <p className="text-2xl font-bold text-gray-900">₹{stats.totalCreditDistributed.toLocaleString()}</p>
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
                <p className="text-2xl font-bold text-gray-900">₹{stats.totalCreditRepaid.toLocaleString()}</p>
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
                <p className="text-2xl font-bold text-gray-900">₹{stats.pendingAmount.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="p-2 bg-primary-100 rounded-lg">
                <Users className="h-6 w-6 text-primary-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Active Friends</p>
                <p className="text-2xl font-bold text-gray-900">{stats.activeFriends}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex space-x-4 mb-8">
          <button
            onClick={() => setShowAddFriend(true)}
            className="btn-primary flex items-center"
          >
            <UserPlus size={16} className="mr-2" />
            Add Friend
          </button>
          <button
            onClick={() => setShowAssignCredit(true)}
            className="btn-primary flex items-center"
          >
            <Plus size={16} className="mr-2" />
            Assign Credit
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
                  <div key={transaction.id} className="flex justify-between items-center p-3 bg-warning-100 rounded-lg">
                    <div>
                      <p className="font-medium text-warning-900">{friend?.name || 'Unknown'}</p>
                      <p className="text-sm text-warning-700">{transaction.description}</p>
                      <p className="text-sm text-warning-700">
                        Due: {dueDate.toLocaleDateString()} ({daysUntilDue === 0 ? 'Today' : `${daysUntilDue} days`})
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-warning-900">₹{transaction.amount.toLocaleString()}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Friends List */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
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
              <div className="space-y-3">
                {friends
                  .map((friend) => {
                    const friendTransactions = filteredTransactions.filter(t => t.friendId === friend.id);
                    const totalOwed = friendTransactions
                      .filter(t => t.status !== 'repaid')
                      .reduce((sum, t) => sum + t.amount, 0);
                    return { friend, totalOwed };
                  })
                  .sort((a, b) => b.totalOwed - a.totalOwed) // Sort by highest to lowest owed amount
                  .map(({ friend, totalOwed }) => {
                    const friendTransactions = filteredTransactions.filter(t => t.friendId === friend.id);
                    const isExpanded = expandedFriend === friend.id;

                  return (
                    <div key={friend.id} className="border border-gray-200 rounded-lg overflow-hidden">
                      {/* Friend Card Header */}
                      <div 
                        className="flex items-center justify-between p-3 bg-gray-50 hover:bg-gray-100 cursor-pointer transition-colors"
                        onClick={() => setExpandedFriend(isExpanded ? null : friend.id)}
                      >
                        <div className="flex items-center">
                          <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                            <span className="text-primary-600 font-medium">
                              {friend.name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div className="ml-3">
                            <p className="font-medium text-gray-900">{friend.name}</p>
                            <p className="text-sm text-gray-500">{friend.email}</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-3">
                          <div className="text-right">
                            <p className="font-medium text-gray-900">₹{totalOwed.toLocaleString()}</p>
                            <p className="text-sm text-gray-500">
                              {friendTransactions.length} transaction{friendTransactions.length !== 1 ? 's' : ''}
                            </p>
                          </div>
                          <div className={`transform transition-transform ${isExpanded ? 'rotate-180' : ''}`}>
                            <ChevronDown size={16} className="text-gray-500" />
                          </div>
                        </div>
                      </div>

                      {/* Expanded Friend Details */}
                      {isExpanded && (
                        <div className="border-t border-gray-200 bg-white p-4">
                          <div className="space-y-4">
                            {/* Friend Details */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <h4 className="text-sm font-medium text-gray-700 mb-2">Contact Information</h4>
                                <div className="space-y-1">
                                  <p className="text-sm text-gray-600">
                                    <span className="font-medium">Name:</span> {friend.name}
                                  </p>
                                  <p className="text-sm text-gray-600">
                                    <span className="font-medium">Email:</span> {friend.email}
                                  </p>
                                  {friend.phone && (
                                    <p className="text-sm text-gray-600">
                                      <span className="font-medium">Phone:</span> {friend.phone}
                                    </p>
                                  )}
                                  <p className="text-sm text-gray-600">
                                    <span className="font-medium">Added:</span> {friend.createdAt instanceof Date ? friend.createdAt.toLocaleDateString() : new Date(friend.createdAt).toLocaleDateString()}
                                  </p>
                                </div>
                              </div>
                              
                              <div>
                                <h4 className="text-sm font-medium text-gray-700 mb-2">Transaction Summary</h4>
                                <div className="space-y-1">
                                  <p className="text-sm text-gray-600">
                                    <span className="font-medium">Total Transactions:</span> {friendTransactions.length}
                                  </p>
                                  <p className="text-sm text-gray-600">
                                    <span className="font-medium">Total Owed:</span> ₹{totalOwed.toLocaleString()}
                                  </p>
                                  <p className="text-sm text-gray-600">
                                    <span className="font-medium">Status:</span> {totalOwed > 0 ? 'Has Outstanding Amount' : 'All Paid'}
                                  </p>
                                </div>
                              </div>
                            </div>

                            {/* Recent Transactions for this friend */}
                            {friendTransactions.length > 0 && (
                              <div>
                                <h4 className="text-sm font-medium text-gray-700 mb-2">Recent Transactions</h4>
                                <div className="space-y-2 max-h-32 overflow-y-auto">
                                  {friendTransactions.slice(0, 3).map((transaction) => (
                                    <div key={transaction.id} className="flex justify-between items-center text-sm p-2 bg-gray-50 rounded">
                                      <div>
                                        <p className="font-medium text-gray-900">{transaction.description}</p>
                                        <p className="text-xs text-gray-500">
                                          {transaction.date instanceof Date ? transaction.date.toLocaleDateString() : new Date(transaction.date).toLocaleDateString()}
                                        </p>
                                      </div>
                                      <div className="text-right">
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
                                className="flex items-center text-red-600 hover:text-red-800 hover:bg-red-50 px-3 py-2 rounded-md transition-colors"
                              >
                                <Trash2 size={16} className="mr-2" />
                                Delete Friend
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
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
                    <div key={transaction.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{friend?.name || 'Unknown'}</p>
                        <p className="text-sm text-gray-500">{transaction.description}</p>
                        <p className="text-xs text-gray-400">
                          {transaction.date instanceof Date ? transaction.date.toLocaleDateString() : new Date(transaction.date).toLocaleDateString()}
                        </p>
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
                      <div className="flex items-center space-x-3">
                        <div className="text-right">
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
      <div className="bg-white rounded-lg max-w-md w-full p-6">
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
          <div className="flex space-x-3 pt-4">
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
      <div className="bg-white rounded-lg max-w-md w-full p-6">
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
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Payment Schedule</label>
            <div className="space-y-2">
              <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-sm font-medium text-blue-800 mb-1">📅 Monthly Payment Schedule</p>
                <p className="text-xs text-blue-600">
                  Borrower will pay on the 5th of every month, regardless of selected date.
                </p>
              </div>
              <div className="text-xs text-gray-600">
                <p>• Selected date is for lender reference only</p>
                <p>• Borrower payments are always due on 5th of each month</p>
              </div>
            </div>
          </div>
          <div className="flex space-x-3 pt-4">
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