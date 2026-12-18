import { createContext, useCallback, useEffect, useRef, useState } from "react";
import type { CodexConfigClient } from "./client";
import { uiText } from "../localization/uiText";

export const ConfigModelsContext = createContext<{ models: string[]; loading: boolean }>({
  models: [], loading: false,
});

export function useConfigModels(active: boolean, readModels: CodexConfigClient["models"]) {
  const [models, setModels] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(false);
  const pending = useRef<Promise<void>>();

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const reload = useCallback(() => {
    if (!mounted.current) return Promise.resolve();
    if (pending.current) return pending.current;
    setLoading(true);
    setError("");
    pending.current = readModels().then((names) => {
      if (mounted.current) setModels(names);
    }).catch(() => {
      if (mounted.current) setError(uiText("client.conversation.couldNotUpdateTheModelListPleaseTryAgainShortly"));
    }).finally(() => {
      pending.current = undefined;
      if (mounted.current) setLoading(false);
    });
    return pending.current;
  }, [readModels]);

  useEffect(() => {
    if (active) void reload();
  }, [active, reload]);

  return { models, loading, error, reload };
}
