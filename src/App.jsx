import { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import AppHeader from './components/AppHeader.jsx';
import Dialogs from './components/Dialogs.jsx';
import useSession, { SCREENS } from './hooks/useSession.js';
import ConnectingScreen from './screens/ConnectingScreen.jsx';
import CurtainScreen from './screens/CurtainScreen.jsx';
import HomeScreen from './screens/HomeScreen.jsx';
import LobbyScreen from './screens/LobbyScreen.jsx';
import RaceScreen from './screens/RaceScreen.jsx';
import { readInviteCode } from './lib/invite.js';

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
  const [dialog, setDialog] = useState(null);
  const { screen, race } = session;
  const isRacing = screen === SCREENS.RACE;
  const isOnline = Boolean(session.room.credentials);

  const handleConfirmLeave = () => {
    setDialog(null);
    race.exit();
  };

  return (
    <MotionConfig reducedMotion="user">
      {screen !== SCREENS.CURTAIN && (
        <AppHeader
          roomCode={isOnline ? session.room.credentials.code : ''}
          canShowHistory={isRacing}
          exitLabel={isRacing ? 'Salir' : ''}
          onOpen={setDialog}
          onExit={() => setDialog('leave')}
        />
      )}
      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={screen}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          {renderScreen(session)}
        </motion.main>
      </AnimatePresence>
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
