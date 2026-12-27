import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';

import AuthPage from './pages/AuthPage';
import BranchManagementPage from './pages/BranchManagementPage';
import CodeExplorerPage from './pages/CodeExplorerPage';
import CodeReviewPage from './pages/CodeReviewPage';
import CommitHistoryPage from './pages/CommitHistoryPage';
import CreateRepoPage from './pages/CreateRepoPage';
import DashboardPage from './pages/DashboardPage';
import IssuesPage from './pages/IssuesPage';
import LandingPage from './pages/LandingPage';
import NotificationsPage from './pages/NotificationsPage';
import OrganizationsPage from './pages/OrganizationsPage';
import ProfilePage from './pages/ProfilePage';
import PullRequestsPage from './pages/PullRequestsPage';
import RepoOverviewPage from './pages/RepoOverviewPage';
import RepoSettingsPage from './pages/RepoSettingsPage';
import UserSettingsPage from './pages/UserSettingsPage';

export default function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            {/* 1. Landing Page */}
            <Route path="/" element={<LandingPage />} />
            {/* 2. Authentication */}
            <Route path="/auth" element={<AuthPage />} />
            {/* 3. Developer Dashboard */}
            <Route path="/dashboard" element={<DashboardPage />} />
            {/* 4. Create Repository */}
            <Route path="/new" element={<CreateRepoPage />} />
            {/* 12. Notifications */}
            <Route path="/notifications" element={<NotificationsPage />} />
            {/* 13. Developer Profile */}
            <Route path="/profile/:username" element={<ProfilePage />} />
            {/* 14. Organizations & Teams */}
            <Route path="/orgs/:org" element={<OrganizationsPage />} />
            {/* 16. User Settings */}
            <Route path="/settings" element={<UserSettingsPage />} />

            {/* Repository Routes (5–11 & 15) */}
            {/* 5. Repository Overview */}
            <Route path="/:owner/:repo" element={<RepoOverviewPage />} />
            {/* 6. Code Explorer */}
            <Route path="/:owner/:repo/code" element={<CodeExplorerPage />} />
            {/* 7. Commit History */}
            <Route path="/:owner/:repo/commits" element={<CommitHistoryPage />} />
            {/* 8. Branch Management */}
            <Route path="/:owner/:repo/branches" element={<BranchManagementPage />} />
            {/* 9. Pull Requests */}
            <Route path="/:owner/:repo/pulls" element={<PullRequestsPage />} />
            {/* 10. Code Review */}
            <Route path="/:owner/:repo/pulls/:id/review" element={<CodeReviewPage />} />
            {/* 11. Issues */}
            <Route path="/:owner/:repo/issues" element={<IssuesPage />} />
            {/* 15. Repository Settings */}
            <Route path="/:owner/:repo/settings" element={<RepoSettingsPage />} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </ThemeProvider>
  );
}
