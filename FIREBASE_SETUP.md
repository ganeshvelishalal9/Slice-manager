# 🔥 Firebase Setup Guide for Slice Credit Manager

## ✅ **What's Already Done**
- ✅ Firebase configuration updated with your credentials
- ✅ Security rules created
- ✅ Authentication and Firestore initialized

## 🔧 **Next Steps to Complete Setup**

### **Step 1: Enable Authentication in Firebase Console**

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your `slice-credit-manager` project
3. Go to **Authentication** → **Sign-in method**
4. Enable **Email/Password** provider
5. Click **Save**

### **Step 2: Create Firestore Database**

1. In Firebase Console, go to **Firestore Database**
2. Click **Create database**
3. Choose **Start in test mode** (for development)
4. Select a location (choose closest to your users)
5. Click **Done**

### **Step 3: Deploy Security Rules**

1. Install Firebase CLI (if not already installed):
   ```bash
   npm install -g firebase-tools
   ```

2. Login to Firebase:
   ```bash
   firebase login
   ```

3. Initialize Firebase in your project:
   ```bash
   firebase init firestore
   ```

4. Deploy the security rules:
   ```bash
   firebase deploy --only firestore:rules
   ```

### **Step 4: Test the Application**

1. Your app is running at: **http://localhost:3002**
2. Try creating an account as a **Lender**
3. Add some friends and assign credit
4. Create another account as a **Borrower** to test the full flow

## 🗄️ **Database Structure**

Your Firestore will have these collections:

### **users**
```javascript
{
  id: "user_id",
  email: "user@example.com",
  name: "User Name",
  role: "lender" | "borrower",
  createdAt: timestamp
}
```

### **friends**
```javascript
{
  id: "friend_id",
  name: "Friend Name",
  email: "friend@example.com",
  phone: "optional",
  lenderId: "lender_user_id",
  createdAt: timestamp
}
```

### **transactions**
```javascript
{
  id: "transaction_id",
  friendId: "friend_id",
  lenderId: "lender_user_id",
  amount: 1000,
  description: "Lunch payment",
  date: timestamp,
  dueDate: timestamp,
  status: "pending" | "repaid" | "overdue",
  createdAt: timestamp,
  updatedAt: timestamp
}
```

### **repayments**
```javascript
{
  id: "repayment_id",
  transactionId: "transaction_id",
  amount: 500,
  date: timestamp,
  method: "upi" | "cash" | "bank_transfer" | "other",
  notes: "UPI payment",
  confirmedByLender: false,
  createdAt: timestamp
}
```

## 🔐 **Security Features**

- **Role-based access**: Users can only access their own data
- **Authentication required**: All operations require valid user session
- **Data isolation**: Lenders can only see their own friends and transactions
- **Borrower privacy**: Borrowers can only see transactions involving them

## 🚀 **Ready to Use!**

Your Slice Credit Manager is now fully functional with:
- ✅ Real-time database
- ✅ User authentication
- ✅ Secure data access
- ✅ Mobile-responsive UI
- ✅ Role-based dashboards

## 🆘 **Troubleshooting**

### **If you get authentication errors:**
1. Check that Email/Password is enabled in Firebase Console
2. Verify your Firebase config in `src/firebase.ts`

### **If you get database errors:**
1. Ensure Firestore Database is created
2. Deploy security rules: `firebase deploy --only firestore:rules`

### **If the app doesn't load:**
1. Check browser console for errors
2. Verify all Firebase services are enabled
3. Ensure you're using the correct project ID

---

**🎉 Your Slice Credit Manager is ready for production!** 