import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Login from './components/Login';
import LenderDashboard from './components/LenderDashboard';
import BorrowerDashboard from './components/BorrowerDashboard';

function AppRoutes() {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <Login />;
  }

  return (
    <Routes>
      <Route 
        path="/lender" 
        element={
          currentUser.role === 'lender' ? (
            <LenderDashboard />
          ) : (
            <Navigate to="/borrower" replace />
          )
        } 
      />
      <Route 
        path="/borrower" 
        element={
          currentUser.role === 'borrower' ? (
            <BorrowerDashboard />
          ) : (
            <Navigate to="/lender" replace />
          )
        } 
      />
      <Route 
        path="/" 
        element={
          <Navigate 
            to={currentUser.role === 'lender' ? '/lender' : '/borrower'} 
            replace 
          />
        } 
      />
    </Routes>
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </Router>
  );
}

export default App;
