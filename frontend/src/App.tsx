import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './lib/auth';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Home, About, Features, HowItWorks, Heritage, Contact } from './pages/Public';
import { Register, Login, ForgotPassword, ResetPassword, VerifyEmail } from './pages/AuthPages';
import { Dashboard, Members, MemberProfile, MemberForm, RelationshipForm, FamilyTree, Search, Approvals, ProfileSettings } from './pages/AppPages';

// Responsive, design-directed MVP. No Next.js. No dummy production data. No fake auth. No decorative-only buttons. 
export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public website */}
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/features" element={<Features />} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/heritage" element={<Heritage />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />

        {/* Authenticated application (protected; server-side RBAC + RLS still enforce) */}
        <Route path="/app" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/app/members" element={<ProtectedRoute><Members /></ProtectedRoute>} />
        <Route path="/app/members/new" element={<ProtectedRoute><MemberForm mode="new" /></ProtectedRoute>} />
        <Route path="/app/members/:uuid" element={<ProtectedRoute><MemberProfile /></ProtectedRoute>} />
        <Route path="/app/members/:uuid/edit" element={<ProtectedRoute><MemberForm mode="edit" /></ProtectedRoute>} />
        <Route path="/app/members/:uuid/relationships" element={<ProtectedRoute><RelationshipForm /></ProtectedRoute>} />
        <Route path="/app/family-tree" element={<ProtectedRoute><FamilyTree /></ProtectedRoute>} />
        <Route path="/app/family-tree/:uuid" element={<ProtectedRoute><FamilyTree /></ProtectedRoute>} />
        <Route path="/app/search" element={<ProtectedRoute><Search /></ProtectedRoute>} />
        <Route path="/app/approvals" element={<ProtectedRoute roles={['ADMIN', 'SUPER_ADMIN']}><Approvals /></ProtectedRoute>} />
        <Route path="/app/profile" element={<ProtectedRoute><ProfileSettings /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
