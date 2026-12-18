import { useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Alert, Button, Input, Segmented, Spin, Tag } from "antd";
import { CheckCircle2, CodeXml, LockKeyhole, RefreshCw, Search } from "lucide-react";
import { remoteErrorText } from "../localization/errors";
import { uiText } from "../localization/uiText";
import type { CodexConfigClient } from "./client";
import { ConfigForm } from "./ConfigForm";
import { TomlEditorModal } from "./TomlEditorModal";
import { useCodexConfig } from "./useCodexConfig";
import { ConfigModelsContext, useConfigModels } from "./useConfigModels";
import styles from "./editorLayout.module.less";

interface EditorProps {
  client: CodexConfigClient;
  active?: boolean;
  dashboard?: { topbar: HTMLElement | null; directory: (disabled: boolean) => ReactNode };
}

type EditorState = ReturnType<typeof useCodexConfig>;

function ConfigNotices({ config, modelError }: { config: EditorState; modelError: string }) {
  const { document, error } = config;
  return <>
    {error && <Alert type="error" showIcon className={styles.notice} description={remoteErrorText(error)}
      message={uiText(document ? "client.configEditor.configurationNotSavedYet"
        : "client.configEditor.couldNotLoadConfiguration")} />}
    {document?.error && <Alert type="warning" showIcon className={styles.notice}
      message={uiText("client.configEditor.checkTheConfigurationInTheEditorFirst")}
      description={remoteErrorText(document.error.message)} />}
    {modelError && <Alert type="warning" showIcon message={modelError} className={styles.notice} />}
  </>;
}

function ConfigControls({ config, directory, editorOpen, onOpen, onReload }: {
  config: EditorState;
  directory?: NonNullable<EditorProps["dashboard"]>["directory"];
  editorOpen: boolean;
  onOpen: () => void;
  onReload: () => void;
}) {
  const busy = config.pending > 0;
  const label = uiText("client.configEditor.configurationDirectory");
  return <div className={styles.controls}>
    <div className={styles.directory}>
      <span>{label}</span>
      {directory ? directory(busy || editorOpen) :
        <Input readOnly aria-label={label} value={uiText("client.desktopMisc.builtInCodexGui")}
          prefix={<LockKeyhole aria-hidden="true" size="1em" />} />}
    </div>
    <div className={styles.actions}>
      <span role="status" aria-live="polite">
        {busy && <Tag icon={<Spin size="small" />}>{uiText("client.app.working")}</Tag>}
        {!busy && config.saved && !config.error && <Tag color="success" icon={<CheckCircle2 size={13} />}>
          {uiText("client.configEditor.savedAutomatically")}</Tag>}
      </span>
      <Button icon={<RefreshCw size="1.2em" />} disabled={busy || editorOpen} onClick={onReload}>
        {uiText("client.accounts.reload")}
      </Button>
      <Button type="primary" icon={<CodeXml size="1.2em" />} disabled={!config.document || busy} onClick={onOpen}>
        {uiText("client.configEditor.editConfigToml")}
      </Button>
    </div>
  </div>;
}

export function CodexConfigEditor({ client, active = true, dashboard }: EditorProps) {
  const config = useCodexConfig(active, client);
  const models = useConfigModels(active, client.models);
  const [editorOpen, setEditorOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const scroller = useRef<HTMLDivElement>(null);
  const { document } = config;
  const updateSearch = (value: string) => {
    setSearch(value);
    if (scroller.current) scroller.current.scrollTop = 0;
  };
  const controls = <ConfigControls config={config} directory={dashboard?.directory} editorOpen={editorOpen}
    onOpen={() => setEditorOpen(true)} onReload={() => { void config.reload(); void models.reload(); }} />;
  const filters = <div className={styles.filters}>
    <Input allowClear prefix={<Search size="1.2em" />} aria-label={uiText("client.configEditor.searchConfiguration")}
      placeholder={uiText("client.configEditor.searchSettingNamesOrKeywords")}
      value={search} onChange={event => updateSearch(event.target.value)} />
    <Segmented value={filter} onChange={next => { setFilter(String(next)); updateSearch(search); }} options={[
      { value: "all", label: uiText("client.configEditor.allSettings") },
      { value: "configured", label: uiText("client.configEditor.configured") },
    ]} />
  </div>;
  const content = <>
    <ConfigNotices config={config} modelError={models.error} />
    {!config.loaded && <div className={styles.loading}>
      <Spin tip={uiText("client.configEditor.loadingConfiguration")}><div /></Spin>
    </div>}
    <ConfigModelsContext.Provider value={models}>
      {document?.values && <ConfigForm key={config.reloadKey} values={document.values} compact={!dashboard}
        disabled={editorOpen} onCommit={config.commit} view={{ search, filter, onSearchChange: updateSearch }} />}
    </ConfigModelsContext.Provider>
    {document && <TomlEditorModal open={editorOpen} content={document.content} revision={document.revision}
      validate={client.validate} saveError={config.error} onSave={config.saveContent}
      onClose={() => setEditorOpen(false)} />}
  </>;
  if (dashboard) return <div className={styles.page}>
    {active && dashboard.topbar && createPortal(controls, dashboard.topbar)}
    {filters}{content}
  </div>;
  return <div className={styles.settings}>
    <div className={styles.header}>{controls}{filters}</div>
    <div ref={scroller} className={styles.scroller}>{content}</div>
  </div>;
}
