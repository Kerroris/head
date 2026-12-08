import { Suspense, lazy, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import RaceAnnouncer from './components/race/RaceAnnouncer.jsx';
import AppHeader from './components/AppHeader.jsx';
import Dialogs from './components/Dialogs.jsx';
import usePrefersReducedMotion from './hooks/usePrefersReducedMotion.js';
import useSession, { SCREENS } from './hooks/useSession.js';
import CurtainScreen from './screens/CurtainScreen.jsx';
import HomeScreen from './screens/HomeScreen.jsx';
import RaceScreen from './screens/RaceScreen.jsx';
import { readInviteCode } from './lib/invite.js';

// Online-only screens load when a room is opened.
const ConnectingScreen = lazy(() => import('./screens/ConnectingScreen.jsx'));
const LobbyScreen = lazy(() => import('./screens/LobbyScreen.jsx'));

const invitedCode = readInviteCode();

function renderScreen({ screen, room, local, race }) {
  switch (screen) {
    case SCREENS.CONNECTING:
      return <ConnectingScreen isRetrying={room.connection === 'retrying'} onCancel={room.leave} />;
    case SCREENS.LOBBY:
      return <LobbyScreen room={room} />;
    case SCREENS.CURTAIN:
      return <CurtainScreen pilot={local.state.players[local.actorId]} onContinue={local.unlock} />;
    case SCREENS.RACE:
      return <RaceScreen race={race} />;
    default:
      return <HomeScreen room={room} local={local} invitedCode={invitedCode} />;
  }
}

export default function App() {
  const session = useSession();
  const reducedMotion = usePrefersReducedMotion();
  const [dialog, setDialog] = useState(null);
  const { screen, race } = session;
  const isRacing = screen === SCREENS.RACE;
  const isOnline = Boolean(session.room.credentials);

  const handleConfirmLeave = () => {
    setDialog(null);
    race.exit();
  };

  // The privacy curtain replaces everything at once: no exit animation may keep the previous hand mounted.
  if (screen === SCREENS.CURTAIN) {
    return (
      <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'}>
        <RaceAnnouncer key={race.raceId} race={race} curtain />
        {renderScreen(session)}
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'}>
      {race && <RaceAnnouncer key={race.raceId} race={race} />}
      {/* The race grid uses the space below the header. Results can scroll inside main. */}
      <div className={isRacing ? 'grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-hidden' : ''}>
        <AppHeader
          compact={isRacing}
          roomCode={isOnline ? session.room.credentials.code : ''}
          canShowHistory={isRacing}
          exitLabel={isRacing ? 'Salir' : ''}
          onOpen={setDialog}
          onExit={() => setDialog('leave')}
        />
        <AnimatePresence mode="wait" initial={false}>
          <motion.main
            key={screen}
            className={isRacing ? 'min-h-0 overflow-auto' : 'min-h-0'}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <Suspense fallback={null}>{renderScreen(session)}</Suspense>
          </motion.main>
        </AnimatePresence>
      </div>
      <Dialogs
        dialog={dialog}
        state={race ? race.state : null}
        isOnline={isOnline}
        onClose={() => setDialog(null)}
        onConfirmLeave={handleConfirmLeave}
      />
    </MotionConfig>
  );
}
