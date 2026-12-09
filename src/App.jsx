import { Suspense, lazy, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import RaceAnnouncer from './components/race/RaceAnnouncer.jsx';
import AppHeader from './components/AppHeader.jsx';
import Dialogs from './components/Dialogs.jsx';
import Coach from './components/tutorial/Coach.jsx';
import useGameSound from './hooks/useGameSound.js';
import { RaceAudioContext } from './hooks/useRaceAudio.js';
import usePrefersReducedMotion from './hooks/usePrefersReducedMotion.js';
import useSession, { SCREENS } from './hooks/useSession.js';
import CurtainScreen from './screens/CurtainScreen.jsx';
import HomeScreen from './screens/HomeScreen.jsx';
import RaceScreen from './screens/RaceScreen.jsx';
import { TutorialProvider } from './tutorial/useTutorial.js';

// Multiplayer screens load when a room is opened.
const ConnectingScreen = lazy(() => import('./screens/ConnectingScreen.jsx'));
const LobbyScreen = lazy(() => import('./screens/LobbyScreen.jsx'));

function renderScreen({ screen, room, local, race, invite, tutorial, startTutorial }, sound, raceStatusSlot) {
  switch (screen) {
    case SCREENS.CONNECTING:
      return <ConnectingScreen isRetrying={room.connection === 'retrying'} onCancel={room.leave} />;
    case SCREENS.LOBBY:
      return <LobbyScreen room={room} />;
    case SCREENS.CURTAIN:
      return <CurtainScreen pilot={local.state.players[local.actorId]} onContinue={local.unlock} sound={sound} />;
    case SCREENS.RACE:
      return <RaceScreen key={race.raceId} race={race} raceStatusSlot={raceStatusSlot} />;
    default:
      return <HomeScreen room={room} local={local} invite={invite} tutorial={tutorial} onStartTutorial={startTutorial} />;
  }
}

export default function App() {
  const session = useSession();
  const reducedMotion = usePrefersReducedMotion();
  const [dialog, setDialog] = useState(null);
  const [raceStatusSlot, setRaceStatusSlot] = useState(null);
  const [coachMessage, setCoachMessage] = useState(null);
  const { screen, race, tutorial } = session;
  const inTutorial = Boolean(race?.tutorialInput);
  const sound = useGameSound(race, screen === SCREENS.CURTAIN);
  const isRacing = screen === SCREENS.RACE;
  const inRoom = Boolean(session.room.credentials);

  const handleConfirmLeave = () => {
    if (race?.leaveOptions?.busy) return;
    setDialog(null);
    race.exit();
  };

  // The privacy curtain replaces everything at once: no exit animation may keep the previous hand mounted.
  if (screen === SCREENS.CURTAIN) {
    return (
      <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'}>
        <RaceAnnouncer key={race.raceId} race={race} curtain />
        {renderScreen(session, sound)}
      </MotionConfig>
    );
  }

  // The tutorial saves its progress on every step, so leaving it needs no confirmation.
  const handleExit = () => {
    if (inTutorial) setCoachMessage(null);
    if (inTutorial || race?.state.phase === 'finished') handleConfirmLeave();
    else setDialog('leave');
  };

  return (
    <TutorialProvider director={tutorial}>
      <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'}>
        {race && <RaceAnnouncer key={race.raceId} race={race} message={inTutorial ? coachMessage : null} />}
        {/* The race grid uses the space below the header. Results can scroll inside main. */}
        <div className={isRacing ? 'grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-hidden' : ''}>
          <AppHeader
            compact={isRacing}
            raceStatusRef={setRaceStatusSlot}
            roomCode={inRoom ? session.room.credentials.code : ''}
            canShowHistory={isRacing}
            sound={sound}
            exitLabel={isRacing ? 'Salir' : ''}
            onOpen={setDialog}
            onExit={handleExit}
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
              <Suspense fallback={null}>
                <RaceAudioContext.Provider value={sound.raceAudio}>
                  {renderScreen(session, sound, raceStatusSlot)}
                </RaceAudioContext.Provider>
              </Suspense>
            </motion.main>
          </AnimatePresence>
        </div>
        <Dialogs
          dialog={dialog}
          state={race ? race.state : null}
          leaveOptions={race?.leaveOptions}
          inRoom={inRoom}
          onClose={() => setDialog(null)}
          onConfirmLeave={handleConfirmLeave}
        />
        {isRacing && inTutorial && <Coach director={tutorial} onAnnounce={setCoachMessage} />}
      </MotionConfig>
    </TutorialProvider>
  );
}
