import { useEffect, useState } from 'react';
import { readPetSkin } from './skinStorage';

interface SkinImage {
  url: string;
  name: string;
  rows: number;
}

export function useSkinImage(id: string | null) {
  const [loaded, setLoaded] = useState<{ id: string; skin: SkinImage | null }>();
  useEffect(() => {
    if (!id) return;
    let active = true;
    let url: string | undefined;
    void readPetSkin(id).then(result => {
      if (!active) return;
      if (!result) { setLoaded({ id, skin: null }); return; }
      url = URL.createObjectURL(result.image);
      setLoaded({ id, skin: { url, name: result.name, rows: result.rows } });
    }).catch(() => { if (active) setLoaded({ id, skin: null }); });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  return { skin: loaded && loaded.id === id ? loaded.skin : null, loading: !!id && loaded?.id !== id };
}
