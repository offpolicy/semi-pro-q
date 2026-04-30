import { useEffect, useState } from 'react';
import { Home } from './views/Home';
import { DrillPage } from './views/DrillPage';
import { SessionProvider } from './state/SessionContext';
import type { ClipMeta, EffectId } from './types';

type Route = { kind: 'home' } | { kind: 'drill'; effect: EffectId };

const CLIP_BASE = `${import.meta.env.BASE_URL}clips/`;

export default function App() {
  const [clips, setClips] = useState<ClipMeta[]>([]);
  const [route, setRoute] = useState<Route>({ kind: 'home' });

  useEffect(() => {
    fetch(`${CLIP_BASE}clips.json`)
      .then(r => r.json())
      .then((data: ClipMeta[]) => setClips(data))
      .catch(err => console.error('failed to load clips manifest:', err));
  }, []);

  return (
    <SessionProvider>
      {route.kind === 'home' ? (
        <Home onPick={effect => setRoute({ kind: 'drill', effect })} />
      ) : (
        <DrillPage
          effect={route.effect}
          clips={clips}
          clipBaseUrl={CLIP_BASE}
          onHome={() => setRoute({ kind: 'home' })}
        />
      )}
    </SessionProvider>
  );
}
