import { useState } from 'react';
import { Flag } from 'lucide-react';
import ChoiceGroup from '../components/ChoiceGroup.jsx';
import ColorPicker from '../components/ColorPicker.jsx';
import GameModePicker from '../components/GameModePicker.jsx';
import NearbyRooms from '../components/NearbyRooms.jsx';
import Notice from '../components/Notice.jsx';
import TrackPicker from '../components/TrackPicker.jsx';
import TeamCar from '../components/TeamCar.jsx';
import TutorialEntry from '../components/tutorial/TutorialEntry.jsx';
import TutorialMenu from '../components/tutorial/TutorialMenu.jsx';
import { countDone } from '../components/tutorial/coachLayout.js';
import LESSONS from '../tutorial/lessons.js';
import { HERO_URL, useArt } from '../lib/art.js';
import useHomeForm from '../hooks/useHomeForm.js';
import useLanOrigins from '../hooks/useLanOrigins.js';
import { ROOM_CODE_LENGTH, ROOM_CODE_PATTERN } from '../lib/invite.js';
import Motor from '../lib/motor.js';
import { findTimeMode, TIME_MODES } from '../lib/raceClock.js';
import { teamOf } from '../lib/team.js';

const MODES = [
  { value: 'local', label: 'En este dispositivo' },
  { value: 'lan', label: 'Red local' },
  { value: 'online', label: 'En línea' },
];
const ROOM_ACTIONS = [
  { value: 'create', label: 'Crear sala' },
  { value: 'join', label: 'Unirme con código' },
];
const LAN_ACTIONS = [ROOM_ACTIONS[0], { value: 'join', label: 'Unirme a una sala' }];
const LAP_OPTIONS = [1, 2, 3, 4].map((value) => ({ value, label: String(value) }));
const CAR_OPTIONS = [2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) => ({ value, label: String(value) }));

const SUBMIT_LABELS = { local: 'Iniciar carrera', create: 'Crear sala', join: 'Entrar a la sala' };
const HERO = 'relative overflow-hidden rounded-xl border border-rivet bg-carbon bg-cover bg-center px-5 py-8 '
  + 'shadow-[0_16px_40px_rgb(0_0_0/0.55)] sm:px-8 sm:py-14';

function NameFields({ form }) {
  const isHotSeat = form.mode === 'local' && form.humans > 1;
  if (!isHotSeat) {
    return (
      <label className="block">
        <span className="eyebrow text-steel">Tu nombre</span>
        <input
          value={form.name}
          maxLength={24}
          autoComplete="nickname"
          placeholder="Piloto"
          onChange={(event) => form.setHumanName(0, event.target.value)}
          className="field mt-1 max-w-sm"
        />
      </label>
    );
  }
  return (
    <fieldset>
      <legend className="eyebrow mb-1.5 text-steel">Nombres de los pilotos</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {Array.from({ length: form.humans }, (_, index) => (
          <input
            key={index}
            value={form.names[index] || ''}
            maxLength={24}
            aria-label={'Nombre del piloto ' + (index + 1)}
            placeholder={'Piloto ' + (index + 1)}
            onChange={(event) => form.setHumanName(index, event.target.value)}
            className="field"
          />
        ))}
      </div>
    </fieldset>
  );
}

// Laps are a choice in most modes; Sprint and Resistencia fix them and say so.
function LapsField({ form }) {
  if (form.fixedLaps === null) {
    return (
      <ChoiceGroup legend="Vueltas" name="laps" options={LAP_OPTIONS} value={form.laps} onChange={form.setLaps} />
    );
  }
  return (
    <div>
      <p className="eyebrow mb-1.5 text-steel">Vueltas</p>
      <p className="display text-2xl text-ivory">{form.fixedLaps}</p>
      <p className="mt-1.5 text-xs text-steel">Las fija el modo de juego.</p>
    </div>
  );
}

function RaceSettings({ form }) {
  const humanOptions = Array.from({ length: form.count }, (_, index) => ({
    value: index + 1,
    label: String(index + 1),
  }));
  const { planningSeconds, turnSeconds } = findTimeMode(form.pace);
  const timeHint = planningSeconds
    ? `${planningSeconds} s para planear · ${turnSeconds} s para resolver. Si se acaba el tiempo, la IA juega tu turno.`
    : 'Cada piloto termina su turno a su ritmo.';

  return (
    <>
      <GameModePicker value={form.gameMode} onChange={form.setGameMode} />
      <TrackPicker tracks={Motor.tracks} value={form.track} onChange={form.selectTrack} />
      <div className="grid gap-4 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
        <LapsField form={form} />
        <ChoiceGroup
          legend="Coches"
          name="cars"
          options={CAR_OPTIONS}
          value={form.count}
          onChange={form.selectCount}
          hint={form.inRoomMode ? 'La IA controla los coches sin piloto.' : undefined}
        />
      </div>
      <ChoiceGroup
        legend="Tiempo" name="pace" options={TIME_MODES} value={form.pace} onChange={form.setPace} hint={timeHint}
      />
      {form.mode === 'local' && (
        <ChoiceGroup
          legend="Personas en este dispositivo"
          name="humans"
          options={humanOptions}
          value={form.humans}
          onChange={form.setHumans}
          hint="Con más de una persona, la pantalla se oculta entre turnos."
        />
      )}
    </>
  );
}

function JoinFields({ form }) {
  return (
    <label className="block">
      <span className="eyebrow text-steel">Código de la sala</span>
      <input
        value={form.code}
        maxLength={ROOM_CODE_LENGTH}
        pattern={ROOM_CODE_PATTERN}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        placeholder="ABC234"
        aria-describedby="code-help"
        onChange={(event) => form.setCode(event.target.value)}
        className="field display mt-1 max-w-xs text-2xl tracking-[0.3em]"
      />
      <span id="code-help" className="mt-1.5 block text-xs text-steel">
        Son {ROOM_CODE_LENGTH} caracteres, sin 0, 1, I ni O. Si la carrera ya empezó, puedes relevar a la IA cuando el anfitrión lo permita.
      </span>
    </label>
  );
}

// The starting grid: every team car in a row, decorative. Hidden on narrow phones, where it crowds.
const GRID = 'hidden grid-cols-5 md:grid-cols-10 items-end gap-1 rounded-lg border border-rivet bg-gradient-to-b from-carbon '
  + 'to-gunmetal px-3 pb-1 pt-2 min-[480px]:grid';

function GridStrip({ players }) {
  return (
    <div aria-hidden="true" className={GRID}>
      {players.map((player) => (
        <TeamCar key={player.id} id={player.id} team={teamOf(player)} width={120} decorative className="h-auto w-full" />
      ))}
    </div>
  );
}

function ColorFields({ form, busy, taken }) {
  if (form.inRoomMode) {
    return (
      <ColorPicker legend="Color de tu coche" id={0} value={form.roomTeam}
        onChange={form.setRoomTeam} disabled={busy} taken={taken} automatic />
    );
  }
  const teams = form.teams.slice(0, form.humans);
  return teams.map((team, id) => (
    <ColorPicker key={id} legend={form.humans === 1 ? 'Color de tu coche' : 'Color del piloto ' + (id + 1)}
      id={id} value={team} taken={teams.filter((_, index) => index !== id)}
      onChange={(next) => form.setHumanTeam(id, next)} />
  ));
}

const LAN_CONNECTING = 'Conectando con el servidor de red local…';

function LanStatus({ origins, direct }) {
  if (direct) return <p className="text-sm text-steel">En la misma red, comparte el enlace y deja abierta la pestaña del anfitrión.</p>;
  if (window.location.protocol === 'https:') {
    return <Notice tone="static">Este navegador no admite la conexión directa. Abre el juego en un navegador compatible con WebRTC.</Notice>;
  }
  if (origins === null) {
    return <p className="text-sm text-steel">{LAN_CONNECTING}</p>;
  }
  if (origins === false) {
    return (
      <Notice tone="static">
        Abre el enlace que te pasó el anfitrión. Si vas a hospedar, ejecuta <code>npm run build</code> y luego{' '}
        <code>npm run start:lan</code> en la computadora anfitriona. Abre la dirección que aparece en la terminal.
      </Notice>
    );
  }
  if (!origins.length) {
    return (
      <Notice tone="static">
        El servidor está activo. Conecta la computadora anfitriona a la red y recarga la página.
        Si configuraste <code>HOST</code>, reinicia el servidor con la dirección IPv4 de esa red.
      </Notice>
    );
  }
  return <p className="text-sm text-steel">Conecta todos los dispositivos a la misma red Wi-Fi o por cable.</p>;
}

/**
 * Entry screen for selecting where to play, setting up a race, or joining a room.
 */
export default function HomeScreen({ room, local, invite, tutorial, onStartTutorial }) {
  const [discoveryMessage, setDiscoveryMessage] = useState('');
  const [showLessons, setShowLessons] = useState(false);
  const doneLessons = countDone(LESSONS, tutorial.progress);
  // A first lesson starts at once; with progress the player picks where to go back in.
  // A room on its way would take over the practice, so nothing starts while one is pending.
  const startLesson = (id) => { if (!room.busy) onStartTutorial(id); };
  const openTutorial = () => (doneLessons === 0 ? startLesson() : setShowLessons((shown) => !shown));
  const hasHero = useArt(HERO_URL);
  const form = useHomeForm(invite);
  const isLan = form.mode === 'lan';
  const hosted = window.location.protocol === 'https:';
  const direct = isLan && hosted && window.isSecureContext && typeof window.RTCPeerConnection === 'function';
  const lanOrigins = useLanOrigins(isLan && !hosted);
  const canConfigure = !isLan || direct || Boolean(lanOrigins?.length);
  const showNearby = canConfigure && form.isJoining && isLan;
  const lanMessage = isLan && !hosted && lanOrigins === null ? LAN_CONNECTING : '';
  const roomMode = direct ? 'peer' : form.mode;
  const submitKey = form.inRoomMode ? form.roomAction : 'local';
  const serverError = form.inRoomMode ? room.error : local.error;
  const dismissError = form.inRoomMode ? room.dismissError : local.dismissError;
  const { joinConflict } = room;
  const hasConflict = form.isJoining && joinConflict?.mode === roomMode && joinConflict.code === form.code;
  const taken = hasConflict ? joinConflict.teams : [];
  const cannotJoin = form.isJoining && (Boolean(form.joinProblem) || taken.includes(form.roomTeam));
  const humanTeams = form.inRoomMode ? [form.roomTeam ?? 0] : form.teams.slice(0, form.humans);
  const gridTeams = [...humanTeams, ...Motor.colors.map((_, team) => team).filter((team) => !humanTeams.includes(team))];

  const joinNearby = (code) => {
    form.setCode(code);
    void room.join(roomMode, { ...form.joinPayload(), code });
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (room.busy || cannotJoin || !canConfigure) return;
    if (!form.inRoomMode) {
      if (local.start(form.localConfig())) room.leave();
    } else if (form.isJoining) room.join(roomMode, form.joinPayload());
    else room.create(roomMode, form.createPayload());
  };

  const selectMode = (mode) => {
    form.setMode(mode);
    room.dismissError();
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 py-8">
      <section
        className={HERO}
        style={hasHero ? { backgroundImage: 'url(' + HERO_URL + ')' } : undefined}
      >
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-oil/90 via-oil/55 to-oil/10" />
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-rosso-deep/45 to-transparent" />
        <div className="relative">
          <p className="eyebrow text-brass-light">Resistencia 1966 · carreras de cartas · 2 a 10 pilotos</p>
          <h1 className="display mt-1 text-5xl leading-none text-ivory drop-shadow-[0_2px_8px_rgb(0_0_0/0.8)] sm:text-7xl">
            Kill Engine
          </h1>
          <span aria-hidden="true" className="mt-3 block h-1 w-24 bg-rosso-bright" />
          <p className="mt-3 max-w-xl text-base text-ivory/90">
            Elige marcha, juega cartas, cuida el calor del motor y cruza la meta primero.
          </p>
        </div>
      </section>
      <GridStrip players={gridTeams.map((team, id) => ({ id, team }))} />
      <TutorialEntry onStart={openTutorial} doneCount={doneLessons} lessonCount={LESSONS.length} />
      {showLessons && <TutorialMenu lessons={LESSONS} progress={tutorial.progress} onOpenLesson={startLesson} />}
      <form onSubmit={handleSubmit} className="panel rivets space-y-6 p-5 sm:p-6">
        <p role="status" className="sr-only">
          {[room.notice, lanMessage, showNearby && discoveryMessage].filter(Boolean).join(' ')}
        </p>
        {room.notice && (
          <Notice tone="static" onDismiss={room.dismissNotice}>{room.notice}</Notice>
        )}
        <ChoiceGroup legend="Dónde juegas" name="mode" options={MODES} value={form.mode} onChange={selectMode} />
        {isLan && <LanStatus origins={lanOrigins} direct={direct} />}
        {canConfigure && (
          <>
            {form.inRoomMode && (
              <ChoiceGroup legend="Sala" name="room-action" options={isLan ? LAN_ACTIONS : ROOM_ACTIONS}
                value={form.roomAction} onChange={form.setRoomAction} />
            )}
            {showNearby && (
              <NearbyRooms key={roomMode} mode={roomMode} autoSearch={!invite?.code} busy={room.busy}
                onJoin={joinNearby} onStatus={setDiscoveryMessage} />
            )}
            {form.isJoining ? <JoinFields form={form} /> : <RaceSettings form={form} />}
            <NameFields form={form} />
            <ColorFields form={form} busy={room.busy} taken={taken} />
            {serverError && <Notice tone="error" onDismiss={dismissError}>{serverError}</Notice>}
            {form.isJoining && form.code.length === ROOM_CODE_LENGTH && form.joinProblem && (
              <Notice tone="error">{form.joinProblem}</Notice>
            )}
            <button type="submit" disabled={room.busy || cannotJoin}
              className="btn btn-primary min-h-12 w-full px-6 text-lg sm:w-auto">
              <Flag aria-hidden="true" className="h-4 w-4" />{SUBMIT_LABELS[submitKey]}
            </button>
            {form.isJoining && form.joinProblem && form.code.length < ROOM_CODE_LENGTH && (
              <p className="text-xs text-steel">Escribe el código completo para entrar.</p>
            )}
          </>
        )}
        {local.game && invite && (
          <button type="button" onClick={room.leave} disabled={room.busy} className="btn btn-ghost">
            Reanudar carrera en este dispositivo
          </button>
        )}
      </form>
    </div>
  );
}
