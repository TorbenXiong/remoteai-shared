import { uiText } from "../localization/uiText";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CodexConfigClient, CodexConfigDocument, ConfigValue } from "./client";
import { ConfigWriteQueue } from "./configWriteQueue";

type Operation = (current: CodexConfigDocument | null) => Promise<CodexConfigDocument>;

export function useCodexConfig(active: boolean, client: CodexConfigClient) {
  const [document, setDocument] = useState<CodexConfigDocument | null>(null);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [saved, setSaved] = useState(false);
  const queue = useRef(new ConfigWriteQueue());
  const mounted = useRef(true);
  const requested = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const run = useCallback(async (operation: Operation, isSave: boolean) => {
    setPending((count) => count + 1);
    try {
      const result = await queue.current.enqueue(operation);
      if (mounted.current) {
        setDocument(result);
        setError("");
        setSaved(isSave);
      }
      return true;
    } catch (failure) {
      if (mounted.current) {
        setError(failure instanceof Error ? failure.message : String(failure));
        setSaved(false);
      }
      return false;
    } finally {
      if (mounted.current) {
        setPending((count) => count - 1);
        setLoaded(true);
      }
    }
  }, []);

  const reload = useCallback(async () => {
    const success = await run(client.read, false);
    if (success && mounted.current) setReloadKey((key) => key + 1);
    return success;
  }, [client, run]);

  useEffect(() => {
    // Another entry point may have updated this home while the dashboard page was hidden.
    if (!active) {
      requested.current = false;
      return;
    }
    if (requested.current) return;
    requested.current = true;
    void reload();
  }, [active, reload]);

  const commit = useCallback((path: string[], value: ConfigValue | null) => run(async (current) => {
    if (!current) throw new Error(uiText("client.configHelp.reloadTheConfigurationFirst"));
    return client.patch({ path, value, expectedRevision: current.revision });
  }, true), [client, run]);

  const saveContent = useCallback(async (content: string, expectedRevision: string): Promise<string | false> => {
    let savedRevision = expectedRevision;
    const success = await run(async (current) => {
      if (!current) throw new Error(uiText("client.configHelp.reloadTheConfigurationFirst"));
      if (current.revision !== expectedRevision) {
        throw new Error(uiText("client.configHelp.theConfigurationHasChangedYourEditsArePreservedReloadBefore"));
      }
      const result = current.content === content
        ? current : await client.save(content, expectedRevision);
      savedRevision = result.revision;
      return result;
    }, true);
    return success ? savedRevision : false;
  }, [client, run]);

  return { document, pending, error, loaded, reloadKey, saved, reload, commit, saveContent };
}
