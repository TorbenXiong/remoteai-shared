const frameAsset = /^(?:mind-map\/runtime|office\/office-(?:docx|pptx))-[\w-]+\.js$/;

/** Only use with the application templates, never with the contents of an HTML preview. */
export function hostedFrame(html: string): string {
  const nonce = document.head.querySelector<HTMLMetaElement>('meta[name="remoteai-frame-script"]')?.nonce;
  if (!nonce || !/^[\w-]{22}$/.test(nonce)) return html;

  // Retain the frame's own CSP. The nonce satisfies the inherited policy in an opaque WebKit frame.
  const prefix = location.origin + '/assets/';
  return html.replace(/<script src="([^"]+)">/, (tag, src: string) => {
    if (!src.startsWith(prefix) || !frameAsset.test(src.slice(prefix.length))) return tag;
    return '<script nonce="' + nonce + '" src="' + src + '">';
  });
}
