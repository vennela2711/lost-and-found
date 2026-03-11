
import React, { useState } from 'react';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { Dashboard } from './pages/Dashboard';
import { SubmitReport } from './pages/SubmitReport';
import { ItemDetail } from './pages/ItemDetail';
import { MyItems } from './pages/MyItems';
import { Login } from './pages/Login';
import { MockDb } from './services/mockDb';

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState('home');
  const [currentItemId, setCurrentItemId] = useState<string | undefined>();
  const [redirectAfterLogin, setRedirectAfterLogin] = useState<string | null>(null);

  const handleNavigate = (page: string, itemId?: string) => {
    const user = MockDb.getCurrentUser();
    
    // Define pages that require authentication
    const protectedPages = ['dashboard', 'my-items', 'detail', 'report-lost'];

    // Global Authentication Check
    if (protectedPages.includes(page) && !user) {
      setRedirectAfterLogin(page);
      if (itemId) setCurrentItemId(itemId);
      setCurrentPage('login');
      window.scrollTo(0, 0);
      return;
    }

    setCurrentPage(page);
    if (itemId) {
      setCurrentItemId(itemId);
    }
    window.scrollTo(0, 0);
  };

  const handleLoginSuccess = () => {
    const target = redirectAfterLogin || 'dashboard';
    setRedirectAfterLogin(null);
    setCurrentPage(target);
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'home':
        return <Home onNavigate={handleNavigate} />;
      case 'login':
        return <Login onLoginSuccess={handleLoginSuccess} onCancel={() => handleNavigate('home')} />;
      case 'dashboard':
        return <Dashboard onNavigate={handleNavigate} />;
      case 'my-items':
        return <MyItems onNavigate={handleNavigate} />;
      case 'report-lost':
        return (
          <SubmitReport 
            type="lost" 
            onSuccess={() => handleNavigate('dashboard')} 
            onCancel={() => handleNavigate('home')} 
          />
        );
      case 'report-found':
        return (
          <SubmitReport 
            type="found" 
            onSuccess={() => handleNavigate('dashboard')} 
            onCancel={() => handleNavigate('home')} 
          />
        );
      case 'detail':
        return currentItemId ? (
          <ItemDetail 
            itemId={currentItemId} 
            onBack={() => handleNavigate('dashboard')} 
            onNavigateToItem={(id) => handleNavigate('detail', id)}
          />
        ) : (
          <Dashboard onNavigate={handleNavigate} />
        );
      default:
        return <Home onNavigate={handleNavigate} />;
    }
  };

  return (
    <Layout activePage={currentPage} onNavigate={handleNavigate}>
      {renderPage()}
    </Layout>
  );
};

export default App;
