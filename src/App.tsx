import React from 'react';
import { Layout } from './components/Layout.tsx';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { AdminDashboard } from './pages/AdminDashboard.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { EmployerDashboard } from './pages/EmployerDashboard.tsx';
import { JobsPage } from './pages/JobsPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { LanguageSelectPage } from './pages/LanguageSelectPage.tsx';
import { LiveEvaluationPage } from './pages/LiveEvaluationPage.tsx';
import { NotificationsPage } from './pages/NotificationsPage.tsx';
import { VoiceProfilePage } from './pages/VoiceProfilePage.tsx';
import { WorkerDashboard } from './pages/WorkerDashboard.tsx';

function RouterView() {
  const { route } = useApp();
  switch (route) {
    case 'language':
      return <LanguageSelectPage />;
    case 'voice':
      return <VoiceProfilePage />;
    case 'jobs':
      return <JobsPage />;
    case 'notifications':
      return <NotificationsPage />;
    case 'auth':
      return <AuthPage />;
    case 'worker':
      return <WorkerDashboard />;
    case 'employer':
      return <EmployerDashboard />;
    case 'admin':
      return <AdminDashboard />;
    case 'evaluation':
      return <LiveEvaluationPage />;
    case 'home':
    default:
      return <LandingPage />;
  }
}

export default function App() {
  return (
    <AppProvider>
      <Layout>
        <RouterView />
      </Layout>
    </AppProvider>
  );
}
