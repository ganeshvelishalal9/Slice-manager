import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { 
  CreditCard, 
  TrendingDown, 
  AlertCircle,
  LogOut,
  CheckCircle,
  Calendar,
  ChevronDown
} from 'lucide-react';
import { CreditTransaction, Repayment } from '../types';
import { db } from '../firebase';
import { 
  collection, 
  query, 
  where, 
  onSnapshot,
  addDoc,
  serverTimestamp,
  updateDoc,
  doc
} from 'firebase/firestore';

export default function BorrowerDashboard() {
  const { currentUser, logout } = useAuth();
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [repayments, setRepayments] = useState<Repayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showRepaymentModal, setShowRepaymentModal] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<CreditTransaction | null>(null);
  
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

  const totalReceived = filteredTransactions.reduce((sum, t) => sum + t.amount, 0);
  const totalRepaid = filteredTransactions
    .filter(t => t.status === 'repaid')
    .reduce((sum, t) => sum + t.amount, 0);
  const pendingAmount = totalReceived - totalRepaid;
  const overdueTransactions = filteredTransactions.filter(t => 
    t.status === 'pending' && t.dueDate && new Date(t.dueDate) < new Date()
  );

  // Check for upcoming monthly payments (due in next 7 days)
  const upcomingPayments = transactions.filter(t => {
    if (t.status !== 'pending' || !t.dueDate) return false;
    const dueDate = new Date(t.dueDate);
    const today = new Date();
    const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return daysUntilDue >= 0 && daysUntilDue <= 7;
  });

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



  useEffect(() => {
    if (!currentUser) return;

    // Listen to transactions where this user is the borrower
    const transactionsQuery = query(
      collection(db, 'transactions'),
      where('borrowerEmail', '==', currentUser.email)
    );

    const unsubscribeTransactions = onSnapshot(transactionsQuery, (snapshot) => {
      
      const transactionsData = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          date: data.date?.toDate ? data.date.toDate() : (data.date ? new Date(data.date) : new Date()),
          dueDate: data.dueDate?.toDate ? data.dueDate.toDate() : (data.dueDate ? new Date(data.dueDate) : undefined),
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt),
          updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : new Date(data.updatedAt)
        };
      }) as CreditTransaction[];
      setTransactions(transactionsData);
    });

    // Listen to repayments
    const unsubscribeRepayments = onSnapshot(
      collection(db, 'repayments'), 
      (snapshot) => {
        const repaymentsData = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            date: data.date?.toDate ? data.date.toDate() : new Date(data.date),
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt)
          };
        }) as Repayment[];
        setRepayments(repaymentsData);
      }
    );

    setLoading(false);

    return () => {
      unsubscribeTransactions();
      unsubscribeRepayments();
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
                <p className="text-sm font-medium text-gray-600">Total Received</p>
                <p className="text-2xl font-bold text-gray-900">₹{totalReceived.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="p-2 bg-success-100 rounded-lg">
                <CheckCircle className="h-6 w-6 text-success-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Repaid</p>
                <p className="text-2xl font-bold text-gray-900">₹{totalRepaid.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="p-2 bg-warning-100 rounded-lg">
                <TrendingDown className="h-6 w-6 text-warning-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Pending</p>
                <p className="text-2xl font-bold text-gray-900">₹{pendingAmount.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="p-2 bg-red-100 rounded-lg">
                <AlertCircle className="h-6 w-6 text-red-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Overdue</p>
                <p className="text-2xl font-bold text-gray-900">{overdueTransactions.length}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Monthly Payment Reminder */}
        {upcomingPayments.length > 0 && (
          <div className="card mb-6 bg-warning-50 border-warning-200">
            <div className="flex items-center mb-4">
              <Calendar className="h-6 w-6 text-warning-600 mr-2" />
              <h2 className="text-lg font-semibold text-warning-800">Monthly Payment Reminder</h2>
            </div>
            <div className="mb-3 p-2 bg-blue-50 rounded border border-blue-200">
              <p className="text-xs text-blue-800 font-medium">📅 Payment Schedule</p>
              <p className="text-xs text-blue-600">All payments are due on the 5th of each month</p>
            </div>
            <div className="space-y-3">
              {upcomingPayments.map((transaction) => {
                const dueDate = transaction.dueDate ? new Date(transaction.dueDate) : new Date();
                const daysUntilDue = Math.ceil((dueDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
                return (
                  <div key={transaction.id} className="flex justify-between items-center p-3 bg-warning-100 rounded-lg">
                    <div>
                      <p className="font-medium text-warning-900">{transaction.description}</p>
                      <p className="text-sm text-warning-700">
                        Due: {dueDate.toLocaleDateString()} ({daysUntilDue === 0 ? 'Today' : `${daysUntilDue} days`})
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-warning-900">₹{transaction.amount.toLocaleString()}</p>
                      <button
                        onClick={() => {
                          setSelectedTransaction(transaction);
                          setShowRepaymentModal(true);
                        }}
                        className="btn-primary text-sm mt-1"
                      >
                        Pay Now
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Transaction Breakdown */}
        <div className="card">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-semibold text-gray-900">Credit Transactions</h2>
            {pendingAmount > 0 && (
              <button
                onClick={() => {
                  const pendingTransaction = transactions.find(t => t.status === 'pending');
                  if (pendingTransaction) {
                    setSelectedTransaction(pendingTransaction);
                    setShowRepaymentModal(true);
                  }
                }}
                className="btn-primary"
              >
                Record Repayment
              </button>
            )}
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="text-center py-8">
              <CreditCard className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No credit transactions for {months[selectedMonth]} {selectedYear}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredTransactions.map((transaction) => {
                const transactionRepayments = repayments.filter(r => r.transactionId === transaction.id);
                const totalRepaidForTransaction = transactionRepayments.reduce((sum, r) => sum + r.amount, 0);
                const remainingAmount = transaction.amount - totalRepaidForTransaction;
                                 const isOverdue = transaction.dueDate && (transaction.dueDate instanceof Date ? transaction.dueDate : new Date(transaction.dueDate)) < new Date();

                return (
                  <div key={transaction.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="font-medium text-gray-900">{transaction.description}</h3>
                        <p className="text-sm text-gray-500">
                          Received on {transaction.date instanceof Date ? transaction.date.toLocaleDateString() : new Date(transaction.date).toLocaleDateString()}
                        </p>
                        {transaction.dueDate && (
                          <p className={`text-sm flex items-center mt-1 ${
                            isOverdue ? 'text-red-600' : 'text-gray-500'
                          }`}>
                            <Calendar size={14} className="mr-1" />
                                                         Due: {transaction.dueDate instanceof Date ? transaction.dueDate.toLocaleDateString() : new Date(transaction.dueDate).toLocaleDateString()}
                            {isOverdue && <span className="ml-2 text-red-600">(Overdue)</span>}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-gray-900">₹{transaction.amount.toLocaleString()}</p>
                        <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                          transaction.status === 'repaid' 
                            ? 'bg-success-100 text-success-800'
                            : isOverdue
                            ? 'bg-red-100 text-red-800'
                            : 'bg-warning-100 text-warning-800'
                        }`}>
                          {transaction.status}
                        </span>
                      </div>
                    </div>

                    {remainingAmount > 0 && (
                      <div className="bg-gray-50 rounded-lg p-3 mb-3">
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-sm font-medium text-gray-700">Remaining Amount</span>
                          <span className="text-sm font-bold text-gray-900">₹{remainingAmount.toLocaleString()}</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${((transaction.amount - remainingAmount) / transaction.amount) * 100}%` }}
                          ></div>
                        </div>
                      </div>
                    )}

                    {transactionRepayments.length > 0 && (
                      <div className="mt-3">
                        <h4 className="text-sm font-medium text-gray-700 mb-2">Repayments</h4>
                        <div className="space-y-2">
                          {transactionRepayments.map((repayment) => (
                            <div key={repayment.id} className="flex justify-between items-center text-sm">
                              <div className="flex items-center">
                                <CheckCircle 
                                  size={14} 
                                  className={`mr-2 ${repayment.confirmedByLender ? 'text-success-600' : 'text-gray-400'}`} 
                                />
                                <span className={repayment.confirmedByLender ? 'text-gray-900' : 'text-gray-500'}>
                                  ₹{repayment.amount.toLocaleString()} - {repayment.method}
                                </span>
                                {repayment.notes && (
                                  <span className="text-gray-500 ml-2">({repayment.notes})</span>
                                )}
                              </div>
                              <div className="flex items-center">
                                                               <span className="text-gray-500 mr-2">
                                 {repayment.date instanceof Date ? repayment.date.toLocaleDateString() : new Date(repayment.date).toLocaleDateString()}
                               </span>
                                {repayment.confirmedByLender ? (
                                  <span className="text-success-600 text-xs">Confirmed</span>
                                ) : (
                                  <span className="text-warning-600 text-xs">Pending</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {remainingAmount > 0 && (
                      <button
                        onClick={() => {
                          setSelectedTransaction(transaction);
                          setShowRepaymentModal(true);
                        }}
                        className="mt-3 btn-primary text-sm"
                      >
                        Record Repayment
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Repayment Modal */}
      {showRepaymentModal && selectedTransaction && (
        <RepaymentModal
          transaction={selectedTransaction}
          repayments={repayments}
          onClose={() => {
            setShowRepaymentModal(false);
            setSelectedTransaction(null);
          }}
          onSuccess={() => {
            setShowRepaymentModal(false);
            setSelectedTransaction(null);
          }}
        />
      )}
    </div>
  );
}

// Repayment Modal Component
function RepaymentModal({ 
  transaction, 
  repayments,
  onClose, 
  onSuccess 
}: { 
  transaction: CreditTransaction; 
  repayments: Repayment[];
  onClose: () => void; 
  onSuccess: () => void;
}) {
  const { currentUser } = useAuth();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'cash' | 'upi' | 'bank_transfer' | 'other'>('upi');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  // Get repayments for this specific transaction
  const transactionRepayments = repayments.filter(r => r.transactionId === transaction.id);
  const totalRepaidForTransaction = transactionRepayments.reduce((sum, r) => sum + r.amount, 0);
  const remainingAmount = transaction.amount - totalRepaidForTransaction;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    try {
      await addDoc(collection(db, 'repayments'), {
        transactionId: transaction.id,
        borrowerEmail: currentUser?.email,
        amount: parseFloat(amount),
        method,
        notes,
        date: new Date(),
        confirmedByLender: false,
        createdAt: serverTimestamp()
      });

      // Update transaction status if fully repaid
      const newTotalRepaid = totalRepaidForTransaction + parseFloat(amount);
      if (newTotalRepaid >= transaction.amount) {
        await updateDoc(doc(db, 'transactions', transaction.id), {
          status: 'repaid',
          updatedAt: serverTimestamp()
        });
      }

      onSuccess();
    } catch (error) {
      console.error('Error recording repayment:', error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Record Repayment</h2>
        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
          <p className="text-sm text-gray-600">Transaction: {transaction.description}</p>
          <p className="text-sm text-gray-600">Total Amount: ₹{transaction.amount.toLocaleString()}</p>
          <p className="text-sm text-gray-600">Remaining: ₹{remainingAmount.toLocaleString()}</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Amount (₹)</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="input-field"
              min="0"
              max={remainingAmount}
              step="0.01"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as any)}
              className="input-field"
              required
            >
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input-field"
              rows={2}
              placeholder="e.g., UPI ID, transaction reference, etc."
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
              {loading ? 'Recording...' : 'Record Repayment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
} 