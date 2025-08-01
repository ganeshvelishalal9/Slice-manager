# 🎯 Slice Credit Manager

A collaborative app to track and manage personal credit distribution and repayments among friends. Built with React, TypeScript, Firebase, and Tailwind CSS.

## ✨ Features

### 🔐 Authentication
- Email/password authentication
- Role-based access (Lender vs. Borrower)
- Secure user sessions

### 👥 Lender Features
- **Dashboard Overview**: Real-time stats showing total distributed, repaid, and pending amounts
- **Friend Management**: Add and manage friends with contact information
- **Credit Assignment**: Assign credit amounts to friends with descriptions and due dates
- **Transaction Tracking**: Monitor all credit transactions with status updates
- **Real-time Updates**: Live synchronization between lender and borrower views

### 💳 Borrower Features
- **Personal Dashboard**: View total credit received and repayment status
- **Transaction Breakdown**: Detailed view of all credit transactions
- **Repayment Tracking**: Record repayments with multiple payment methods
- **Progress Visualization**: Visual progress bars for repayment status
- **Overdue Alerts**: Clear indication of overdue transactions

### 🔄 Real-time Collaboration
- Live updates between lender and borrower
- Instant status changes
- Collaborative transaction management

## 🚀 Quick Start

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn
- Firebase project (for backend)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd slice-credit-manager
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Firebase Setup**
   - Create a new Firebase project at [Firebase Console](https://console.firebase.google.com/)
   - Enable Authentication (Email/Password)
   - Enable Firestore Database
   - Get your Firebase config and update `src/firebase.ts`

4. **Configure Firebase**
   Update `src/firebase.ts` with your Firebase configuration:
   ```typescript
   const firebaseConfig = {
     apiKey: "your-api-key",
     authDomain: "your-project.firebaseapp.com",
     projectId: "your-project-id",
     storageBucket: "your-project.appspot.com",
     messagingSenderId: "your-sender-id",
     appId: "your-app-id"
   };
   ```

5. **Start the development server**
   ```bash
   npm start
   ```

6. **Open your browser**
   Navigate to `http://localhost:3000`

## 🏗️ Project Structure

```
src/
├── components/
│   ├── Login.tsx              # Authentication component
│   ├── LenderDashboard.tsx    # Lender dashboard with stats and actions
│   └── BorrowerDashboard.tsx  # Borrower dashboard with transactions
├── contexts/
│   └── AuthContext.tsx        # Authentication context provider
├── types/
│   └── index.ts               # TypeScript interfaces
├── firebase.ts                # Firebase configuration
├── App.tsx                    # Main app component with routing
└── index.css                  # Tailwind CSS styles
```

## 🎨 Design System

### Colors
- **Primary**: Blue shades for trust and reliability
- **Success**: Green for completed actions
- **Warning**: Orange for pending items
- **Error**: Red for overdue/error states

### Components
- **Cards**: Clean, shadowed containers for content
- **Buttons**: Consistent styling with hover states
- **Forms**: Accessible input fields with focus states
- **Modals**: Overlay dialogs for actions

## 🔧 Technology Stack

- **Frontend**: React 18 with TypeScript
- **Styling**: Tailwind CSS with custom components
- **Backend**: Firebase (Authentication + Firestore)
- **Icons**: Lucide React
- **Routing**: React Router DOM
- **State Management**: React Context API

## 📱 Mobile-First Design

The app is designed with a mobile-first approach, ensuring optimal experience across all devices:
- Responsive grid layouts
- Touch-friendly buttons and inputs
- Optimized spacing for mobile screens
- Progressive enhancement for desktop

## 🔐 Security Features

- Role-based access control
- Secure authentication with Firebase
- Data validation and sanitization
- Protected routes based on user roles

## 🚀 Deployment

### Build for Production
```bash
npm run build
```

### Deploy to Firebase Hosting
1. Install Firebase CLI: `npm install -g firebase-tools`
2. Login: `firebase login`
3. Initialize: `firebase init hosting`
4. Deploy: `firebase deploy`

## 🔄 Future Enhancements

### Phase 2 Features
- [ ] Repayment confirmation by lenders
- [ ] Due date notifications
- [ ] Payment reminders via WhatsApp/SMS
- [ ] Export data to PDF/Excel
- [ ] Graphs and analytics

### Phase 3 Features
- [ ] Multi-lender support
- [ ] Group borrowing
- [ ] AI-powered repayment reminders
- [ ] UPI integration
- [ ] Advanced reporting

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Commit changes: `git commit -am 'Add feature'`
4. Push to branch: `git push origin feature-name`
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 👨‍💻 Author

**Bhargav Adepu** - Product Owner

## 📞 Support

For support or questions, please contact the product owner or create an issue in the repository.

---

**Built with ❤️ for seamless credit management among friends**
