import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import RequireAuth from './components/RequireAuth';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import EvidenceList from './pages/EvidenceList';
import DonationForm from './pages/DonationForm';
import ContactsList from './pages/ContactsList';
import PWAPrompt from './components/PWAPrompt';

export default function App() {
    return (
        <BrowserRouter>
            <PWAPrompt />
            <Routes>
                <Route path="/" element={<Login />} />
                <Route element={<RequireAuth />}>
                    <Route element={<Layout />}>
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/evidence" element={<EvidenceList />} />
                        <Route path="/donations" element={<DonationForm />} />
                        <Route path="/contacts" element={<ContactsList />} />
                    </Route>
                </Route>
            </Routes>
        </BrowserRouter>
    );
}