import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Routes, Route } from "react-router-dom";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";
import Dashboard from "../pages/Dashboard";
import Collection from "../pages/Collection";
import Scrobble from "../pages/Scrobble";
import Settings from "../pages/Settings";
import { useCollection } from "../contexts/CollectionContext";

const AuthenticatedLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const { syncCollection } = useCollection();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await fetch("/api/collection/stats/overview");
        const data = await response.json();

        if (
          data.overview.totalCollections > 0 ||
          data.overview.totalTracks > 0
        ) {
          setIsAuthenticated(true);
          await syncCollection();
        } else {
          // Check if we have OAuth tokens
          const response2 = await fetch("/api/discogs/check-auth");
          const authData = await response2.json();

          if (authData.authenticated) {
            setIsAuthenticated(true);
            await syncCollection();
          } else {
            // Redirect to auth page
            navigate("/auth");
            return;
          }
        }
      } catch (error) {
        console.error("Failed to check authentication:", error);
        navigate("/auth");
        return;
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, [syncCollection, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">
            Loading ScrobblerLuisECM...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null; // Will redirect to auth
  }

  return (
    <>
      <Navbar onMenuClick={() => setSidebarOpen(true)} />
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <main className="lg:ml-64">
        <div className="p-4 sm:p-6 lg:p-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/collection" element={<Collection />} />
            <Route path="/scrobble" element={<Scrobble />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </div>
      </main>
    </>
  );
};

export default AuthenticatedLayout;
