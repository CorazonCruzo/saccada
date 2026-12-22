import { LibraryLayout } from './LibraryLayout'
import { BrowserRouter, HashRouter, Routes, Route } from 'react-router-dom'
import { ConsentGate } from '@/features/safety'
import HomePage from '@/pages/home/HomePage'
import EmdrPage from '@/pages/emdr/EmdrPage'
import SessionPage from '@/pages/session/SessionPage'
import ReflectionPage from '@/pages/reflection/ReflectionPage'
import ResultsPage from '@/pages/results/ResultsPage'
import OnboardingPage from '@/pages/onboarding/OnboardingPage'
import CalibrationPage from '@/pages/calibration/CalibrationPage'
import SettingsPage from '@/pages/settings/SettingsPage'
import HistoryPage from '@/pages/history/HistoryPage'
import AboutPage from '@/pages/about/AboutPage'
import NotFoundPage from '@/pages/not-found/NotFoundPage'

const Router = import.meta.env.MODE === 'portable' ? HashRouter : BrowserRouter

export function AppRouter() {
  return (
    <Router>
      <Routes>
        <Route element={<LibraryLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/about" element={<AboutPage />} />
        </Route>
        <Route path="/emdr" element={<EmdrPage />} />
        <Route path="/session" element={<ConsentGate><SessionPage /></ConsentGate>} />
        <Route path="/reflection" element={<ReflectionPage />} />
        <Route path="/results" element={<ResultsPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/calibration" element={<ConsentGate><CalibrationPage /></ConsentGate>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Router>
  )
}
