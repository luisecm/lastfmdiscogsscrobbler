import { Routes, Route } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Collection from "./pages/Collection";
import Scrobble from "./pages/Scrobble";
import Settings from "./pages/Settings";
import Auth from "./pages/Auth";
import AuthenticatedLayout from "./components/AuthenticatedLayout";
import OAuthCallback from "./pages/OAuthCallback";

function App() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
              <Routes>
          <Route path="/auth" element={<Auth />} />
          <Route path="/oauth/callback" element={<OAuthCallback />} />
          <Route path="/*" element={<AuthenticatedLayout />} />
        </Routes>
    </div>
  );
}

export default App;
