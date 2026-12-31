import React, { useEffect } from 'react';
import { useGameStore } from './store/useGameStore';
import { WelcomeAuthView } from './components/WelcomeAuthView';
import { ProfileSetupView } from './components/ProfileSetupView';
import { TopNav } from './components/TopNav';
import { DashboardView } from './components/DashboardView';
import { GameTable } from './components/GameTable';
import { FriendsView } from './components/FriendsView';
import { SettingsView } from './components/SettingsView';
import { ProfileView } from './components/ProfileView';
import { MyCardsView } from './components/MyCardsView';
import { MatchmakingModal } from './components/MatchmakingModal';
import { StoreView } from './components/StoreView';
import { HomeRoomView } from './components/HomeRoomView';
import { BottomNav } from './components/BottomNav';
import { GameBackground } from './components/GameBackground';
import { initGlobalClickSound, initBackgroundMusic } from './utils/sound';

export const App: React.FC = () => {
  const { currentScreen, isAuthenticated, isGuest, toastMessage, initSessionFromD1 } = useGameStore();

  useEffect(() => {
    initSessionFromD1();
    const stopClickSound = initGlobalClickSound();
    const stopBgMusic = initBackgroundMusic();
    return () => {
      stopClickSound();
      stopBgMusic();
    };
  }, []);

  const effectiveScreen = !isAuthenticated && !isGuest ? 'welcome' : currentScreen;
  const isFullBleedAuth = effectiveScreen === 'welcome' || effectiveScreen === 'profile-setup';
  const isHome3D = effectiveScreen === 'home';

  return (
    <div className={`${isHome3D ? 'h-[100dvh] overflow-hidden' : 'min-h-[100dvh]'} ${effectiveScreen === 'profile-setup' ? 'bg-[#07000E]' : 'bg-[#11031D]'} text-white flex flex-col items-center font-comfortaa relative selection:bg-accent selection:text-white`}>
      {/* Game Ambient Background (excluded from login, profile setup & full-bleed 3D home) */}
      {!isFullBleedAuth && !isHome3D && <GameBackground />}

      {/* Main Responsive Wrapper (Full-bleed on welcome, profile-setup & home 3D; responsive max-width elsewhere) */}
      <div
        className={
          isFullBleedAuth
            ? 'w-full min-h-[100dvh] flex flex-col relative z-10'
            : isHome3D
              ? 'w-full h-[100dvh] overflow-hidden flex flex-col relative z-10'
              : 'w-full max-w-md sm:max-w-3xl lg:max-w-5xl xl:max-w-6xl min-h-screen flex flex-col px-3.5 sm:px-6 lg:px-8 relative z-10 transition-all duration-300'
        }
      >
        
        {/* Global Persistent Top Navigation (Hidden on auth screens and full-screen 3D Home) */}
        {effectiveScreen !== 'welcome' && effectiveScreen !== 'profile-setup' && effectiveScreen !== 'home' && <TopNav />}

        {/* Active Screen Display (Routed by state) */}
        <main className={`flex-1 w-full ${effectiveScreen === 'welcome' ? 'flex flex-col items-center justify-center' : effectiveScreen === 'profile-setup' ? 'flex flex-col items-center' : ''}`}>
          {effectiveScreen === 'welcome' && <WelcomeAuthView />}
          {effectiveScreen === 'profile-setup' && <ProfileSetupView />}
          {effectiveScreen === 'dashboard' && <DashboardView />}
          {effectiveScreen === 'game' && <GameTable />}
          {effectiveScreen === 'friends' && <FriendsView />}
          {effectiveScreen === 'settings' && <SettingsView />}
          {effectiveScreen === 'profile' && <ProfileView />}
          {effectiveScreen === 'my-cards' && <MyCardsView />}
          {effectiveScreen === 'matchmaking' && <MatchmakingModal />}
          {effectiveScreen === 'store' && <StoreView />}
          {effectiveScreen === 'home' && <HomeRoomView />}
        </main>

        {/* Global Persistent Navigation (Hidden on auth screens and full-screen 3D Home) */}
        {effectiveScreen !== 'welcome' && effectiveScreen !== 'profile-setup' && effectiveScreen !== 'home' && <BottomNav />}

        {/* Global Toast Notification (Hidden inside 3D Room & Character Editor) */}
        {toastMessage && effectiveScreen !== 'home' && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-primary border border-accent text-white text-xs sm:text-sm font-bold shadow-2xl animate-fade-in flex items-center gap-2">
            <span>✨</span>
            <span>{toastMessage}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
